#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-hermes-shopify-plugin.sh must run as root" >&2
  exit 1
fi

if ! id -u hermes >/dev/null 2>&1; then
  echo "missing hermes user; run bootstrap-system.sh first" >&2
  exit 1
fi

repo_root="/srv/openclaw_assistant_business"
plugin_src="${PLUGIN_SOURCE_DIR:-$repo_root/runtime/hermes/plugins/shopify_broker}"
plugin_dst="/home/hermes/.hermes/plugins/shopify_broker"
plugin_backup_root="/home/hermes/.hermes/plugin-backups"
plugin_backup_dst="$plugin_backup_root/shopify_broker.wp033.bak"

if [[ ! -d "$repo_root" ]]; then
  echo "missing repo checkout at $repo_root" >&2
  exit 1
fi

if [[ ! -d "$plugin_src" ]]; then
  echo "missing plugin source at $plugin_src" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/.env ]]; then
  echo "missing /home/hermes/.hermes/.env; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

install -d -o hermes -g hermes -m 0700 /home/hermes/.hermes/plugins
install -d -o hermes -g hermes -m 0700 "$plugin_backup_root"
if [[ -d "/home/hermes/.hermes/plugins/shopify_broker.wp033.bak" ]]; then
  rm -rf "$plugin_backup_dst"
  mv "/home/hermes/.hermes/plugins/shopify_broker.wp033.bak" "$plugin_backup_dst"
  chown -R hermes:hermes "$plugin_backup_dst"
fi
if [[ -d "$plugin_dst" ]]; then
  rm -rf "$plugin_backup_dst"
  cp -a "$plugin_dst" "$plugin_backup_dst"
  chown -R hermes:hermes "$plugin_backup_dst"
  rm -rf "$plugin_dst"
fi

mkdir -p "$plugin_dst"
cp -a "$plugin_src"/. "$plugin_dst"/
chown -R hermes:hermes "$plugin_dst"

systemctl restart hermes-gateway
systemctl status hermes-gateway --no-pager --lines=30

su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable shopify >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable --platform telegram clarify shopify tts >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools disable --platform telegram browser code_execution cronjob delegation file homeassistant image_gen memory moa session_search skills terminal todo vision web >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable --platform telegram shopify >/dev/null"

for attempt in $(seq 1 30); do
  if journalctl -u hermes-gateway -n 200 --no-pager | grep -q "shopify-broker"; then
    break
  fi
  sleep 1
done

plugins_output="$(su - hermes -c 'HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes plugins list')"
echo "$plugins_output"
if ! grep -q "shopify-broker" <<<"$plugins_output"; then
  echo "shopify-broker plugin did not appear in Hermes plugin list" >&2
  exit 1
fi

tools_output="$(su - hermes -c 'HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools list')"
echo "$tools_output" | grep -E "Plugin toolsets|shopify" || true
if ! grep -q "shopify" <<<"$tools_output"; then
  echo "shopify toolset did not appear in Hermes tools list" >&2
  exit 1
fi
