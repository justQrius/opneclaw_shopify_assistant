#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=ops/tenant-common.sh
source "$SCRIPT_DIR/tenant-common.sh"

require_root
require_command curl
require_command docker
require_command openssl
require_command python3

tenant=""
store_domain=""
timezone="$DEFAULT_TIMEZONE"
delivery_channel=""
delivery_to=""
host_port_override=""
shopify_token_file=""
shopify_token_mode=""
telegram_token_file=""
webhook_secret_file=""
webhook_public_url=""
ollama_api_key_file=""
ollama_model_id="glm-5:cloud"
ollama_base_url="https://ollama.com"
google_workspace_credentials_file=""

usage() {
  cat <<'EOF'
Usage:
  ops/tenant-create.sh --tenant <id> --store-domain <shop.myshopify.com> [options]

Required secret input:
  --shopify-token-file <path>    Read SHOPIFY_ADMIN_TOKEN from a file
  --shopify-token-stdin          Read SHOPIFY_ADMIN_TOKEN from stdin

Optional settings:
  --timezone <iana>
  --delivery-channel <name>
  --delivery-to <chat-or-peer-id>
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
    --tenant) tenant="${2:-}"; shift 2 ;;
    --store-domain) store_domain="${2:-}"; shift 2 ;;
    --timezone) timezone="${2:-}"; shift 2 ;;
    --delivery-channel) delivery_channel="${2:-}"; shift 2 ;;
    --delivery-to) delivery_to="${2:-}"; shift 2 ;;
    --host-port) host_port_override="${2:-}"; shift 2 ;;
    --shopify-token-file) shopify_token_file="${2:-}"; shopify_token_mode="file"; shift 2 ;;
    --shopify-token-stdin) shopify_token_mode="stdin"; shift ;;
    --telegram-bot-token-file) telegram_token_file="${2:-}"; shift 2 ;;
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

[[ -n "$tenant" ]] || die "--tenant is required"
[[ -n "$store_domain" ]] || die "--store-domain is required"
validate_tenant_id "$tenant"

if [[ -n "$webhook_secret_file" && -z "$webhook_public_url" ]]; then
  die "--webhook-public-url is required when --webhook-secret-file is provided"
fi
if [[ "$delivery_channel" == "telegram" && -z "$telegram_token_file" ]]; then
  die "--telegram-bot-token-file is required when --delivery-channel telegram is set"
fi

if tenant_exists "$tenant"; then
  die "tenant already exists: $tenant"
fi

case "$shopify_token_mode" in
  file) shopify_token="$(secret_from_file "$shopify_token_file")" ;;
  stdin) shopify_token="$(secret_from_stdin)" ;;
  *) die "provide --shopify-token-file or --shopify-token-stdin" ;;
esac
[[ -n "$shopify_token" ]] || die "SHOPIFY_ADMIN_TOKEN is empty"

telegram_bot_token=""
if [[ -n "$telegram_token_file" ]]; then
  telegram_bot_token="$(secret_from_file "$telegram_token_file")"
fi

webhook_secret=""
if [[ -n "$webhook_secret_file" ]]; then
  webhook_secret="$(secret_from_file "$webhook_secret_file")"
fi

ollama_api_key=""
if [[ -n "$ollama_api_key_file" ]]; then
  ollama_api_key="$(secret_from_file "$ollama_api_key_file")"
fi

host_port="$(allocate_port "$host_port_override")"
gateway_token="$(openssl rand -hex 32)"
tenant_root_path="$(tenant_root "$tenant")"
tenant_home_path="$(tenant_home "$tenant")"
env_file="$(tenant_env_file "$tenant")"
config_file="$(tenant_config_file "$tenant")"
delivery_to="${delivery_to:-$tenant}"

mkdir -p "$tenant_home_path/.openclaw" "$tenant_home_path/tmp"

{
  printf 'OPENCLAW_GATEWAY_TOKEN=%s\n' "$gateway_token"
  printf 'OPENCLAW_GATEWAY_PORT=%s\n' "$CONTAINER_GATEWAY_PORT"
  printf 'TENANT_HOST_PORT=%s\n' "$host_port"
  printf 'SHOPIFY_ASSISTANT_TENANT_ID=%s\n' "$tenant"
  printf 'SHOPIFY_ASSISTANT_STORE_DOMAIN=%s\n' "$store_domain"
  printf 'SHOPIFY_ADMIN_TOKEN=%s\n' "$shopify_token"
  if [[ -n "$telegram_bot_token" ]]; then
    printf 'TELEGRAM_BOT_TOKEN=%s\n' "$telegram_bot_token"
  fi
  if [[ -n "$webhook_secret" ]]; then
    printf 'SHOPIFY_WEBHOOK_SECRET=%s\n' "$webhook_secret"
  fi
  if [[ -n "$ollama_api_key" ]]; then
    printf 'OPENAI_API_KEY=%s\n' "$ollama_api_key"
    printf 'OLLAMA_API_KEY=%s\n' "$ollama_api_key"
    printf 'OLLAMA_CLOUD_API_KEY=%s\n' "$ollama_api_key"
  fi
  if [[ -n "$google_workspace_credentials_file" ]]; then
    printf 'GWS_ENABLED=1\n'
    printf 'GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE=%s\n' '/srv/tenant/.config/gws/credentials.json'
    printf 'GOOGLE_WORKSPACE_CLI_KEYRING_BACKEND=%s\n' 'file'
  fi
  if [[ -n "${ONBOARDING_LIFECYCLE_URL:-}" ]]; then
    printf 'SHOPIFY_ASSISTANT_LIFECYCLE_URL=%s\n' "$ONBOARDING_LIFECYCLE_URL"
  fi
  if [[ -n "${ONBOARDING_LIFECYCLE_TOKEN:-}" ]]; then
    printf 'SHOPIFY_ASSISTANT_LIFECYCLE_TOKEN=%s\n' "$ONBOARDING_LIFECYCLE_TOKEN"
  fi
} | write_text_lf "$env_file"

TENANT_ID="$tenant" \
STORE_DOMAIN="$store_domain" \
TIMEZONE_VALUE="$timezone" \
DELIVERY_CHANNEL="$delivery_channel" \
DELIVERY_TO="$delivery_to" \
GATEWAY_TOKEN="$gateway_token" \
TENANT_HOST_PORT="$host_port" \
WEBHOOK_PUBLIC_URL="$webhook_public_url" \
WEBHOOK_ENABLED="$([[ -n "$webhook_secret" ]] && printf '1' || printf '0')" \
OLLAMA_API_KEY_ENABLED="$([[ -n "$ollama_api_key" ]] && printf '1' || printf '0')" \
OLLAMA_MODEL_ID="$ollama_model_id" \
OLLAMA_BASE_URL="$ollama_base_url" \
TELEGRAM_TOKEN_FILE="$([[ -n "$telegram_bot_token" ]] && printf '/srv/tenant/.openclaw/telegram-bot-token.txt' || printf '')" \
python3 "$SCRIPT_DIR/render-tenant-config.py" | write_text_lf "$config_file"
python3 "$SCRIPT_DIR/seed-tenant-workspace.py" --tenant-home "$tenant_home_path" --store-domain "$store_domain"
python3 "$SCRIPT_DIR/sync-tenant-auth-profiles.py" --tenant-home "$tenant_home_path" --env-file "$env_file"
python3 "$SCRIPT_DIR/sync-tenant-channel-secrets.py" --tenant-home "$tenant_home_path" --env-file "$env_file"
if [[ -n "$google_workspace_credentials_file" ]]; then
  python3 "$SCRIPT_DIR/sync-tenant-openclaw-gws.py" \
    --tenant-home "$tenant_home_path" \
    --credentials-file "$google_workspace_credentials_file"
fi

chown -R 1000:1000 "$tenant_home_path"
ensure_shared_image
create_or_verify_network "$tenant"
run_tenant_container "$tenant" "$host_port"
wait_for_tenant "$tenant" "$host_port"
"$SCRIPT_DIR/tenant-smoke.sh" --tenant "$tenant"
tenant_summary "$tenant"
