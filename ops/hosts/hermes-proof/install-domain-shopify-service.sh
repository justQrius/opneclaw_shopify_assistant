#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-domain-shopify-service.sh must run as root" >&2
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

systemctl stop shopify-domain >/dev/null 2>&1 || true
su - hermes -c "cd /srv/openclaw_assistant_business && npm ci"
repair_exec_bits
rm -rf /tmp/tsx-*

cat >/etc/systemd/system/shopify-domain.service <<'EOF'
[Unit]
Description=Shopify Domain Service
After=network.target

[Service]
Type=simple
User=hermes
Group=hermes
WorkingDirectory=/srv/openclaw_assistant_business
EnvironmentFile=/home/hermes/.hermes/shopify-assistant.env
Environment=SHOPIFY_ASSISTANT_CONFIG_PATH=/home/hermes/.hermes/shopify-assistant.config.json
Environment=SHOPIFY_DOMAIN_SERVICE_HOST=127.0.0.1
Environment=SHOPIFY_DOMAIN_SERVICE_PORT=8787
ExecStart=/home/hermes/.local/bin/node /srv/openclaw_assistant_business/node_modules/tsx/dist/cli.mjs /srv/openclaw_assistant_business/services/domain-shopify/http-server.ts
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now shopify-domain
systemctl status shopify-domain --no-pager --lines=20

wait_for_url http://127.0.0.1:8787/healthz 20
su - hermes -c "cd /srv/openclaw_assistant_business && SHOPIFY_DOMAIN_SERVICE_URL=http://127.0.0.1:8787 ./node_modules/.bin/tsx services/domain-shopify/probe-status.ts"

if systemctl list-unit-files --type=service | grep -q '^policy-broker.service'; then
  systemctl restart policy-broker >/dev/null 2>&1 || true
fi
