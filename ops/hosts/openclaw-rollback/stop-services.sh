#!/usr/bin/env bash
set -euo pipefail

containers=(
  proof-owner
  cleveruseful-myshopify-com
  agentpi-myshopify-com
  onboarding
  onboarding-caddy
)

echo "Stopping rollback-host containers..."
for name in "${containers[@]}"; do
  if docker ps -a --format '{{.Names}}' | grep -Fxq "$name"; then
    echo "  - docker stop $name"
    docker stop "$name" >/dev/null || true
  fi
done

echo
echo "Remaining running containers:"
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
