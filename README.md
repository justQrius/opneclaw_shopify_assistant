# OpenClaw Shopify Assistant

AI-powered business intelligence for Shopify store owners via OpenClaw.

## What It Does

- **Daily briefings** with sales metrics (revenue, orders, AOV, top products) — delivered to any configured channel (Telegram, Discord, WhatsApp, etc.)
- **Natural language queries** - Ask "How did yesterday compare to last week?"
- **Proactive alerts** - Low stock warnings and sales drop notifications
- **Automated data syncing** from Shopify Admin API

## Quick Start

1. Get a Shopify Admin API access token — see [SKILL.md](extensions/shopify-assistant/SKILL.md) Step 1 for the full process (Shopify now uses dev.shopify.com which requires a one-time OAuth exchange)
2. Install this extension in your OpenClaw `extensions/` directory
3. Add the token to `~/.openclaw/.env`:

```bash
SHOPIFY_ADMIN_TOKEN=shpat_your_token_here
```

4. Configure in `~/.openclaw/openclaw.json` under `plugins.entries`:

```json
{
  "shopify-assistant": {
    "enabled": true,
    "config": {
      "storeDomain": "your-store.myshopify.com",
      "adminApiToken": { "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" },
      "delivery": { "channel": "telegram", "to": "YOUR_CHAT_ID" },
      "timezone": "America/New_York"
    }
  }
}
```

5. Test connection: `openclaw tool shopify.testConnection`
6. Sync data: `openclaw tool shopify.syncNow`
7. Ask questions: `openclaw tool shopify.query --question "What were my sales yesterday?"`

## Documentation

- [SKILL.md](extensions/shopify-assistant/SKILL.md) — Developer/self-hosted setup guide
- [research/INDEX.md](research/INDEX.md) — All research, vision, and architecture documents (start here for the full picture)
- [research/07-technical-architecture.md](research/07-technical-architecture.md) — End-to-end architecture including control plane, durable workflows, and platform data/observability layers
- [research/08-production-deployment.md](research/08-production-deployment.md) — Production SaaS deployment: client onboarding flow, OAuth automation, cloud architecture
- [research/11-integration-strategy.md](research/11-integration-strategy.md) — Integration and model-provider strategy for multi-vertical expansion
- [research/12-execution-gates-beta-learning-ai-agents.md](research/12-execution-gates-beta-learning-ai-agents.md) — Go/no-go gates, beta experimentation rules, and AI-agent delivery cadence

## Project Structure

```
extensions/shopify-assistant/     # The plugin (self-contained, ships to clients)
├── index.ts                      # Plugin entry point
├── src/
│   ├── client.ts                 # GraphQL client with retry/throttling
│   ├── sync.ts                   # Data synchronization
│   ├── query.ts                  # NL query router (10 intents)
│   ├── brief.ts                  # Daily briefing generator
│   ├── alerts.ts                 # Low stock & sales drop alerts
│   └── cron.ts                   # Cron job installer (gateway WebSocket)
└── SKILL.md                      # Full self-contained setup documentation

research/                         # Product research & architecture docs (dev only)
├── INDEX.md                      # Start here — reading guide and doc map
├── 01–04-*.md                    # Market research, concept, vertical analysis
├── 05-full-product-vision.md     # Full product vision & capability map
├── 06-deployment-strategy.md     # Fork vs. plugin architecture decision
├── 07-technical-architecture.md  # Technical stack for rebranded product
└── 08-production-deployment.md   # Production SaaS deployment guide

tests/                            # Monorepo-only integration tests (dev only)
└── cron.e2e.test.ts              # E2E test for installCron (runs inside OpenClaw)
```

## Prerequisites

- OpenClaw Gateway (v2026.2.27+)
- Node.js 22+
- Shopify store with Admin API access
- At least one messaging channel configured in OpenClaw (Telegram, Discord, WhatsApp, etc.)

## License

MIT - See OpenClaw license for details.
