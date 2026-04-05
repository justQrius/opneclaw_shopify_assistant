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

hermes_path="/home/hermes/.local/bin:/home/hermes/.hermes/node/bin:/usr/local/bin:/usr/bin:/bin"
agent_browser_bin="/home/hermes/.hermes/node/bin/agent-browser"

if ! su - hermes -c "HOME=/home/hermes PATH=$hermes_path command -v npm >/dev/null" >/dev/null 2>&1; then
  echo "npm is required for hermes user to install agent-browser" >&2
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

if [[ ! -x "$agent_browser_bin" ]]; then
  su - hermes -c "HOME=/home/hermes PATH=$hermes_path npm install -g agent-browser >/dev/null"
fi

if [[ ! -x "$agent_browser_bin" ]]; then
  echo "agent-browser binary was not installed at $agent_browser_bin" >&2
  exit 1
fi

if ! su - hermes -c "HOME=/home/hermes PATH=$hermes_path $agent_browser_bin --version >/dev/null" >/dev/null 2>&1; then
  echo "agent-browser is installed but not runnable for hermes user" >&2
  exit 1
fi

if ! su - hermes -c "HOME=/home/hermes PATH=$hermes_path $agent_browser_bin install >/dev/null" >/dev/null 2>&1; then
  echo "agent-browser browser install failed for hermes user" >&2
  exit 1
fi

systemctl restart hermes-gateway
systemctl status hermes-gateway --no-pager --lines=30

su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable shopify >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable --platform telegram clarify memory research session_search shopify tts web >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools disable --platform telegram browser code_execution cronjob delegation file homeassistant image_gen moa skills terminal todo vision >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable --platform telegram shopify >/dev/null"
su - hermes -c "HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes /home/hermes/.local/bin/hermes tools enable --platform telegram research >/dev/null"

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
echo "$tools_output" | grep -E "Plugin toolsets|Built-in toolsets|shopify|research|web" || true
if ! grep -q "shopify" <<<"$tools_output"; then
  echo "shopify toolset did not appear in Hermes tools list" >&2
  exit 1
fi
if ! grep -q "research" <<<"$tools_output"; then
  echo "research toolset did not appear in Hermes tools list" >&2
  exit 1
fi
