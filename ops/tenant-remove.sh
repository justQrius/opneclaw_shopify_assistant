#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_root
require_command docker

tenant=""
delete_data=0
yes_flag=0

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-remove.sh --tenant <id> [--delete-data] [--yes]

Removes the tenant container and Docker network. Use --delete-data to also
remove the tenant root under /srv/openclaw-tenants/<tenant>. Non-interactive
data deletion requires --yes.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant) tenant="${2:-}"; shift 2 ;;
    --delete-data) delete_data=1; shift ;;
    --yes) yes_flag=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

[[ -n "$tenant" ]] || die "--tenant is required"
validate_tenant_id "$tenant"

if docker inspect "$tenant" >/dev/null 2>&1; then
  docker rm -f "$tenant" >/dev/null
fi
if docker network inspect "$(tenant_network "$tenant")" >/dev/null 2>&1; then
  docker network rm "$(tenant_network "$tenant")" >/dev/null
fi

if [[ "$delete_data" -eq 1 ]]; then
  if [[ "$yes_flag" -ne 1 && -t 0 ]]; then
    printf 'Delete tenant root %s? [y/N] ' "$(tenant_root "$tenant")" >&2
    read -r answer
    [[ "$answer" =~ ^[Yy]$ ]] || die "aborted"
  elif [[ "$yes_flag" -ne 1 ]]; then
    die "--delete-data in non-interactive mode requires --yes"
  fi
  rm -rf "$(tenant_root "$tenant")"
fi

printf 'tenant=%s\n' "$tenant"
printf 'removed_container=1\n'
printf 'removed_network=1\n'
printf 'deleted_data=%s\n' "$delete_data"
