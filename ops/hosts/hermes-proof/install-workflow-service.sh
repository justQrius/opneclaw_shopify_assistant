#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-workflow-service.sh must run as root" >&2
  exit 1
fi

if ! id -u hermes >/dev/null 2>&1; then
  echo "missing hermes user; run bootstrap-system.sh first" >&2
  exit 1
fi

if [[ ! -d /srv/openclaw_assistant_business ]]; then
  echo "missing repo checkout at /srv/openclaw_assistant_business" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/.env ]]; then
  echo "missing /home/hermes/.hermes/.env; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/shopify-assistant.config.json ]]; then
  echo "missing /home/hermes/.hermes/shopify-assistant.config.json; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/shopify-assistant.env ]]; then
  echo "missing /home/hermes/.hermes/shopify-assistant.env; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

repair_exec_bits() {
  chmod 755 /srv/openclaw_assistant_business/node_modules/@esbuild/linux-x64/bin/esbuild 2>/dev/null || true
  chmod 755 /srv/openclaw_assistant_business/node_modules/esbuild/bin/esbuild 2>/dev/null || true
}

wait_for_url() {
  local url="$1"
  local attempts="$2"
  for attempt in $(seq 1 "$attempts"); do
    if curl -fsS "$url" >/dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "Timed out waiting for $url" >&2
  return 1
}

if [[ ! -x /usr/local/bin/temporal ]]; then
  temp_dir="$(mktemp -d)"
  trap 'rm -rf "$temp_dir"' EXIT
  curl -fsSL "https://temporal.download/cli/archive/latest?platform=linux&arch=amd64" -o "$temp_dir/temporal.tar.gz"
  tar -xzf "$temp_dir/temporal.tar.gz" -C "$temp_dir"
  install -m 0755 "$temp_dir/temporal" /usr/local/bin/temporal
fi

install -d -o hermes -g hermes -m 0700 /home/hermes/.temporal

systemctl stop workflow-service >/dev/null 2>&1 || true
systemctl stop temporal-dev >/dev/null 2>&1 || true
su - hermes -c "cd /srv/openclaw_assistant_business && npm ci"
repair_exec_bits
rm -rf /tmp/tsx-*

cat >/etc/systemd/system/temporal-dev.service <<'EOF'
[Unit]
Description=Temporal Development Server
After=network.target

[Service]
Type=simple
User=hermes
Group=hermes
WorkingDirectory=/home/hermes/.temporal
ExecStart=/usr/local/bin/temporal server start-dev --ip 127.0.0.1 --port 7233 --ui-ip 127.0.0.1 --ui-port 8233 --db-filename /home/hermes/.temporal/dev.db
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

cat >/etc/systemd/system/workflow-service.service <<'EOF'
[Unit]
Description=Owner Refresh And Brief Workflow Service
After=network.target temporal-dev.service
Requires=temporal-dev.service

[Service]
Type=simple
User=hermes
Group=hermes
WorkingDirectory=/srv/openclaw_assistant_business
EnvironmentFile=/home/hermes/.hermes/.env
EnvironmentFile=/home/hermes/.hermes/shopify-assistant.env
Environment=SHOPIFY_ASSISTANT_CONFIG_PATH=/home/hermes/.hermes/shopify-assistant.config.json
Environment=WORKFLOW_SERVICE_HOST=127.0.0.1
Environment=WORKFLOW_SERVICE_PORT=8789
Environment=TEMPORAL_ADDRESS=127.0.0.1:7233
Environment=TEMPORAL_NAMESPACE=default
Environment=TEMPORAL_TASK_QUEUE=owner-refresh-and-brief
ExecStart=/home/hermes/.local/bin/node /srv/openclaw_assistant_business/node_modules/tsx/dist/cli.mjs /srv/openclaw_assistant_business/services/workflows/http-server.ts
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now temporal-dev workflow-service
systemctl status temporal-dev --no-pager --lines=20
systemctl status workflow-service --no-pager --lines=20

wait_for_url http://127.0.0.1:8789/healthz 30
if systemctl list-unit-files | grep -q '^policy-broker\.service'; then
  systemctl restart policy-broker
  wait_for_url http://127.0.0.1:8788/healthz 30
fi
su - hermes -c "cd /srv/openclaw_assistant_business && HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes python3 runtime/hermes/shopify_sync_client.py --wait"
