#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/../tenant-common.sh"

require_root
require_command docker

tenant=""
proxy_container="onboarding-caddy"

usage() {
  cat <<'EOF'
Usage:
  ops/onboarding/attach-tenant-network.sh --tenant <id> [--proxy-container <name>]

Connects the public onboarding Caddy container to the named tenant's Docker
network so repo-managed reverse_proxy targets like <tenant>:18789 resolve.

Run this after recreating the proxy container or when changing which tenant
owns the public /webhooks/shopify route.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant) tenant="${2:-}"; shift 2 ;;
    --proxy-container) proxy_container="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

[[ -n "$tenant" ]] || die "--tenant is required"
validate_tenant_id "$tenant"

network="$(tenant_network "$tenant")"
docker network inspect "$network" >/dev/null 2>&1 || die "tenant network missing: $network"
docker inspect "$proxy_container" >/dev/null 2>&1 || die "proxy container missing: $proxy_container"

if docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$proxy_container" | grep -Fxq "$network"; then
  printf 'proxy container %s is already attached to %s\n' "$proxy_container" "$network"
  exit 0
fi

docker network connect "$network" "$proxy_container"
printf 'attached %s to %s\n' "$proxy_container" "$network"
