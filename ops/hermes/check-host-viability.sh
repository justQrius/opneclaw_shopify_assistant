#!/usr/bin/env bash
set -euo pipefail

# Conservative thresholds for WP-032 M0.
# The goal is not to certify the host for long-term production scale; it is to
# fail fast if the current hardened host is too tight for an owner-facing Hermes
# runtime plus a lightweight Temporal-compatible proof mode.

MIN_CPU_CORES="${MIN_CPU_CORES:-2}"
MIN_MEM_AVAILABLE_MIB="${MIN_MEM_AVAILABLE_MIB:-1536}"
MIN_DISK_AVAILABLE_GIB="${MIN_DISK_AVAILABLE_GIB:-10}"
RUNTIME_USER="${RUNTIME_USER:-}"

failures=()
warnings=()

require_cmd() {
  local name="$1"
  if ! resolve_cmd "$name" >/dev/null 2>&1; then
    failures+=("missing required command: $name")
  fi
}

resolve_cmd() {
  local name="$1"
  if command -v "$name" >/dev/null 2>&1; then
    command -v "$name"
    return 0
  fi

  if [[ -n "$RUNTIME_USER" ]] && id -u "$RUNTIME_USER" >/dev/null 2>&1; then
    if [[ "$name" == "node" ]]; then
      su - "$RUNTIME_USER" -c 'if [ -x "$HOME/.local/bin/node" ]; then printf "%s\n" "$HOME/.local/bin/node"; elif [ -x "$HOME/.hermes/node/bin/node" ]; then printf "%s\n" "$HOME/.hermes/node/bin/node"; else exit 1; fi'
      return $?
    fi
  fi

  return 1
}

cmd_version_or_missing() {
  local name="$1"
  shift
  local resolved
  if resolved="$(resolve_cmd "$name")"; then
    if [[ "$name" == "node" ]]; then
      "$resolved" --version 2>&1
    else
      "$@" 2>&1
    fi
  else
    echo "missing"
  fi
}

for cmd in python3 node git docker; do
  require_cmd "$cmd"
done

cpu_cores="$(nproc)"
mem_available_mib="$(free -m | awk '/Mem:/ {print $7}')"
mem_total_mib="$(free -m | awk '/Mem:/ {print $2}')"
swap_total_mib="$(free -m | awk '/Swap:/ {print $2}')"
disk_available_gib="$(df -BG / | awk 'NR==2 {gsub(/G/, "", $4); print $4}')"

if (( cpu_cores < MIN_CPU_CORES )); then
  failures+=("cpu cores $cpu_cores < required minimum $MIN_CPU_CORES")
fi

if (( mem_available_mib < MIN_MEM_AVAILABLE_MIB )); then
  failures+=("available memory ${mem_available_mib}MiB < required minimum ${MIN_MEM_AVAILABLE_MIB}MiB")
fi

if (( disk_available_gib < MIN_DISK_AVAILABLE_GIB )); then
  failures+=("disk available ${disk_available_gib}GiB < required minimum ${MIN_DISK_AVAILABLE_GIB}GiB")
fi

if (( swap_total_mib == 0 )); then
  warnings+=("swap is disabled; memory pressure will fail hard instead of spilling")
fi

if command -v docker >/dev/null 2>&1; then
  container_count="$(docker ps -q | wc -l | tr -d ' ')"
  if (( container_count >= 4 )); then
    warnings+=("host already runs $container_count containers; Hermes/Temporal proof will compete with live workloads")
  fi
fi

echo "== WP-032 Host Viability =="
echo "hostname: $(hostname)"
echo "cpu_cores: $cpu_cores"
echo "mem_total_mib: $mem_total_mib"
echo "mem_available_mib: $mem_available_mib"
echo "swap_total_mib: $swap_total_mib"
echo "disk_available_gib: $disk_available_gib"
echo "python3: $(cmd_version_or_missing python3 python3 --version)"
echo "node: $(cmd_version_or_missing node node --version)"
echo "git: $(cmd_version_or_missing git git --version)"
echo "docker: $(cmd_version_or_missing docker docker --version)"
if docker compose version >/dev/null 2>&1; then
  echo "docker_compose: $(docker compose version 2>&1 | head -n 1)"
fi

echo
echo "== Live Containers =="
if command -v docker >/dev/null 2>&1; then
  docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
else
  echo "docker missing"
fi

echo
echo "== Live Container Stats =="
if command -v docker >/dev/null 2>&1; then
  docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}'
else
  echo "docker missing"
fi

echo
if ((${#warnings[@]} > 0)); then
  echo "Warnings:"
  for item in "${warnings[@]}"; do
    echo "  - $item"
  done
else
  echo "Warnings:"
  echo "  - none"
fi

if ((${#failures[@]} > 0)); then
  echo "Failures:"
  for item in "${failures[@]}"; do
    echo "  - $item"
  done
  exit 1
fi

echo "Failures:"
echo "  - none"
echo
echo "Result: PASS"
