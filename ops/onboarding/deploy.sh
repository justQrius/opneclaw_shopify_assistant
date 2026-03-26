#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

IMAGE_NAME="${ONBOARDING_IMAGE_NAME:-openclaw-onboarding}"
CONTAINER_NAME="${ONBOARDING_CONTAINER_NAME:-onboarding}"
ENV_FILE="${ONBOARDING_ENV_FILE:-/srv/openclaw-onboarding/onboarding.env}"
STATE_ROOT="${ONBOARDING_STATE_ROOT:-/srv/openclaw-onboarding}"
TENANT_ROOT="${ONBOARDING_TENANT_ROOT:-/srv/openclaw-tenants}"
DOCKER_SOCKET="${ONBOARDING_DOCKER_SOCKET:-/var/run/docker.sock}"
HOST_MODE="${ONBOARDING_HOST_NETWORK:-1}"

usage() {
  cat <<'EOF'
Usage:
  ops/onboarding/deploy.sh

Builds the onboarding image from ops/onboarding/Dockerfile and recreates the
live onboarding container using the hardened-host env file.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    *) printf 'ERROR: unknown argument: %s\n' "$1" >&2; exit 1 ;;
  esac
done

command -v docker >/dev/null 2>&1 || { printf 'ERROR: docker not found\n' >&2; exit 1; }
[[ "${EUID:-$(id -u)}" -eq 0 ]] || { printf 'ERROR: must run as root on the hardened host\n' >&2; exit 1; }
[[ -f "$ENV_FILE" ]] || { printf 'ERROR: env file not found: %s\n' "$ENV_FILE" >&2; exit 1; }
[[ -d "$STATE_ROOT" ]] || { printf 'ERROR: onboarding state root not found: %s\n' "$STATE_ROOT" >&2; exit 1; }
[[ -d "$TENANT_ROOT" ]] || { printf 'ERROR: tenant root not found: %s\n' "$TENANT_ROOT" >&2; exit 1; }
[[ -S "$DOCKER_SOCKET" ]] || { printf 'ERROR: docker socket not found: %s\n' "$DOCKER_SOCKET" >&2; exit 1; }

docker build -t "$IMAGE_NAME" -f "$REPO_ROOT/ops/onboarding/Dockerfile" "$REPO_ROOT" >/dev/null
docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true

run_args=(
  run -d
  --name "$CONTAINER_NAME"
  --restart unless-stopped
  --env-file "$ENV_FILE"
  -v "$STATE_ROOT:$STATE_ROOT"
  -v "$TENANT_ROOT:$TENANT_ROOT"
  -v "$DOCKER_SOCKET:$DOCKER_SOCKET"
  -v "$REPO_ROOT:/app"
  -w /app
)

if [[ "$HOST_MODE" == "1" ]]; then
  run_args+=(--network host)
else
  run_args+=(--add-host host.docker.internal:host-gateway -p 127.0.0.1:19801:3000)
fi

docker "${run_args[@]}" "$IMAGE_NAME" >/dev/null
sleep 3
docker exec "$CONTAINER_NAME" bash --version >/dev/null
docker exec "$CONTAINER_NAME" python3 --version >/dev/null
docker logs --tail 20 "$CONTAINER_NAME"
