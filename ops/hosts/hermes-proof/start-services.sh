#!/usr/bin/env bash
set -euo pipefail

services=(
  shopify-domain
  policy-broker
  temporal-dev
  workflow-service
  hermes-gateway
)

echo "Starting Hermes proof-host services..."
rm -rf /tmp/tsx-* >/dev/null 2>&1 || true
for name in "${services[@]}"; do
  echo "  - systemctl start ${name}"
  systemctl reset-failed "${name}" >/dev/null || true
  systemctl start "${name}" >/dev/null
done

echo
echo "Service states after start:"
for name in "${services[@]}"; do
  state="$(systemctl is-active "${name}" 2>/dev/null || true)"
  echo "  - ${name}: ${state:-unknown}"
done
