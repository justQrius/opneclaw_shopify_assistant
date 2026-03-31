#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-hermes.sh must run as root" >&2
  exit 1
fi

if ! id -u hermes >/dev/null 2>&1; then
  echo "missing hermes user; run bootstrap-system.sh first" >&2
  exit 1
fi

if su - hermes -c "test -x ~/.local/bin/hermes"; then
  echo "Hermes already installed for hermes user"
  su - hermes -c "~/.local/bin/hermes --version"
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y build-essential python3-dev libffi-dev

su - hermes -c "curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash -s -- --skip-setup"

echo "hermes install complete"
su - hermes -c "~/.local/bin/hermes --version"
