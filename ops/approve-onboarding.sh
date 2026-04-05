#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

ONBOARDING_PENDING_ROOT="${ONBOARDING_PENDING_ROOT:-/srv/openclaw-onboarding/pending}"
ONBOARDING_PROVISIONED_ROOT="${ONBOARDING_PROVISIONED_ROOT:-/srv/openclaw-onboarding/provisioned}"

request_id=""
tenant_override=""
delivery_channel=""
delivery_to=""
timezone=""
host_port=""
telegram_bot_token_file=""
webhook_secret_file=""
webhook_public_url=""
ollama_api_key_file=""
ollama_model_id=""
ollama_base_url=""
google_workspace_credentials_file=""

request_dir=""
metadata_path=""
request_shop=""
request_status=""
request_suggested_tenant=""
request_token_path=""
request_delivery_channel=""
request_delivery_to=""
resolved_tenant=""
resolved_delivery_to=""

usage() {
  cat <<'EOF'
Usage:
  ops/approve-onboarding.sh --store <pending-request-dir> [options]

Required:
  --store <dir>                     Pending onboarding request directory name

Optional overrides:
  --tenant <name>                   Override suggested tenant id
  --delivery-channel <channel>
  --delivery-to <recipient>
  --timezone <iana>
  --host-port <port>
  --telegram-bot-token-file <path>
  --webhook-secret-file <path>
  --webhook-public-url <https://...>
  --ollama-api-key-file <path>
  --ollama-model-id <id>
  --ollama-base-url <url>
  --google-workspace-credentials-file <path>
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --store) request_id="${2:-}"; shift 2 ;;
    --tenant) tenant_override="${2:-}"; shift 2 ;;
    --delivery-channel) delivery_channel="${2:-}"; shift 2 ;;
    --delivery-to) delivery_to="${2:-}"; shift 2 ;;
    --timezone) timezone="${2:-}"; shift 2 ;;
    --host-port) host_port="${2:-}"; shift 2 ;;
    --telegram-bot-token-file) telegram_bot_token_file="${2:-}"; shift 2 ;;
    --webhook-secret-file) webhook_secret_file="${2:-}"; shift 2 ;;
    --webhook-public-url) webhook_public_url="${2:-}"; shift 2 ;;
    --ollama-api-key-file) ollama_api_key_file="${2:-}"; shift 2 ;;
    --ollama-model-id) ollama_model_id="${2:-}"; shift 2 ;;
    --ollama-base-url) ollama_base_url="${2:-}"; shift 2 ;;
    --google-workspace-credentials-file) google_workspace_credentials_file="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

require_root
require_command bash
require_command curl
require_command docker
require_command python3

[[ -n "$request_id" ]] || die "--store is required"

request_dir="$ONBOARDING_PENDING_ROOT/$request_id"
metadata_path="$request_dir/metadata.json"

[[ -d "$request_dir" ]] || die "pending onboarding request not found: $request_id"
[[ -f "$metadata_path" ]] || die "metadata.json not found for onboarding request: $request_id"

load_request_context() {
  eval "$(
    python3 - "$metadata_path" "$request_dir" "$request_id" <<'PY'
import json
import shlex
import sys
from pathlib import Path

metadata_path = Path(sys.argv[1])
request_dir = Path(sys.argv[2])
request_id = sys.argv[3]

try:
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
except json.JSONDecodeError as exc:
    raise SystemExit(f"invalid metadata.json: {exc}")

shop = str(data.get("shop") or "").strip().lower()
if not shop:
    raise SystemExit("metadata.shop is required")

def sanitize_store_dir(value: str) -> str:
    cleaned = []
    previous_dash = False
    for char in value.lower():
        if char.isalnum():
            cleaned.append(char)
            previous_dash = False
        elif not previous_dash:
            cleaned.append("-")
            previous_dash = True
    return "".join(cleaned).strip("-")

suggested_tenant = str(data.get("suggestedTenant") or "").strip()
if not suggested_tenant:
    suggested_tenant = sanitize_store_dir(shop) or request_id

shopify_token_path = str(data.get("shopifyTokenPath") or "").strip()
if not shopify_token_path:
    shopify_token_path = str(request_dir / "shopify-token.txt")

status = str(data.get("status") or "").strip() or "pending"
delivery = data.get("delivery") if isinstance(data.get("delivery"), dict) else {}

changed = False
if data.get("suggestedTenant") != suggested_tenant:
    data["suggestedTenant"] = suggested_tenant
    changed = True
if data.get("shopifyTokenPath") != shopify_token_path:
    data["shopifyTokenPath"] = shopify_token_path
    changed = True
if data.get("status") != status:
    data["status"] = status
    changed = True
if changed:
    metadata_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")

values = {
    "request_shop": shop,
    "request_status": status,
    "request_suggested_tenant": suggested_tenant,
    "request_token_path": shopify_token_path,
    "request_delivery_channel": str(delivery.get("channel") or "").strip(),
    "request_delivery_to": str(delivery.get("chatId") or "").strip(),
}
for key, value in values.items():
    print(f"{key}={shlex.quote(value)}")
PY
  )"
}

write_metadata_state() {
  local state="$1"
  local timestamp="$2"
  local extra_json="${3-}"

  if [[ -z "$extra_json" ]]; then
    extra_json='{}'
  fi

  STATE_NAME="$state" \
  STATE_AT="$timestamp" \
  STATE_EXTRA_JSON="$extra_json" \
  python3 - "$metadata_path" <<'PY'
import json
import os
import sys
from pathlib import Path

path = Path(sys.argv[1])
data = json.loads(path.read_text(encoding="utf-8"))
extra = json.loads(os.environ.get("STATE_EXTRA_JSON", "{}"))

data["status"] = os.environ["STATE_NAME"]
data["updatedAt"] = os.environ["STATE_AT"]

if os.environ["STATE_NAME"] == "provisioning":
    data["provisioningStartedAt"] = os.environ["STATE_AT"]
elif os.environ["STATE_NAME"] == "provisioned":
    data["provisionedAt"] = os.environ["STATE_AT"]
elif os.environ["STATE_NAME"] == "failed":
    data["failedAt"] = os.environ["STATE_AT"]

for key, value in extra.items():
    if value is None:
        data.pop(key, None)
    else:
        data[key] = value

path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
PY
}

stderr_summary_from_file() {
  local path="$1"
  python3 - "$path" <<'PY'
import sys
from pathlib import Path

text = Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace")
lines = [line.strip() for line in text.splitlines() if line.strip()]
summary = " | ".join(lines[-10:])
print(summary[:1000], end="")
PY
}

run_step_with_capture() {
  local stdout_file="$1"
  local stderr_file="$2"
  shift 2
  "$@" > >(tee "$stdout_file") 2> >(tee "$stderr_file" >&2)
}

build_provisioning_state_json() {
  local tenant="$1"
  local timezone="$2"
  local channel="$3"
  local delivery_to="$4"
  local host_port="$5"
  local webhook_public_url="$6"

  python3 - "$tenant" "$timezone" "$channel" "$delivery_to" "$host_port" "$webhook_public_url" <<'PY'
import json
import sys

tenant, timezone, channel, delivery_to, host_port, webhook_public_url = sys.argv[1:7]
payload = {
    "provisioning": {
        "tenant": tenant,
        "storeDomain": None,
        "timezone": timezone or None,
        "deliveryChannel": channel or None,
        "deliveryTo": delivery_to or None,
        "hostPort": host_port or None,
        "webhookPublicUrl": webhook_public_url or None,
    },
    "lastFailure": None,
    "lastWarning": None,
}
print(json.dumps(payload), end="")
PY
}

build_failure_state_json() {
  local step="$1"
  local summary="$2"
  local exit_code="$3"
  local tenant_created="$4"

  python3 - "$step" "$summary" "$exit_code" "$tenant_created" <<'PY'
import json
import sys

step, summary, exit_code, tenant_created = sys.argv[1:5]
print(json.dumps({
    "lastFailure": {
        "step": step,
        "exitCode": int(exit_code),
        "stderrSummary": summary,
        "tenantCreated": tenant_created == "true",
    }
}), end="")
PY
}

build_step_failure_json() {
  local step="$1"
  local summary="$2"

  python3 - "$step" "$summary" <<'PY'
import json
import sys

step, summary = sys.argv[1:3]
print(json.dumps({
    "lastFailure": {
        "step": step,
        "exitCode": 1,
        "stderrSummary": summary,
        "tenantCreated": True,
    }
}), end="")
PY
}

build_provisioned_state_json() {
  local tenant="$1"
  local host_port="$2"
  local webhooks_registered="$3"
  local first_brief_sent="$4"
  local warning_exit_code="$5"
  local warning_summary="$6"

  python3 - "$tenant" "$host_port" "$webhooks_registered" "$first_brief_sent" "$warning_exit_code" "$warning_summary" <<'PY'
import json
import sys

tenant, host_port, webhooks_registered, first_brief_sent, warning_exit_code, warning_summary = sys.argv[1:7]
payload = {
    "tenant": tenant,
    "hostPort": host_port,
    "provisioning": {
        "firstBriefSent": first_brief_sent == "true",
        "webhooksRegistered": webhooks_registered == "true",
    },
    "lastFailure": None,
}
if warning_exit_code:
    payload["lastWarning"] = {
        "step": "first-brief-send",
        "exitCode": int(warning_exit_code),
        "stderrSummary": warning_summary,
    }
else:
    payload["lastWarning"] = None
print(json.dumps(payload), end="")
PY
}

details_field_from_payload() {
  local payload_json="$1"
  local field_name="$2"
  python3 - "$payload_json" "$field_name" <<'PY'
import json
import sys

payload = json.loads(sys.argv[1])
field = sys.argv[2]
result = payload.get("result", payload)
details = result.get("details") if isinstance(result, dict) else None
value = details.get(field) if isinstance(details, dict) else None
if isinstance(value, bool):
    print("true" if value else "false", end="")
elif value is None:
    print("", end="")
else:
    print(str(value), end="")
PY
}

load_request_context

resolved_tenant="${tenant_override:-$request_suggested_tenant}"
validate_tenant_id "$resolved_tenant"

case "$request_status" in
  pending)
    ;;
  failed)
    if tenant_exists "$resolved_tenant"; then
      die "request '$request_id' is failed but tenant '$resolved_tenant' already exists; inspect or remove it before retrying"
    fi
    ;;
  provisioning)
    ;;
  provisioned|approved|succeeded)
    die "request '$request_id' is already $request_status"
    ;;
  *)
    die "unsupported onboarding request status '$request_status' for '$request_id'"
    ;;
esac

[[ -f "$request_token_path" ]] || die "shopify token file not found for '$request_id': $request_token_path"

delivery_channel="${delivery_channel:-$request_delivery_channel}"
resolved_delivery_to="${delivery_to:-$request_delivery_to}"
if [[ -n "$delivery_channel" && -z "$resolved_delivery_to" ]]; then
  resolved_delivery_to="$resolved_tenant"
fi

timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
provisioning_state_json="$(build_provisioning_state_json "$resolved_tenant" "$timezone" "$delivery_channel" "$resolved_delivery_to" "$host_port" "$webhook_public_url")"
write_metadata_state "provisioning" "$timestamp" "$provisioning_state_json"

command_args=(
  --tenant "$resolved_tenant"
  --store-domain "$request_shop"
  --shopify-token-file "$request_token_path"
)

if [[ -n "$timezone" ]]; then command_args+=(--timezone "$timezone"); fi
if [[ -n "$delivery_channel" ]]; then command_args+=(--delivery-channel "$delivery_channel"); fi
if [[ -n "$resolved_delivery_to" ]]; then command_args+=(--delivery-to "$resolved_delivery_to"); fi
if [[ -n "$host_port" ]]; then command_args+=(--host-port "$host_port"); fi
if [[ -n "$telegram_bot_token_file" ]]; then command_args+=(--telegram-bot-token-file "$telegram_bot_token_file"); fi
if [[ -n "$webhook_secret_file" ]]; then command_args+=(--webhook-secret-file "$webhook_secret_file"); fi
if [[ -n "$webhook_public_url" ]]; then command_args+=(--webhook-public-url "$webhook_public_url"); fi
if [[ -n "$ollama_api_key_file" ]]; then command_args+=(--ollama-api-key-file "$ollama_api_key_file"); fi
if [[ -n "$ollama_model_id" ]]; then command_args+=(--ollama-model-id "$ollama_model_id"); fi
if [[ -n "$ollama_base_url" ]]; then command_args+=(--ollama-base-url "$ollama_base_url"); fi
if [[ -n "$google_workspace_credentials_file" ]]; then command_args+=(--google-workspace-credentials-file "$google_workspace_credentials_file"); fi

work_dir="$(mktemp -d /tmp/approve-onboarding-XXXXXXXX)"
trap 'rm -rf "$work_dir"' EXIT

create_stdout="$work_dir/create.stdout"
create_stderr="$work_dir/create.stderr"

if ! run_step_with_capture "$create_stdout" "$create_stderr" "$SCRIPT_DIR/tenant-create.sh" "${command_args[@]}"; then
  exit_code=$?
  tenant_created="false"
  if tenant_exists "$resolved_tenant"; then
    tenant_created="true"
  fi
  stderr_summary="$(stderr_summary_from_file "$create_stderr")"
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  write_metadata_state "failed" "$timestamp" "$(build_failure_state_json "create" "$stderr_summary" "$exit_code" "$tenant_created")"
  exit "$exit_code"
fi

webhooks_registered="false"
if [[ -n "$webhook_secret_file" && -n "$webhook_public_url" ]]; then
  webhook_payload="$(invoke_tenant_tool "$resolved_tenant" "shopify.setupWebhooks" '{"dryRun":false}' "ops-onboarding-webhooks")" || {
    timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
    write_metadata_state "failed" "$timestamp" '{"lastFailure":{"step":"setupWebhooks","exitCode":1,"stderrSummary":"shopify.setupWebhooks invocation failed","tenantCreated":true}}'
    exit 1
  }
  if [[ "$(details_field_from_payload "$webhook_payload" "ok")" != "true" ]]; then
    timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
    webhook_error="$(details_field_from_payload "$webhook_payload" "error")"
    write_metadata_state "failed" "$timestamp" "$(build_step_failure_json "setupWebhooks" "$webhook_error")"
    exit 1
  fi
  webhooks_registered="true"
fi

policy_payload="$(invoke_tenant_tool "$resolved_tenant" "shopify.notificationPolicy" '{"action":"apply","confirm":true}' "ops-onboarding-policy")" || {
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  write_metadata_state "failed" "$timestamp" '{"lastFailure":{"step":"notificationPolicy","exitCode":1,"stderrSummary":"shopify.notificationPolicy invocation failed","tenantCreated":true}}'
  exit 1
}
if [[ "$(details_field_from_payload "$policy_payload" "ok")" != "true" ]]; then
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  policy_error="$(details_field_from_payload "$policy_payload" "error")"
  write_metadata_state "failed" "$timestamp" "$(build_step_failure_json "notificationPolicy" "$policy_error")"
  exit 1
fi

sync_payload="$(invoke_tenant_tool "$resolved_tenant" "shopify.syncNow" '{}' "ops-onboarding-sync")" || {
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  write_metadata_state "failed" "$timestamp" '{"lastFailure":{"step":"syncNow","exitCode":1,"stderrSummary":"shopify.syncNow invocation failed","tenantCreated":true}}'
  exit 1
}
if [[ "$(details_field_from_payload "$sync_payload" "ok")" != "true" ]]; then
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  sync_error="$(details_field_from_payload "$sync_payload" "error")"
  write_metadata_state "failed" "$timestamp" "$(build_step_failure_json "syncNow" "$sync_error")"
  exit 1
fi

warning_exit_code=""
warning_summary=""
first_brief_sent="false"
if [[ -n "$delivery_channel" ]]; then
  brief_payload="$(invoke_tenant_tool "$resolved_tenant" "shopify.dailyBrief" '{}' "ops-onboarding-brief" || true)"
  brief_text=""
  if [[ -n "$brief_payload" ]]; then
    brief_text="$(tool_payload_text "$brief_payload")"
  fi
  if [[ -n "$brief_text" ]]; then
    message_stdout="$work_dir/message.stdout"
    message_stderr="$work_dir/message.stderr"
    if run_step_with_capture "$message_stdout" "$message_stderr" \
      docker exec "$resolved_tenant" openclaw message send \
        --channel "$delivery_channel" \
        --target "$resolved_delivery_to" \
        --message "$brief_text"; then
      first_brief_sent="true"
    else
      warning_exit_code="$?"
      warning_summary="$(stderr_summary_from_file "$message_stderr")"
      printf 'WARNING: first brief delivery failed for %s (%s)\n' "$resolved_tenant" "$warning_summary" >&2
    fi
  fi
fi

mkdir -p "$ONBOARDING_PROVISIONED_ROOT"
target_dir="$ONBOARDING_PROVISIONED_ROOT/$request_id"
[[ ! -e "$target_dir" ]] || die "provisioned request path already exists: $target_dir"
mv "$request_dir" "$target_dir"
request_dir="$target_dir"
metadata_path="$target_dir/metadata.json"

python3 - "$target_dir/metadata.json" "$target_dir/shopify-token.txt" <<'PY'
import json
import sys
from pathlib import Path

metadata_path = Path(sys.argv[1])
token_path = Path(sys.argv[2])
data = json.loads(metadata_path.read_text(encoding="utf-8"))
data["shopifyTokenPath"] = str(token_path)
metadata_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
PY

resolved_host_port="$(resolve_tenant_host_port "$resolved_tenant")"
timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
write_metadata_state "provisioned" "$timestamp" "$(build_provisioned_state_json "$resolved_tenant" "$resolved_host_port" "$webhooks_registered" "$first_brief_sent" "$warning_exit_code" "$warning_summary")"
