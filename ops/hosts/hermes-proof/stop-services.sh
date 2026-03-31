#!/usr/bin/env bash
set -euo pipefail

services=(
  workflow-service
  temporal-dev
  policy-broker
  shopify-domain
  hermes-gateway
)

echo "Stopping Hermes proof-host services..."
for name in "${services[@]}"; do
  echo "  - systemctl stop ${name}"
  systemctl stop "${name}" >/dev/null || true
  systemctl reset-failed "${name}" >/dev/null || true
done

echo
echo "Service states after stop:"
for name in "${services[@]}"; do
  state="$(systemctl is-active "${name}" 2>/dev/null || true)"
  echo "  - ${name}: ${state:-unknown}"
done
