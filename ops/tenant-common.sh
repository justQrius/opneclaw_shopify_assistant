#!/usr/bin/env bash
set -euo pipefail

TENANT_ROOT_BASE="${TENANT_ROOT_BASE:-/srv/openclaw-tenants}"
OPENCLAW_TENANT_IMAGE="${OPENCLAW_TENANT_IMAGE:-openclaw-tenant-proof}"
TENANT_PORT_START="${TENANT_PORT_START:-19789}"
TENANT_PORT_END="${TENANT_PORT_END:-19899}"
DEFAULT_TIMEZONE="${DEFAULT_TIMEZONE:-America/New_York}"
CONTAINER_GATEWAY_PORT="${CONTAINER_GATEWAY_PORT:-18789}"
TENANT_GATEWAY_HOST="${TENANT_GATEWAY_HOST:-127.0.0.1}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SMOKE_SCRIPT="$REPO_ROOT/scripts/smoke-check.sh"
TENANT_IMAGE_DOCKERFILE="$REPO_ROOT/ops/containers/openclaw-tenant/Dockerfile"

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

require_command() {
  local cmd="$1"
  command -v "$cmd" >/dev/null 2>&1 || die "required command not found: $cmd"
}

require_root() {
  [[ "${EUID:-$(id -u)}" -eq 0 ]] || die "must run as root on the hardened host"
}

validate_tenant_id() {
  local tenant="$1"
  [[ "$tenant" =~ ^[a-z0-9][a-z0-9-]{1,31}$ ]] || die "tenant id must match ^[a-z0-9][a-z0-9-]{1,31}$"
}

tenant_root() {
  printf '%s/%s' "$TENANT_ROOT_BASE" "$1"
}

tenant_home() {
  printf '%s/home' "$(tenant_root "$1")"
}

tenant_env_file() {
  printf '%s/.env' "$(tenant_root "$1")"
}

tenant_config_file() {
  printf '%s/.openclaw/openclaw.json' "$(tenant_home "$1")"
}

tenant_network() {
  printf '%s-net' "$1"
}

tenant_exists() {
  local tenant="$1"
  [[ -d "$(tenant_root "$tenant")" ]] || docker inspect "$tenant" >/dev/null 2>&1
}

read_env_value() {
  local env_file="$1"
  local key="$2"
  python3 - "$env_file" "$key" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
key = sys.argv[2]
if not path.exists():
    raise SystemExit(1)
for raw in path.read_text(encoding="utf-8").splitlines():
    if raw.startswith(f"{key}="):
        print(raw.split("=", 1)[1])
        raise SystemExit(0)
raise SystemExit(1)
PY
}

docker_published_host_port() {
  local tenant="$1"
  local binding
  binding="$(docker inspect --format "{{(index (index .NetworkSettings.Ports \"${CONTAINER_GATEWAY_PORT}/tcp\") 0).HostPort}}" "$tenant" 2>/dev/null || true)"
  [[ -n "$binding" && "$binding" != "<no value>" ]] || return 1
  printf '%s' "$binding"
}

resolve_tenant_host_port() {
  local tenant="$1"
  local env_file
  env_file="$(tenant_env_file "$tenant")"

  if [[ -f "$env_file" ]]; then
    local from_env
    from_env="$(read_env_value "$env_file" "TENANT_HOST_PORT" || true)"
    if [[ -n "$from_env" ]]; then
      printf '%s' "$from_env"
      return 0
    fi
  fi

  docker_published_host_port "$tenant"
}

secret_from_file() {
  local path="$1"
  [[ -f "$path" ]] || die "secret file not found: $path"
  python3 - "$path" <<'PY'
from pathlib import Path
import sys

data = Path(sys.argv[1]).read_text(encoding="utf-8")
print(data.rstrip("\r\n"), end="")
PY
}

secret_from_stdin() {
  python3 - <<'PY'
import sys
print(sys.stdin.read().rstrip("\r\n"), end="")
PY
}

write_text_lf() {
  local path="$1"
  mkdir -p "$(dirname "$path")"
  python3 -c 'from pathlib import Path; import sys; dest = Path(sys.argv[1]); data = sys.stdin.read().replace("\r\n", "\n").replace("\r", "\n"); dest.write_text(data, encoding="utf-8", newline="\n")' "$path"
}

upsert_env_value() {
  local env_file="$1"
  local key="$2"
  local value="$3"
  python3 - "$env_file" "$key" "$value" <<'PY'
from pathlib import Path
import sys

env_file = Path(sys.argv[1])
key = sys.argv[2]
value = sys.argv[3]

lines = env_file.read_text(encoding="utf-8").splitlines() if env_file.exists() else []
updated = False
result = []
for line in lines:
    if line.startswith(f"{key}="):
        result.append(f"{key}={value}")
        updated = True
    else:
        result.append(line)
if not updated:
    result.append(f"{key}={value}")
env_file.write_text("\n".join(result) + "\n", encoding="utf-8", newline="\n")
PY
}

port_is_reserved() {
  local port="$1"
  if ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq "(^|:)$port$"; then
    return 0
  fi
  if [[ -d "$TENANT_ROOT_BASE" ]] && grep -Rhs "^TENANT_HOST_PORT=$port\$" "$TENANT_ROOT_BASE"/*/.env >/dev/null 2>&1; then
    return 0
  fi
  return 1
}

allocate_port() {
  local requested="${1:-}"
  if [[ -n "$requested" ]]; then
    [[ "$requested" =~ ^[0-9]+$ ]] || die "requested port must be numeric"
    port_is_reserved "$requested" && die "requested port is already in use: $requested"
    printf '%s' "$requested"
    return 0
  fi

  local port
  for ((port = TENANT_PORT_START; port <= TENANT_PORT_END; port++)); do
    if ! port_is_reserved "$port"; then
      printf '%s' "$port"
      return 0
    fi
  done

  die "no free tenant ports available in range $TENANT_PORT_START-$TENANT_PORT_END"
}

build_shared_image() {
  require_command docker
  [[ -f "$TENANT_IMAGE_DOCKERFILE" ]] || die "tenant Dockerfile not found: $TENANT_IMAGE_DOCKERFILE"
  docker build -t "$OPENCLAW_TENANT_IMAGE" -f "$TENANT_IMAGE_DOCKERFILE" "$REPO_ROOT" >/dev/null
}

ensure_shared_image() {
  if ! docker image inspect "$OPENCLAW_TENANT_IMAGE" >/dev/null 2>&1; then
    build_shared_image
  fi
}

create_or_verify_network() {
  local tenant="$1"
  local network
  network="$(tenant_network "$tenant")"
  docker network inspect "$network" >/dev/null 2>&1 || docker network create "$network" >/dev/null
}

run_tenant_container() {
  local tenant="$1"
  local host_port="$2"
  local env_file
  local home_dir

  env_file="$(tenant_env_file "$tenant")"
  home_dir="$(tenant_home "$tenant")"

  docker run -d \
    --name "$tenant" \
    --network "$(tenant_network "$tenant")" \
    -p "127.0.0.1:${host_port}:${CONTAINER_GATEWAY_PORT}" \
    --env-file "$env_file" \
    -v "${home_dir}:/srv/tenant" \
    "$OPENCLAW_TENANT_IMAGE" >/dev/null
}

wait_for_tenant() {
  local tenant="$1"
  local host_port="$2"
  local env_file
  local token
  local attempt

  env_file="$(tenant_env_file "$tenant")"
  token="$(read_env_value "$env_file" "OPENCLAW_GATEWAY_TOKEN")"

  for attempt in $(seq 1 90); do
    if curl -fsS -X POST "http://${TENANT_GATEWAY_HOST}:${host_port}/tools/invoke" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer ${token}" \
      -d '{"tool":"shopify.ping","args":{},"sessionKey":"tenant-wait"}' >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done

  docker logs "$tenant" 2>&1 | tail -n 100 >&2 || true
  die "tenant did not become healthy in time: $tenant"
}

tenant_summary() {
  local tenant="$1"
  local env_file
  env_file="$(tenant_env_file "$tenant")"
  printf 'tenant=%s\n' "$tenant"
  printf 'tenant_root=%s\n' "$(tenant_root "$tenant")"
  printf 'container=%s\n' "$tenant"
  printf 'network=%s\n' "$(tenant_network "$tenant")"
  printf 'host_port=%s\n' "$(resolve_tenant_host_port "$tenant")"
}

invoke_tenant_tool() {
  local tenant="$1"
  local tool_name="$2"
  local args_json="${3-}"
  local session_key="${4:-ops-host}"
  local host_port
  local token

  if [[ -z "$args_json" ]]; then
    args_json='{}'
  fi

  host_port="$(resolve_tenant_host_port "$tenant")" || die "unable to resolve host port for tenant: $tenant"
  token="$(read_env_value "$(tenant_env_file "$tenant")" "OPENCLAW_GATEWAY_TOKEN")" || die "missing OPENCLAW_GATEWAY_TOKEN for tenant: $tenant"

  curl -fsS -X POST "http://${TENANT_GATEWAY_HOST}:${host_port}/tools/invoke" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${token}" \
    -d "{\"tool\":\"${tool_name}\",\"args\":${args_json},\"sessionKey\":\"${session_key}\"}"
}

tool_payload_text() {
  local payload_json="$1"
  python3 - "$payload_json" <<'PY'
import json
import sys

payload = json.loads(sys.argv[1])
result = payload.get("result", payload)
content = result.get("content") if isinstance(result, dict) else None
text = ""
if isinstance(content, list):
    for item in content:
        if isinstance(item, dict) and item.get("type") == "text" and isinstance(item.get("text"), str):
            text = item["text"]
            break
print(text, end="")
PY
}
