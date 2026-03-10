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

request_dir=""
metadata_path=""
request_shop=""
request_status=""
request_suggested_tenant=""
request_token_path=""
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
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

require_root
require_command bash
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
    result = "".join(cleaned).strip("-")
    return result

suggested_tenant = str(data.get("suggestedTenant") or "").strip()
if not suggested_tenant:
    suggested_tenant = sanitize_store_dir(shop) or request_id

shopify_token_path = str(data.get("shopifyTokenPath") or "").strip()
if not shopify_token_path:
    shopify_token_path = str(request_dir / "shopify-token.txt")

status = str(data.get("status") or "").strip() or "pending"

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
}
for key, value in values.items():
    print(f"{key}={shlex.quote(value)}")
PY
  )"
}

update_metadata_approved() {
  local tenant="$1"
  local timestamp="$2"

  APPROVED_TENANT="$tenant" \
  APPROVED_AT="$timestamp" \
  APPROVED_TIMEZONE="${timezone:-}" \
  APPROVED_DELIVERY_CHANNEL="${delivery_channel:-}" \
  APPROVED_DELIVERY_TO="${resolved_delivery_to:-}" \
  APPROVED_HOST_PORT="${host_port:-}" \
  APPROVED_WEBHOOK_PUBLIC_URL="${webhook_public_url:-}" \
  APPROVED_OLLAMA_MODEL_ID="${ollama_model_id:-}" \
  APPROVED_OLLAMA_BASE_URL="${ollama_base_url:-}" \
  APPROVED_HAS_TELEGRAM_TOKEN="$([[ -n "$telegram_bot_token_file" ]] && printf 'true' || printf 'false')" \
  APPROVED_HAS_WEBHOOK_SECRET="$([[ -n "$webhook_secret_file" ]] && printf 'true' || printf 'false')" \
  APPROVED_HAS_OLLAMA_KEY="$([[ -n "$ollama_api_key_file" ]] && printf 'true' || printf 'false')" \
  python3 - "$metadata_path" <<'PY'
import json
import os
import sys
from pathlib import Path

path = Path(sys.argv[1])
data = json.loads(path.read_text(encoding="utf-8"))

def set_if_present(target, key, value):
    if value:
        target[key] = value

data["status"] = "approved"
data["approvedAt"] = os.environ["APPROVED_AT"]
data["updatedAt"] = os.environ["APPROVED_AT"]
data["provisioning"] = {
    "tenant": os.environ["APPROVED_TENANT"],
    "storeDomain": data.get("shop", ""),
}
set_if_present(data["provisioning"], "timezone", os.environ.get("APPROVED_TIMEZONE", ""))
set_if_present(data["provisioning"], "deliveryChannel", os.environ.get("APPROVED_DELIVERY_CHANNEL", ""))
set_if_present(data["provisioning"], "deliveryTo", os.environ.get("APPROVED_DELIVERY_TO", ""))
set_if_present(data["provisioning"], "hostPort", os.environ.get("APPROVED_HOST_PORT", ""))
set_if_present(data["provisioning"], "webhookPublicUrl", os.environ.get("APPROVED_WEBHOOK_PUBLIC_URL", ""))
set_if_present(data["provisioning"], "ollamaModelId", os.environ.get("APPROVED_OLLAMA_MODEL_ID", ""))
set_if_present(data["provisioning"], "ollamaBaseUrl", os.environ.get("APPROVED_OLLAMA_BASE_URL", ""))
data["provisioning"]["hasTelegramBotTokenFile"] = os.environ.get("APPROVED_HAS_TELEGRAM_TOKEN", "false") == "true"
data["provisioning"]["hasWebhookSecretFile"] = os.environ.get("APPROVED_HAS_WEBHOOK_SECRET", "false") == "true"
data["provisioning"]["hasOllamaApiKeyFile"] = os.environ.get("APPROVED_HAS_OLLAMA_KEY", "false") == "true"
for key in ("failedAt", "lastFailure", "lastWarning", "succeededAt", "tenant", "hostPort"):
    data.pop(key, None)
path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
PY
}

update_metadata_failed() {
  local step="$1"
  local exit_code="$2"
  local stderr_summary="$3"
  local tenant_created="$4"
  local timestamp="$5"

  FAILED_STEP="$step" \
  FAILED_EXIT_CODE="$exit_code" \
  FAILED_STDERR="$stderr_summary" \
  FAILED_TENANT_CREATED="$tenant_created" \
  FAILED_AT="$timestamp" \
  python3 - "$metadata_path" <<'PY'
import json
import os
import sys
from pathlib import Path

path = Path(sys.argv[1])
data = json.loads(path.read_text(encoding="utf-8"))
data["status"] = "failed"
data["failedAt"] = os.environ["FAILED_AT"]
data["updatedAt"] = os.environ["FAILED_AT"]
data["lastFailure"] = {
    "step": os.environ["FAILED_STEP"],
    "exitCode": int(os.environ["FAILED_EXIT_CODE"]),
    "stderrSummary": os.environ["FAILED_STDERR"],
    "tenantCreated": os.environ["FAILED_TENANT_CREATED"] == "true",
}
path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
PY
}

update_metadata_succeeded() {
  local timestamp="$1"
  local tenant="$2"
  local resolved_host_port="$3"
  local warning_exit_code="${4:-}"
  local warning_summary="${5:-}"

  SUCCEEDED_AT="$timestamp" \
  SUCCEEDED_TENANT="$tenant" \
  SUCCEEDED_HOST_PORT="$resolved_host_port" \
  WARNING_EXIT_CODE="$warning_exit_code" \
  WARNING_SUMMARY="$warning_summary" \
  python3 - "$metadata_path" <<'PY'
import json
import os
import sys
from pathlib import Path

path = Path(sys.argv[1])
data = json.loads(path.read_text(encoding="utf-8"))
data["status"] = "succeeded"
data["succeededAt"] = os.environ["SUCCEEDED_AT"]
data["updatedAt"] = os.environ["SUCCEEDED_AT"]
data["tenant"] = os.environ["SUCCEEDED_TENANT"]
data["hostPort"] = os.environ["SUCCEEDED_HOST_PORT"]
data.pop("failedAt", None)
data.pop("lastFailure", None)
if os.environ.get("WARNING_EXIT_CODE"):
    data["lastWarning"] = {
        "step": "ready-state-message",
        "exitCode": int(os.environ["WARNING_EXIT_CODE"]),
        "stderrSummary": os.environ.get("WARNING_SUMMARY", ""),
    }
else:
    data.pop("lastWarning", None)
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

load_request_context

resolved_tenant="${tenant_override:-$request_suggested_tenant}"
validate_tenant_id "$resolved_tenant"

case "$request_status" in
  pending)
    ;;
  failed)
    if tenant_exists "$resolved_tenant"; then
      die "pending request '$request_id' previously failed, but tenant '$resolved_tenant' already exists; inspect/remove the tenant or use the manual fallback path before retrying"
    fi
    ;;
  approved|succeeded)
    die "pending request '$request_id' is already $request_status"
    ;;
  *)
    die "unsupported onboarding request status '$request_status' for '$request_id'"
    ;;
esac

[[ -f "$request_token_path" ]] || die "shopify token file not found for '$request_id': $request_token_path"

if [[ -n "$delivery_channel" || -n "$delivery_to" ]]; then
  resolved_delivery_to="${delivery_to:-$resolved_tenant}"
fi

timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
update_metadata_approved "$resolved_tenant" "$timestamp"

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

work_dir="$(mktemp -d /tmp/approve-onboarding-XXXXXXXX)"
trap 'rm -rf "$work_dir"' EXIT

create_stdout="$work_dir/create.stdout"
create_stderr="$work_dir/create.stderr"

if run_step_with_capture "$create_stdout" "$create_stderr" "$SCRIPT_DIR/tenant-create.sh" "${command_args[@]}"; then
  :
else
  exit_code=$?
  tenant_created="false"
  if tenant_exists "$resolved_tenant"; then
    tenant_created="true"
  fi
  stderr_summary="$(stderr_summary_from_file "$create_stderr")"
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  update_metadata_failed "create" "$exit_code" "$stderr_summary" "$tenant_created" "$timestamp"
  exit "$exit_code"
fi

smoke_stdout="$work_dir/smoke.stdout"
smoke_stderr="$work_dir/smoke.stderr"

if run_step_with_capture "$smoke_stdout" "$smoke_stderr" "$SCRIPT_DIR/tenant-smoke.sh" --tenant "$resolved_tenant"; then
  :
else
  exit_code=$?
  stderr_summary="$(stderr_summary_from_file "$smoke_stderr")"
  timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  update_metadata_failed "smoke" "$exit_code" "$stderr_summary" "true" "$timestamp"
  exit "$exit_code"
fi

warning_exit_code=""
warning_summary=""
if [[ -n "$delivery_channel" ]]; then
  message_stdout="$work_dir/message.stdout"
  message_stderr="$work_dir/message.stderr"
  if run_step_with_capture "$message_stdout" "$message_stderr" \
    docker exec "$resolved_tenant" openclaw message send \
      --channel "$delivery_channel" \
      --target "$resolved_delivery_to" \
      --message "Your Shopify assistant is connected and ready."; then
    :
  else
    warning_exit_code="$?"
    warning_summary="$(stderr_summary_from_file "$message_stderr")"
    printf 'WARNING: ready-state message failed for %s (%s)\n' "$resolved_tenant" "$warning_summary" >&2
  fi
fi

resolved_host_port="$(resolve_tenant_host_port "$resolved_tenant")"
timestamp="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
update_metadata_succeeded "$timestamp" "$resolved_tenant" "$resolved_host_port" "$warning_exit_code" "$warning_summary"

mkdir -p "$ONBOARDING_PROVISIONED_ROOT"
target_dir="$ONBOARDING_PROVISIONED_ROOT/$request_id"
[[ ! -e "$target_dir" ]] || die "provisioned request path already exists: $target_dir"
mv "$request_dir" "$target_dir"
