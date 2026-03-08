#!/usr/bin/env bash
set -euo pipefail

OPENCLAW_ENV_FILE="${OPENCLAW_ENV_FILE:-$HOME/.openclaw/.env}"
OPENCLAW_GATEWAY_HOST="${OPENCLAW_GATEWAY_HOST:-127.0.0.1}"
OPENCLAW_SMOKE_SESSION="${OPENCLAW_SMOKE_SESSION:-shopify-smoke-check}"
SMOKE_REQUIRE_CRON="${SMOKE_REQUIRE_CRON:-0}"

require_command() {
  local cmd="$1"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    printf 'ERROR: required command not found: %s\n' "$cmd" >&2
    exit 1
  fi
}

read_env_value() {
  local key="$1"
  local default_value="${2-}"
  local current_value="${!key-}"
  if [[ -n "$current_value" ]]; then
    printf '%s' "$current_value"
    return 0
  fi

  if [[ -f "$OPENCLAW_ENV_FILE" ]]; then
    local line
    line="$(grep -E "^${key}=" "$OPENCLAW_ENV_FILE" | tail -n 1 || true)"
    if [[ -n "$line" ]]; then
      printf '%s' "${line#*=}"
      return 0
    fi
  fi

  if [[ $# -ge 2 ]]; then
    printf '%s' "$default_value"
    return 0
  fi

  return 1
}

invoke_tool() {
  local tool_name="$1"
  local args_json="${2-}"
  if [[ -z "$args_json" ]]; then
    args_json='{}'
  fi
  local payload
  payload="$(printf '{"tool":"%s","args":%s,"sessionKey":"%s"}' "$tool_name" "$args_json" "$OPENCLAW_SMOKE_SESSION")"

  curl -fsS -X POST "${OPENCLAW_BASE_URL}/tools/invoke" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${OPENCLAW_GATEWAY_TOKEN}" \
    -d "$payload"
}

require_command curl
require_command node

OPENCLAW_GATEWAY_TOKEN="$(read_env_value OPENCLAW_GATEWAY_TOKEN)"
OPENCLAW_GATEWAY_PORT="$(read_env_value OPENCLAW_GATEWAY_PORT 18789)"
OPENCLAW_BASE_URL="http://${OPENCLAW_GATEWAY_HOST}:${OPENCLAW_GATEWAY_PORT}"

printf 'Running Shopify Assistant smoke checks against %s\n' "$OPENCLAW_BASE_URL"

PING_RESPONSE="$(invoke_tool "shopify.ping" "{}")"
node - "$PING_RESPONSE" <<'NODE'
const payload = JSON.parse(process.argv[2]);
const response = payload?.result ?? payload;
if (response?.details?.response !== "pong") {
  console.error("FAIL shopify.ping: unexpected response");
  process.exit(1);
}
console.log("PASS shopify.ping");
NODE

STATUS_RESPONSE="$(invoke_tool "shopify.status" "{}")"
node - "$STATUS_RESPONSE" "$SMOKE_REQUIRE_CRON" <<'NODE'
const payload = JSON.parse(process.argv[2]);
const response = payload?.result ?? payload;
const requireCron = process.argv[3] === "1";
const details = response?.details ?? {};

if (details.ok !== true) {
  console.error(`FAIL shopify.status: ${details.error ?? "tool returned ok=false"}`);
  process.exit(1);
}
if (details.connectionOk !== true) {
  console.error(`FAIL shopify.status: Shopify connection check failed (${details.connectionError ?? "unknown error"})`);
  process.exit(1);
}

const installedCronJobs = Array.isArray(details.cronJobsInstalled) ? details.cronJobsInstalled : [];
if (requireCron && installedCronJobs.length === 0) {
  console.error("FAIL shopify.status: no cron jobs installed but SMOKE_REQUIRE_CRON=1");
  process.exit(1);
}

const deliveryChannel = details.deliveryChannel ?? "(default route)";
const deliveryTo = details.deliveryTo ?? "(not set)";
console.log(
  `PASS shopify.status: connectionOk=true, cronJobsInstalled=${installedCronJobs.join(",") || "none"}, delivery=${deliveryChannel}:${deliveryTo}`,
);
NODE

TEST_CONNECTION_RESPONSE="$(invoke_tool "shopify.testConnection" "{}")"
node - "$TEST_CONNECTION_RESPONSE" <<'NODE'
const payload = JSON.parse(process.argv[2]);
const response = payload?.result ?? payload;
const details = response?.details ?? {};
if (details.ok !== true) {
  console.error(`FAIL shopify.testConnection: ${details.error ?? "unknown error"}`);
  process.exit(1);
}
console.log(`PASS shopify.testConnection: shop=${details.shop ?? "unknown"}`);
NODE

printf 'PASS smoke-check complete\n'
