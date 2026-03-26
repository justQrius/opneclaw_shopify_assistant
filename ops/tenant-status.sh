#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_root
require_command curl
require_command python3

tenant=""

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-status.sh --tenant <id>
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

invoke_tenant_tool "$tenant" "shopify.status" '{}' "ops-status"
