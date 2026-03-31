#!/usr/bin/env bash
set -euo pipefail

containers=(
  proof-owner
  cleveruseful-myshopify-com
  agentpi-myshopify-com
  onboarding
  onboarding-caddy
)

echo "Starting rollback-host containers..."
for name in "${containers[@]}"; do
  if docker ps -a --format '{{.Names}}' | grep -Fxq "$name"; then
    echo "  - docker start $name"
    docker start "$name" >/dev/null
  fi
done

echo
echo "Running containers:"
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
