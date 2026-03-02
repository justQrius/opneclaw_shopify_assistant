# CLAUDE.md — OpenClaw Shopify Assistant

Developer context for AI-assisted sessions. Read this before making any changes.

## Project Layout

```
extensions/shopify-assistant/     # The plugin (self-contained, ships to clients)
├── index.ts                      # Plugin entry point — registers all tools
├── openclaw.plugin.json          # JSON schema OpenClaw validates config against
└── src/
    ├── client.ts                 # GraphQL client with retry/throttling
    ├── sync.ts                   # Data sync (shopify.syncNow tool)
    ├── query.ts                  # NL query router — 10 intents
    ├── brief.ts                  # Daily briefing generator
    ├── alerts.ts                 # Low stock & sales drop alerts
    ├── cron.ts                   # Cron job installer (shopify.installCron)
    ├── status.ts                 # Status tool
    └── utils.ts                  # Shared helpers

tests/cron.e2e.test.ts            # Monorepo-only E2E test (runs inside OpenClaw source tree)
research/                         # Product research docs (dev only, not shipped)
```

## Development Workflow

The plugin is installed as a **path-based** plugin pointing directly at the source
directory. No build step. TypeScript is loaded at runtime via tsx.

To pick up code changes:
```bash
rm -rf /tmp/tsx-1000                          # Clear tsx compile cache (REQUIRED)
systemctl --user restart openclaw-gateway     # Restart gateway
```

Skipping the cache clear means the gateway runs stale compiled JS — code changes
won't take effect even though the restart succeeds.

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

**The OpenClaw gateway calls every registered tool's execute function as
`execute(toolCallId, rawArgs)` — NOT `execute(rawArgs)`.**

This applies to ALL tools, including those registered as object literals via
`api.registerTool({ ..., execute(...) {} })`.

**Correct pattern:**
```typescript
api.registerTool({
  name: "shopify.foo",
  // ...
  async execute(_toolCallId: string, args: unknown) {
    return fooTool.execute(args as FooArgs, { pluginConfig: api.pluginConfig });
  },
});
```

**Wrong (silently receives toolCallId string as args):**
```typescript
async execute(args: unknown) { ... }  // ← args is actually toolCallId
```

For inline tools that need `pluginConfig`, get it from the `api` closure:
```typescript
async execute(_toolCallId: string, _args: unknown) {
  const rawConfig = api.pluginConfig;  // ← correct
  // NOT: context?.pluginConfig        // ← broken (context = rawArgs)
}
```

Exception: `installCronTool` is registered directly as
`api.registerTool(installCronTool)` and already has `execute(_toolCallId, args)`.

## openclaw.plugin.json Must Stay in Sync

This file is the JSON Schema OpenClaw validates plugin config against at startup.
If the config structure changes in `index.ts` / `ShopifyConfig`, update this file
too — mismatches cause a hard startup crash with a schema validation error.

Key: `required: ["storeDomain", "adminApiToken", "delivery", "timezone"]`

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

`delivery.channel` is optional when only one channel is configured. `telegram.to`
(old format) no longer works — it was replaced by `delivery`.

## Agent Tool Access

Plugin tools are blocked from the agent by default even when the plugin is loaded.
The agent **silently ignores** tools not in `tools.allow` and improvises instead.

Ensure `~/.openclaw/openclaw.json` includes:
```json
"tools": { "allow": ["group:plugins"] }
```

Without this, the agent won't call `shopify.query`, `shopify.syncNow`, etc.

## Shopify API Token Types

- `shpat_...` = Admin API Access Token — **what you need**
- `shpss_...` = Client Secret — **NOT an access token**, can't call the API

The new Shopify developer portal (`dev.shopify.com`) only shows Client ID + Client
Secret. Getting an `shpat_` requires a one-time manual OAuth exchange. See
`extensions/shopify-assistant/SKILL.md` Step 1 for the full curl-based process.

## Gateway WebSocket Protocol (for cron.ts)

The plugin calls the gateway directly via WebSocket for cron registration.
Do NOT use relative dynamic imports (e.g. `../../../dist/...`) — these only work
inside the OpenClaw monorepo. Use `callGatewayDirect()` in `cron.ts` which
implements the protocol directly using `globalThis.WebSocket` (Node.js 22+
built-in) and reads `OPENCLAW_GATEWAY_TOKEN` / `OPENCLAW_GATEWAY_PORT` from
`process.env`.

## E2E Test Location

`tests/cron.e2e.test.ts` is a **monorepo-only** test. It imports from OpenClaw's
internal source tree (`../../../src/...`) and can only run from inside the OpenClaw
repo. It does NOT run standalone from this repo. Do not move it back into the plugin
directory.

## Reconstructing Development History

If you need to recover the full history of bugs and decisions across all sessions:

```bash
# All bugs fixed and features added, with root cause explanations
git log --format="%H %s%n%b" | head -200

# Curated lessons (this file)
cat CLAUDE.md

# Claude's private cross-session memory (machine-specific paths, secrets format)
cat ~/.claude/projects/-media-justqrius-New-Volume1-Projects-opneclaw-shopify-assistant/memory/MEMORY.md

# Recent gateway errors and plugin stderr
journalctl --user -u openclaw-gateway -n 200
```

Git commit bodies are the ground truth — every bug fix commit contains the root
cause in the message body. This file (`CLAUDE.md`) distills the lessons that are
still relevant going forward.
