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
- access to this repo, either via `git clone` on-host or via operator-driven
  archive sync from a trusted workstation
- a dedicated non-root runtime user (the current learning host uses `openclaw`)

## 2. Place the repo on the host

If the host can authenticate to the repo directly:

```bash
git clone <this repo> /opt/openclaw-assistant-business
cd /opt/openclaw-assistant-business
npm install
```

If the host cannot authenticate to the private repo directly, copy the current
revision from the operator workstation instead:

```bash
mkdir -p /home/openclaw/openclaw_assistant_business
cd /home/openclaw
# Run from the operator workstation:
git archive --format=tar HEAD | ssh <host> "tar -xf - -C /home/openclaw/openclaw_assistant_business"
```

The current learning host uses the second pattern.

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
- `tools.allow` including `"group:plugins"` and any current
  runtime-native public research/browser lanes the active operator surface
  requires
- a deny list that still blocks shell/filesystem/runtime-authority paths by
  default

Plugin-specific configuration and manual setup details remain in
`extensions/shopify-assistant/SKILL.md`.

## 4. Deploy or update the current plugin code

After pulling the desired revision:

```bash
cd /home/openclaw/openclaw_assistant_business
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

If `systemctl` is unavailable, restart the gateway with your process manager.
The cache clear remains required.

If the OpenClaw install helper is unreliable on the host, a manual user unit is
acceptable. The current learning host uses:

- user: `openclaw`
- unit path: `/home/openclaw/.config/systemd/user/openclaw-gateway.service`
- gateway bind: `127.0.0.1:18789`

## 5. Run the operator smoke check

From the repo root:

```bash
bash scripts/smoke-check.sh
```

Optional:

```bash
SMOKE_REQUIRE_CRON=1 bash scripts/smoke-check.sh
```

If the repo was copied from a Windows workstation and the script arrived with
CRLF line endings, normalize before executing on Linux:

```bash
mkdir -p /home/openclaw/tmp
tr -d '\r' < scripts/smoke-check.sh > /home/openclaw/tmp/smoke-check.sh
chmod +x /home/openclaw/tmp/smoke-check.sh
OPENCLAW_ENV_FILE=/home/openclaw/.openclaw/.env OPENCLAW_GATEWAY_HOST=127.0.0.1 /home/openclaw/tmp/smoke-check.sh
```

Expected result:

- `shopify.ping` passes
- `shopify.status` reports `connectionOk=true`
- `shopify.testConnection` passes

If a required secret is missing or invalid, startup preflight should fail and
the plugin should not enter a misleadingly healthy state. In the current
OpenClaw bridge runtime, plugin register/service failures are logged clearly and
plugin tools stay unavailable, but the gateway process itself may continue
running. Treat this as a bridge-runtime limitation, not as healthy startup.

## 6. Webhook ingress baseline

If webhooks are enabled:

- `webhookPublicUrl` must be public HTTPS
- ingress should be restricted to `/webhooks/shopify`
- `webhooks.secret` must resolve to the Shopify app client secret (`shpss_...`)
- HMAC verification and replay protection remain enabled by default
- the current learning host uses Caddy to expose only
  `https://178.128.225.131.sslip.io/webhooks/shopify` and returns `404` for
  other public paths
- webhook-driven snapshot refresh is debounced rather than immediate; in the
  current bridge shape the debounce window is 2 minutes and the host poller also
  runs every 2 minutes, so operators should allow up to roughly 4 minutes for a
  webhook-triggered snapshot refresh to appear

## 7. Known first-host issues to check immediately

These were all encountered on the first DigitalOcean learning host and should be
checked early on future hosts:

- Private repo access may not exist on the host. Be ready to use
  operator-pushed archive sync instead of `git clone`.
- Windows-originated scripts can arrive with CRLF and fail as `^M` paths on
  Linux. Normalize before execution.
- Plugin startup/service contracts should be validated against the real gateway,
  not only local mocks.
- Explicit model provider blocks can have stricter schema requirements than
  runtime fallback behavior. Validate `openclaw.json` before restart.
- Verify there is only one live `openclaw-gateway` process after restarts or
  manual experiments.
- If Telegram polling is used, one bot token should have one active polling
  consumer.
- Shopify admin can still show failures for stale subscriptions pointing at old
  endpoints. Confirm the callback URL and subscription ID before debugging the
  current host.
