#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_root
require_command docker
require_command curl
require_command python3

tenant=""
google_workspace_credentials_file=""

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-update.sh --tenant <id> [options]

Rebuilds the shared tenant image once, then recreates only the named tenant
container against the existing mounted home, env file, Docker network, and
published host port.

Options:
  --google-workspace-credentials-file <path>
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant) tenant="${2:-}"; shift 2 ;;
    --google-workspace-credentials-file) google_workspace_credentials_file="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

[[ -n "$tenant" ]] || die "--tenant is required"
validate_tenant_id "$tenant"
tenant_exists "$tenant" || die "tenant does not exist: $tenant"

env_file="$(tenant_env_file "$tenant")"
config_file="$(tenant_config_file "$tenant")"
host_port="$(resolve_tenant_host_port "$tenant")"
store_domain="$(read_env_value "$env_file" "SHOPIFY_ASSISTANT_STORE_DOMAIN" || true)"
if [[ -z "$store_domain" && -f "$config_file" ]]; then
  store_domain="$(python3 - "$config_file" <<'PY'
import json
import sys
from pathlib import Path

config = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
print(config["plugins"]["entries"]["shopify-assistant"]["config"]["storeDomain"], end="")
PY
)"
  if [[ -n "$store_domain" ]]; then
    upsert_env_value "$env_file" "SHOPIFY_ASSISTANT_STORE_DOMAIN" "$store_domain"
  fi
fi
[[ -d "$(tenant_home "$tenant")" ]] || die "tenant home missing: $(tenant_home "$tenant")"
docker network inspect "$(tenant_network "$tenant")" >/dev/null 2>&1 || die "tenant network missing: $(tenant_network "$tenant")"

if [[ -n "$google_workspace_credentials_file" ]]; then
  upsert_env_value "$env_file" "GWS_ENABLED" "1"
  upsert_env_value "$env_file" "GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE" "/srv/tenant/.config/gws/credentials.json"
  upsert_env_value "$env_file" "GOOGLE_WORKSPACE_CLI_KEYRING_BACKEND" "file"
fi

python3 "$SCRIPT_DIR/rerender-existing-tenant-config.py" \
  --env-file "$env_file" \
  --config-file "$config_file" \
  --host-port "$host_port" \
  --render-script "$SCRIPT_DIR/render-tenant-config.py" | write_text_lf "$config_file"
if [[ -n "$store_domain" ]]; then
  python3 "$SCRIPT_DIR/seed-tenant-workspace.py" --tenant-home "$(tenant_home "$tenant")" --store-domain "$store_domain"
fi
gws_enabled="$(read_env_value "$env_file" "GWS_ENABLED" || true)"
if [[ "$gws_enabled" == "1" ]]; then
  gws_sync_args=(--tenant-home "$(tenant_home "$tenant")")
  if [[ -n "$google_workspace_credentials_file" ]]; then
    gws_sync_args+=(--credentials-file "$google_workspace_credentials_file")
  fi
  python3 "$SCRIPT_DIR/sync-tenant-openclaw-gws.py" "${gws_sync_args[@]}"
fi
python3 "$SCRIPT_DIR/sync-tenant-auth-profiles.py" --tenant-home "$(tenant_home "$tenant")" --env-file "$env_file"
python3 "$SCRIPT_DIR/sync-tenant-channel-secrets.py" --tenant-home "$(tenant_home "$tenant")" --env-file "$env_file"
chown -R 1000:1000 "$(tenant_home "$tenant")"

build_shared_image
docker rm -f "$tenant" >/dev/null 2>&1 || true
run_tenant_container "$tenant" "$host_port"
wait_for_tenant "$tenant" "$host_port"
"$SCRIPT_DIR/tenant-smoke.sh" --tenant "$tenant"
tenant_summary "$tenant"
