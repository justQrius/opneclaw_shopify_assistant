#!/usr/bin/env bash
set -euo pipefail

OPENCLAW_GATEWAY_PORT="${OPENCLAW_GATEWAY_PORT:-18789}"
OPENCLAW_GATEWAY_TOKEN="${OPENCLAW_GATEWAY_TOKEN:-}"

if [[ -z "$OPENCLAW_GATEWAY_TOKEN" ]]; then
  printf 'ERROR: OPENCLAW_GATEWAY_TOKEN is required\n' >&2
  exit 1
fi

if [[ ! -f "$HOME/.openclaw/openclaw.json" ]]; then
  printf 'ERROR: expected config at %s/.openclaw/openclaw.json\n' "$HOME" >&2
  exit 1
fi

mkdir -p "$HOME/.openclaw" "$HOME/tmp"
rm -rf /tmp/tsx-* "$HOME/tmp/tsx-"*
cd "$HOME"

exec openclaw gateway run \
  --allow-unconfigured \
  --auth token \
  --token "$OPENCLAW_GATEWAY_TOKEN" \
  --bind lan \
  --port "$OPENCLAW_GATEWAY_PORT" \
  --verbose
