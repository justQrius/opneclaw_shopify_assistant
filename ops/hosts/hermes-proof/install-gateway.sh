#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-gateway.sh must run as root" >&2
  exit 1
fi

if ! id -u hermes >/dev/null 2>&1; then
  echo "missing hermes user; run bootstrap-system.sh first" >&2
  exit 1
fi

export HOME=/home/hermes
export HERMES_HOME=/home/hermes/.hermes
/home/hermes/.local/bin/hermes gateway install --system --run-as-user hermes --force
find /home/hermes/.hermes \( -not -user hermes -o -not -group hermes \) -exec chown hermes:hermes {} +
systemctl enable hermes-gateway
systemctl restart hermes-gateway
systemctl status hermes-gateway --no-pager --lines=20
