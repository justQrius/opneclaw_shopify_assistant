#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_command bash
require_command curl
require_command python3

tenant=""
host_port=""
gateway_token=""

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-smoke.sh --tenant <id>
  ops/tenant-smoke.sh --port <host-port> --token-file <path>
EOF
}

token_file=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant) tenant="${2:-}"; shift 2 ;;
    --port) host_port="${2:-}"; shift 2 ;;
    --token-file) token_file="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

if [[ -n "$tenant" ]]; then
  validate_tenant_id "$tenant"
  env_file="$(tenant_env_file "$tenant")"
  host_port="$(resolve_tenant_host_port "$tenant")"
  gateway_token="$(read_env_value "$env_file" "OPENCLAW_GATEWAY_TOKEN")"
else
  [[ -n "$host_port" ]] || die "provide --tenant or --port"
  [[ -n "$token_file" ]] || die "--token-file is required when using --port"
  gateway_token="$(secret_from_file "$token_file")"
fi

OPENCLAW_GATEWAY_TOKEN="$gateway_token" OPENCLAW_GATEWAY_PORT="$host_port" bash "$SMOKE_SCRIPT"
