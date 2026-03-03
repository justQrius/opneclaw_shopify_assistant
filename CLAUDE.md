# CLAUDE.md — OpenClaw Shopify Assistant

Developer context for AI-assisted sessions. Read this before making any changes.
This file and `AGENTS.md` should stay semantically aligned; only filename-specific
references should differ.

## Project Layout

```
extensions/shopify-assistant/     # The plugin (self-contained, ships to clients)
├── index.ts                      # Plugin entry point — registers all tools
├── openclaw.plugin.json          # JSON schema OpenClaw validates config against
├── SKILL.md                      # Self-hosted/operator setup guide
└── src/
    ├── alerts.ts                # Low stock & sales drop alerts
    ├── audit.ts                 # Audit events/helpers
    ├── brief.ts                 # Daily briefing generator
    ├── client.ts                # GraphQL client with retry/throttling
    ├── cron.ts                  # Cron job installer (shopify.installCron)
    ├── query.ts                 # NL query router — 10 intents
    ├── secrets.ts               # SecretRef resolution
    ├── snapshots.ts             # Snapshot read/write helpers
    ├── status.ts                # Status tool
    ├── storage.ts               # State layout/locking/retention helpers
    ├── sync.ts                  # Data sync (shopify.syncNow tool)
    ├── sync-debounced.ts        # Debounced sync runner
    ├── webhook.ts               # Shopify webhook receiver/validation
    ├── webhook-replay.ts        # Webhook replay/idempotency helpers
    └── utils.ts                 # Shared helpers

tests/cron.e2e.test.ts            # Monorepo-only E2E test (runs inside OpenClaw source tree)
research/                         # Product research docs (dev only, not shipped)
```

## Development Workflow

The plugin is installed as a path-based plugin pointing directly at source.
No build step. TypeScript is loaded at runtime via `tsx`.

To pick up code changes on Linux hosts:
```bash
rm -rf /tmp/tsx-1000                          # Clear tsx compile cache (REQUIRED)
systemctl --user restart openclaw-gateway     # Restart gateway
```

If `systemctl` is unavailable in your environment, restart the OpenClaw gateway
using your host's process manager. Cache clear remains required.

Skipping the cache clear means the gateway can run stale compiled JS even after restart.

To test a tool directly via the gateway HTTP API:
```bash
TOKEN=$(grep OPENCLAW_GATEWAY_TOKEN ~/.openclaw/.env | cut -d= -f2)
curl -s -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.query", "args": {"question": "show alerts"}, "sessionKey": "main"}'
```

To check gateway logs (including plugin stderr):
```bash
journalctl --user -u openclaw-gateway -n 50
```

## Critical: Plugin Tool Execute Signature

The OpenClaw gateway calls every registered tool execute function as
`execute(toolCallId, rawArgs)` (not `execute(rawArgs)`).

This applies to all tools, including object-literal registrations via
`api.registerTool({ ..., execute(...) {} })`.

Correct pattern:
```typescript
api.registerTool({
  name: "shopify.foo",
  async execute(_toolCallId: string, args: unknown) {
    return fooTool.execute(args as FooArgs, { pluginConfig: api.pluginConfig });
  },
});
```

Wrong (silently receives `toolCallId` as `args`):
```typescript
async execute(args: unknown) { ... }
```

For inline tools that need `pluginConfig`, get it from the `api` closure:
```typescript
async execute(_toolCallId: string, _args: unknown) {
  const rawConfig = api.pluginConfig;
}
```

Exception: `installCronTool` is registered directly as
`api.registerTool(installCronTool)` and already has `execute(_toolCallId, args)`.

## openclaw.plugin.json Must Stay in Sync

`openclaw.plugin.json` is the schema validated at startup. If config structure
changes in `index.ts` / `ShopifyConfig` / `validateConfig`, update schema + UI hints.
Mismatch causes startup failure.

Current required keys:
`["storeDomain", "adminApiToken", "delivery", "timezone"]`

`webhooks` is optional in config schema, but if enabled, `webhooks.secret` must
be provided and validated.

## Config Format (~/.openclaw/openclaw.json)

```json
"shopify-assistant": {
  "enabled": true,
  "config": {
    "storeDomain": "your-store.myshopify.com",
    "adminApiToken": { "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" },
    "delivery": { "channel": "telegram", "to": "CHAT_ID" },
    "timezone": "America/New_York"
  }
}
```

`delivery.channel` is optional when only one channel is configured.
Legacy `telegram.to` format no longer works; use `delivery`.

## Agent Tool Access

Plugin tools are blocked from the agent by default even when the plugin loads.
The agent silently ignores tools not in `tools.allow`.

Ensure `~/.openclaw/openclaw.json` includes:
```json
"tools": { "allow": ["group:plugins"] }
```

Without this, the agent will not call `shopify.query`, `shopify.syncNow`, etc.

## Shopify API Token Types

- `shpat_...` = Admin API Access Token (required for API calls)
- `shpss_...` = Client Secret (not an access token)

The Shopify developer portal (`dev.shopify.com`) primarily exposes client id/secret.
Getting `shpat_` requires OAuth exchange. See `extensions/shopify-assistant/SKILL.md`
Step 1 for the full process.

## Gateway WebSocket Protocol (cron.ts)

`cron.ts` calls the gateway directly via WebSocket for cron registration.
Do not use relative dynamic imports like `../../../dist/...`; those only work
inside the OpenClaw monorepo.

Use `callGatewayDirect()` in `cron.ts`:
- Uses Node.js 22+ built-in `globalThis.WebSocket`
- Reads `OPENCLAW_GATEWAY_TOKEN` / `OPENCLAW_GATEWAY_PORT` from `process.env`

## E2E Test Location

`tests/cron.e2e.test.ts` is monorepo-only. It imports from OpenClaw internals
(`../../../src/...`) and only runs from inside the OpenClaw repo.
Do not move it into the plugin directory.

## Reconstructing Development History

To recover bug history and operational context:

```bash
# Bugs/features with root-cause details in commit bodies
git log --format="%H %s%n%b" | head -200

# Curated lessons
cat CLAUDE.md

# Recent gateway errors and plugin stderr
journalctl --user -u openclaw-gateway -n 200
```

Git commit bodies are the ground truth. This file distills lessons that remain
relevant for future sessions.
