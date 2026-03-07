# OpenClaw Bridge Deployment

This runbook is the operator baseline for the current OpenClaw-based Shopify
assistant bridge deployment shape. It is intentionally narrow: deploy the
current gateway + plugin stack, verify it, and keep rollback simple.

## Scope

This document covers deployment of the current bridge stack:

- OpenClaw gateway/runtime
- the path-loaded `shopify-assistant` plugin
- `~/.openclaw/.env` and `~/.openclaw/openclaw.json` setup
- operator smoke-check execution
- webhook ingress baseline for the deployed unit

This is not the long-term platform deployment architecture. It is the current
production-like baseline used before the broader runtime transition described in
`research/18-production-architecture-and-migration-path.md`.

## 1. Prepare a fresh host

Minimum requirements:

- Linux host or VM
- Node.js 22+
- OpenClaw gateway installed and runnable
- `curl` available
- Git access to this repo

## 2. Place the repo on the host

```bash
git clone <this repo> /opt/openclaw-assistant-business
cd /opt/openclaw-assistant-business
npm install
```

## 3. Configure OpenClaw secrets and plugin settings

Ensure `~/.openclaw/.env` contains at least:

```bash
OPENCLAW_GATEWAY_TOKEN=your_gateway_token
SHOPIFY_ADMIN_TOKEN=shpat_your_admin_api_token
SHOPIFY_WEBHOOK_SECRET=shpss_your_shopify_client_secret   # only if webhooks are enabled
```

Ensure `~/.openclaw/openclaw.json` contains:

- the plugin path pointing at `extensions/shopify-assistant`
- valid `shopify-assistant` config
- `tools.allow` including `"group:plugins"`

Plugin-specific configuration and manual setup details remain in
`extensions/shopify-assistant/SKILL.md`.

## 4. Deploy or update the current plugin code

After pulling the desired revision:

```bash
cd /opt/openclaw-assistant-business
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

If `systemctl` is unavailable, restart the gateway with your process manager.
The cache clear remains required.

## 5. Run the operator smoke check

From the repo root:

```bash
bash scripts/smoke-check.sh
```

Optional:

```bash
SMOKE_REQUIRE_CRON=1 bash scripts/smoke-check.sh
```

Expected result:

- `shopify.ping` passes
- `shopify.status` reports `connectionOk=true`
- `shopify.testConnection` passes

If a required secret is missing or invalid, startup preflight should fail and
the gateway should not enter a misleadingly healthy state for this plugin.

## 6. Webhook ingress baseline

If webhooks are enabled:

- `webhookPublicUrl` must be public HTTPS
- ingress should be restricted to `/webhooks/shopify`
- `webhooks.secret` must resolve to the Shopify app client secret (`shpss_...`)
- HMAC verification and replay protection remain enabled by default
