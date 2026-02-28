# OpenClaw Shopify Assistant

AI-powered business intelligence for Shopify store owners via OpenClaw.

## What It Does

- **Daily Telegram briefings** with sales metrics (revenue, orders, AOV, top products)
- **Natural language queries** - Ask "How did yesterday compare to last week?"
- **Proactive alerts** - Low stock warnings and sales drop notifications
- **Automated data syncing** from Shopify Admin API

## Quick Start

1. Create a [Shopify custom app](https://shopify.dev/docs/apps/build/cli-for-apps) with scopes: `read_orders`, `read_products`, `read_inventory`
2. Install this extension in your OpenClaw `extensions/` directory
3. Configure in `~/.openclaw/config.yaml`:

```yaml
plugins:
  shopify-assistant:
    enabled: true
    storeDomain: "your-store.myshopify.com"
    adminApiToken:
      source: "env"
      provider: "default"
      id: "SHOPIFY_TOKEN"
    telegram:
      to: "YOUR_CHAT_ID"
    timezone: "America/New_York"
```

4. Test connection: `openclaw tool shopify.testConnection`
5. Sync data: `openclaw tool shopify.syncNow`
6. Ask questions: `openclaw tool shopify.query --question "What were my sales yesterday?"`

## Documentation

See [SKILL.md](extensions/shopify-assistant/SKILL.md) for full setup instructions.

## Project Structure

```
extensions/shopify-assistant/     # The extension code
├── index.ts                      # Plugin entry point
├── src/
│   ├── client.ts                 # GraphQL client with retry/throttling
│   ├── sync.ts                   # Data synchronization
│   ├── query.ts                  # NL query router (10 intents)
│   ├── brief.ts                  # Daily briefing generator
│   ├── alerts.ts                 # Low stock & sales drop alerts
│   └── ...
└── SKILL.md                      # Full documentation

research/                          # Market analysis
├── openclaw-independent-deep-research.md
├── shopify-personal-assistant-concept.md
└── shopify-vertical-analysis.md

.sisyphus/                         # Project plans & evidence
```

## Prerequisites

- OpenClaw Gateway (v2026.2.27+)
- Node.js 22+
- Shopify store with Admin API access
- Telegram bot configured in OpenClaw

## License

MIT - See OpenClaw license for details.
