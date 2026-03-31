#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "bootstrap-system.sh must run as root" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl git jq unzip ripgrep ffmpeg build-essential python3-dev libffi-dev

install -d -m 0755 /etc/apt/keyrings
if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi

. /etc/os-release
cat >/etc/apt/sources.list.d/docker.list <<EOF
deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable
EOF

apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

if ! id -u hermes >/dev/null 2>&1; then
  useradd -m -s /bin/bash hermes
fi

usermod -aG docker hermes
install -d -o hermes -g hermes -m 0755 /srv/openclaw_assistant_business
install -d -o hermes -g hermes -m 0755 /srv/hermes-proof

if command -v loginctl >/dev/null 2>&1; then
  loginctl enable-linger hermes || true
fi

echo "bootstrap complete"
echo "docker: $(docker --version)"
echo "docker_compose: $(docker compose version | head -n 1)"
echo "hermes_user: $(id hermes)"
