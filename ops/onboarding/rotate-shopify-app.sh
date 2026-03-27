#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

ENV_FILE="${ONBOARDING_ENV_FILE:-/srv/openclaw-onboarding/onboarding.env}"
WEBHOOK_SECRET_FILE="${ONBOARDING_WEBHOOK_SECRET_FILE:-/srv/openclaw-onboarding/secrets/shopify-webhook-secret.txt}"
ROLLBACK_ROOT="${ONBOARDING_ROTATION_BACKUP_ROOT:-/srv/openclaw-onboarding/backups}"
HEALTHCHECK_URL="${ONBOARDING_HEALTHCHECK_URL:-http://127.0.0.1:19801/onboard}"
VERIFY_DEPLOY="${ONBOARDING_VERIFY_DEPLOY:-1}"

mode="rotate"
client_id=""
client_secret_file=""
rollback_dir=""
label=""

usage() {
  cat <<'EOF'
Usage:
  ops/onboarding/rotate-shopify-app.sh --client-id <id> --client-secret-file <path> [options]
  ops/onboarding/rotate-shopify-app.sh --rollback-dir <path> --rollback [options]

Rotates the onboarding Shopify app identity by updating:
  - SHOPIFY_CLIENT_ID in onboarding.env
  - SHOPIFY_CLIENT_SECRET in onboarding.env
  - /srv/openclaw-onboarding/secrets/shopify-webhook-secret.txt

It creates a timestamped rollback bundle before changing anything and redeploys
the onboarding container through ops/onboarding/deploy.sh.

Options:
  --client-id <id>              New Shopify app client id
  --client-secret-file <path>   File containing the new Shopify app client secret
  --label <text>                Optional human label recorded in the rollback bundle
  --rollback                    Restore onboarding.env and webhook secret from a prior backup
  --rollback-dir <path>         Backup directory created by a prior rotation
  --no-verify                   Skip post-deploy /onboard health check
EOF
}

die() {
  printf 'ERROR: %s\n' "$1" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || die "required command not found: $1"
}

write_text_lf() {
  local target="$1"
  python3 - "$target" <<'PY'
import sys
from pathlib import Path

target = Path(sys.argv[1])
data = sys.stdin.read().replace("\r\n", "\n").replace("\r", "\n")
target.write_text(data, encoding="utf-8", newline="\n")
PY
}

secret_from_file() {
  local source="$1"
  [[ -f "$source" ]] || die "secret file not found: $source"
  python3 - "$source" <<'PY'
import sys
from pathlib import Path
print(Path(sys.argv[1]).read_text(encoding="utf-8").strip(), end="")
PY
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --client-id) client_id="${2:-}"; shift 2 ;;
    --client-secret-file) client_secret_file="${2:-}"; shift 2 ;;
    --label) label="${2:-}"; shift 2 ;;
    --rollback) mode="rollback"; shift ;;
    --rollback-dir) rollback_dir="${2:-}"; shift 2 ;;
    --no-verify) VERIFY_DEPLOY="0"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

require_command bash
require_command curl
require_command python3

[[ "${EUID:-$(id -u)}" -eq 0 ]] || die "must run as root on the hardened host"
[[ -f "$ENV_FILE" ]] || die "env file not found: $ENV_FILE"
[[ -f "$WEBHOOK_SECRET_FILE" ]] || die "webhook secret file not found: $WEBHOOK_SECRET_FILE"
[[ -d "$ROLLBACK_ROOT" ]] || mkdir -p "$ROLLBACK_ROOT"

if [[ "$mode" == "rollback" ]]; then
  [[ -n "$rollback_dir" ]] || die "--rollback-dir is required with --rollback"
  [[ -d "$rollback_dir" ]] || die "rollback directory not found: $rollback_dir"
  [[ -f "$rollback_dir/onboarding.env" ]] || die "rollback onboarding.env missing in $rollback_dir"
  [[ -f "$rollback_dir/shopify-webhook-secret.txt" ]] || die "rollback webhook secret missing in $rollback_dir"

  cp "$rollback_dir/onboarding.env" "$ENV_FILE"
  cp "$rollback_dir/shopify-webhook-secret.txt" "$WEBHOOK_SECRET_FILE"
  chmod 600 "$ENV_FILE" "$WEBHOOK_SECRET_FILE"
  bash "$SCRIPT_DIR/deploy.sh"
  if [[ "$VERIFY_DEPLOY" == "1" ]]; then
    curl -fsS "$HEALTHCHECK_URL" >/dev/null
  fi
  printf 'Rolled back onboarding app identity from %s\n' "$rollback_dir"
  exit 0
fi

[[ -n "$client_id" ]] || die "--client-id is required"
[[ -n "$client_secret_file" ]] || die "--client-secret-file is required"

client_secret="$(secret_from_file "$client_secret_file")"
[[ -n "$client_secret" ]] || die "client secret is empty"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
safe_label="${label//[^A-Za-z0-9._-]/-}"
backup_dir="$ROLLBACK_ROOT/shopify-app-rotation-$timestamp"
if [[ -n "$safe_label" ]]; then
  backup_dir="$backup_dir-$safe_label"
fi
mkdir -p "$backup_dir"

cp "$ENV_FILE" "$backup_dir/onboarding.env"
cp "$WEBHOOK_SECRET_FILE" "$backup_dir/shopify-webhook-secret.txt"
chmod 600 "$backup_dir/onboarding.env" "$backup_dir/shopify-webhook-secret.txt"

python3 - "$ENV_FILE" "$client_id" "$client_secret" <<'PY'
import sys
from pathlib import Path

env_path = Path(sys.argv[1])
client_id = sys.argv[2]
client_secret = sys.argv[3]

lines = env_path.read_text(encoding="utf-8").splitlines()
updated = []
seen_id = False
seen_secret = False

for line in lines:
    if line.startswith("SHOPIFY_CLIENT_ID="):
        updated.append(f"SHOPIFY_CLIENT_ID={client_id}")
        seen_id = True
    elif line.startswith("SHOPIFY_CLIENT_SECRET="):
        updated.append(f"SHOPIFY_CLIENT_SECRET={client_secret}")
        seen_secret = True
    else:
        updated.append(line)

if not seen_id:
    updated.append(f"SHOPIFY_CLIENT_ID={client_id}")
if not seen_secret:
    updated.append(f"SHOPIFY_CLIENT_SECRET={client_secret}")

env_path.write_text("\n".join(updated) + "\n", encoding="utf-8", newline="\n")
PY

printf '%s\n' "$client_secret" | write_text_lf "$WEBHOOK_SECRET_FILE"
chmod 600 "$ENV_FILE" "$WEBHOOK_SECRET_FILE"

cat >"$backup_dir/README.txt" <<EOF
Shopify app rotation backup
Timestamp: $timestamp
Label: ${label:-none}
Rollback:
  bash $SCRIPT_DIR/rotate-shopify-app.sh --rollback --rollback-dir $backup_dir
EOF

bash "$SCRIPT_DIR/deploy.sh"

if [[ "$VERIFY_DEPLOY" == "1" ]]; then
  curl -fsS "$HEALTHCHECK_URL" >/dev/null
fi

printf 'Rotated onboarding app identity.\n'
printf 'Rollback bundle: %s\n' "$backup_dir"
