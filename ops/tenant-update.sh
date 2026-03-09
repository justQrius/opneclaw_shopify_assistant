#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_root
require_command docker
require_command curl

tenant=""

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-update.sh --tenant <id>

Rebuilds the shared tenant image once, then recreates only the named tenant
container against the existing mounted home, env file, Docker network, and
published host port.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant) tenant="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

[[ -n "$tenant" ]] || die "--tenant is required"
validate_tenant_id "$tenant"
tenant_exists "$tenant" || die "tenant does not exist: $tenant"

env_file="$(tenant_env_file "$tenant")"
host_port="$(resolve_tenant_host_port "$tenant")"
[[ -d "$(tenant_home "$tenant")" ]] || die "tenant home missing: $(tenant_home "$tenant")"
docker network inspect "$(tenant_network "$tenant")" >/dev/null 2>&1 || die "tenant network missing: $(tenant_network "$tenant")"

build_shared_image
docker rm -f "$tenant" >/dev/null 2>&1 || true
run_tenant_container "$tenant" "$host_port"
wait_for_tenant "$tenant" "$host_port"
"$SCRIPT_DIR/tenant-smoke.sh" --tenant "$tenant"
tenant_summary "$tenant"
