---
name: shopify-assistant
description: Connects to Shopify Admin API to provide store analytics, KPIs, product insights, and automated alerts via Telegram. Includes daily briefings and restock suggestions.
metadata:
  {
    "openclaw":
      { "emoji": "🛒", "requires": { "config": ["shopify-assistant.storeDomain", "shopify-assistant.adminApiToken"] } },
  }
---

# Shopify Assistant

Connect your Shopify store to OpenClaw and get sales analytics, inventory insights, and automated alerts delivered to Telegram.

> **Setup mode:** This guide covers the **developer/self-hosted** setup — intended for technical users deploying their own OpenClaw instance. It requires manually obtaining a Shopify API token via an OAuth exchange.
>
> For a **production SaaS deployment** (automated OAuth flow, per-tenant provisioning, "Connect Shopify" onboarding button), refer to your service's internal deployment documentation. This plugin is designed to be deployed and configured programmatically by a provisioning service — the steps in this guide are for manual/self-hosted use only.

## Overview

Shopify Assistant fetches data from your Shopify Admin API to:

- Compare sales metrics (yesterday vs last week, week-to-date trends)
- Identify top-selling products over different time periods
- Monitor inventory levels and suggest restocking
- Send automated daily briefings at your preferred time
- Alert you when products run low on stock
- Answer natural language questions about your store

All data is cached locally with configurable refresh intervals. No customer PII is stored, only aggregate numbers and product identifiers.

## Prerequisites

Before setting up Shopify Assistant, you need:

1. **A Shopify store** with products and order history
2. **A Shopify custom app** with these Admin API scopes:
   - `read_orders` - Access order data for sales metrics
   - `read_products` - Access product catalog
   - `read_inventory` - Access inventory levels
3. **A Telegram bot** configured in OpenClaw (for receiving briefings and alerts)
4. **Your Telegram chat ID** (where messages will be sent)

## Setup Steps

### Step 1: Get a Shopify Admin API Access Token

> **Important — Shopify changed their app platform.** The old "Develop apps" section inside store settings now redirects to [dev.shopify.com](https://dev.shopify.com). Apps created there only show a **Client ID** and **Client Secret** (`shpss_...`) — neither of these is the Admin API access token. You need to complete a one-time OAuth exchange to get the actual access token (`shpat_...`).

#### 1a. Create the app in dev.shopify.com

1. Go to [dev.shopify.com](https://dev.shopify.com) and create an app (or use an existing one)
2. In the app settings, go to **Configuration** and set the required Admin API scopes:
   - `read_orders`
   - `read_products`
   - `read_inventory`
3. Add `https://localhost` as an allowed redirect URI (exact spelling, no trailing slash)
4. Save. Note your **Client ID** and **Client Secret** (`shpss_...`) from the Credentials tab

> For a hosted multi-store beta/SaaS flow, the app identity must be eligible for
> install across the merchant stores you plan to onboard. An org- or
> store-constrained app identity can produce:
>
> `This app can't be installed on this store ... can only be installed on stores that are part of the same organization.`
>
> If you hit that message, the blocker is Shopify app distribution/registration
> shape, not the OAuth callback code in this repo.

#### 1b. Do a one-time OAuth exchange to get the access token

**Step 1 — Open this URL in your browser** (replace `CLIENT_ID` and `YOUR_STORE`):

```
https://admin.shopify.com/store/YOUR_STORE/oauth/authorize?client_id=CLIENT_ID&scope=read_products,read_orders,read_inventory&redirect_uri=https://localhost&state=abc123&grant_options[]=offline
```

Approve the installation. The browser will fail to load `https://localhost` — that's expected. Copy the full URL from the address bar, it will look like:

```
https://localhost/?code=XXXXXXXXXXXXXXXX&hmac=...&shop=your-store.myshopify.com&state=abc123
```

**Step 2 — Exchange the code for an access token** (run in terminal, replace the three values):

```bash
curl -s -X POST "https://YOUR_STORE.myshopify.com/admin/oauth/access_token" \
  -H "Content-Type: application/json" \
  -d '{"client_id":"CLIENT_ID","client_secret":"shpss_YOUR_SECRET","code":"CODE_FROM_URL"}'
```

The response will be:

```json
{"access_token":"shpat_xxxxxxxxxxxxxxxxxxxx","scope":"read_orders,read_products,read_inventory"}
```

**Step 3 — Save the token** (`shpat_...`) — this is your Admin API access token. The code is single-use and expires in minutes, so complete the curl step right after getting the code.

> **Token type cheatsheet:**
> - `shpss_...` = Client Secret (OAuth credential) — **not** an access token, do not use this
> - `shpat_...` = Admin API Access Token — this is what the plugin needs

### Step 2: Store Your API Token Securely

Add the token to `~/.openclaw/.env` (created automatically if it doesn't exist):

```bash
# Add to ~/.openclaw/.env — never commit this file
SHOPIFY_ADMIN_TOKEN=shpat_your_token_here   # from Step 1b
```

OpenClaw automatically loads variables from `~/.openclaw/.env` at startup. You reference the variable by name (`SHOPIFY_ADMIN_TOKEN`) in the plugin config (Step 3). After editing this file, restart the gateway: `systemctl --user restart openclaw-gateway.service`

### Step 3: Configure the Plugin

Edit `~/.openclaw/openclaw.json` and add the plugin under `plugins`:

```json
{
  "plugins": {
    "load": {
      "paths": ["/path/to/shopify-assistant"]
    },
    "entries": {
      "shopify-assistant": {
        "enabled": true,
        "config": {
          "storeDomain": "your-store.myshopify.com",
          "adminApiToken": { "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" },
          "delivery": { "channel": "telegram", "to": "YOUR_CHAT_ID" },
          "timezone": "America/New_York",
          "refresh": { "everyHours": 6 },
          "brief": { "atLocalTime": "09:00" },
          "alerts": { "enabled": true, "lowStockThreshold": 5 }
        }
      }
    }
  }
}
```

Key notes:
- The config file is `~/.openclaw/openclaw.json` (not `config.yaml`)
- Plugin-specific fields go inside `"config": { ... }`, not at the top level of the entry
- `adminApiToken` uses `SecretRef` format: `source` is `"env"`, `id` is the env var name from Step 2
- `delivery.channel` is the messaging channel to use for proactive messages (daily brief, alerts). Set to `"telegram"`, `"discord"`, `"whatsapp"`, etc. — must match a channel you have configured in OpenClaw. `delivery.channel` is optional if you only have one channel configured.
- `delivery.to` is your chat/peer ID on that channel
- Replace `/path/to/shopify-assistant` with the actual path to the extension directory

### Step 3b: Allow Plugin Tools in the Agent

> **Critical — without this step, the agent won't use any Shopify tools.** OpenClaw's tool allowlist is a security whitelist. Plugins are loaded but their tools are blocked from the agent by default until explicitly allowed. This is by design — a plugin can't grant itself agent access just by being installed.

Add `"group:plugins"` to `tools.allow` in `~/.openclaw/openclaw.json`:

```json
{
  "tools": {
    "allow": [
      "group:fs",
      "group:runtime",
      "group:web",
      "group:plugins"
    ]
  }
}
```

If you already have a `tools.allow` array, just append `"group:plugins"` to it. This single entry allows all installed plugin tools — including any new tools added to this plugin in future updates — so you never need to update the allowlist again.

> **What happens without it:** The agent can't call `shopify.testConnection`, `shopify.query`, etc. Instead it improvises using its own reasoning and other tools (file reads, web search), producing plausible-looking but incorrect responses about your store.

### Step 4: Test the Connection

Restart the OpenClaw gateway and send a message to your agent:

> "Test my Shopify connection"

The agent will call `shopify.testConnection` and respond with the store name if credentials are correct.

### Step 5: Create Initial Snapshots

Send a message to your agent:

> "Sync Shopify data now"

This triggers `shopify.syncNow` and creates the initial cache of orders, products, and inventory data.

### Step 6: Schedule Automated Tasks

Send a message to your agent:

> "Install Shopify cron jobs for your-store.myshopify.com, send to chat ID YOUR_CHAT_ID on telegram"

This triggers `shopify.installCron` and schedules:
- Data refresh every 6 hours (configurable)
- Daily briefing at your configured time
- Hourly alert checks for low stock

### Step 6a: Optional Notification Policy (Phase 1, Cron-Aligned)

You can optionally add `notifications` in plugin config to control cron behavior and webhook-signal visibility in `shopify.status`.

```json
"notifications": {
  "topics": {
    "brief/daily": { "mode": "cron", "atLocalTime": "09:00" },
    "alerts/evaluate": { "mode": "cron", "everyMinutes": 60 },
    "webhook": {
      "defaultMode": "track",
      "topics": {
        "orders/create": "track",
        "orders/updated": "track",
        "products/update": "track",
        "app/uninstalled": "track",
        "unknown": "track"
      }
    }
  }
}
```

Notes:
- `brief/daily` and `alerts/evaluate` support `mode: "cron" | "off"`.
- `alerts/evaluate.everyMinutes` must be an integer from **5** to **720**.
- Webhook topics are **track-only** in this phase (`track` or `off`) and do not trigger direct outbound notifications.
- `shopify.installCron` can be called without explicit `storeKey/chatId`; it derives defaults from plugin config and this policy.

### Step 6d: Notification Policy Operator Flow (Dry-Run / Apply / Report)

Use `shopify.notificationPolicy` to safely preview and roll out policy changes.

1. Dry-run first (default action):
   - Ask the agent: `"Run notification policy dry run"`
   - This returns effective policy, resolved target, and planned cron bindings.
   - No cron writes are performed.
2. Apply with explicit confirmation:
   - Ask the agent: `"Apply notification policy with confirm true"`
   - Equivalent tool args: `{"action":"apply","confirm":true}`
   - This applies via the same cron installer path as `shopify.installCron`.
3. Report current rollout state:
   - Ask the agent: `"Show notification policy report"`
   - Equivalent tool args: `{"action":"report"}`
   - Returns last apply metadata and drift hints (`no_prior_apply`, `config_changed_since_last_apply`, `cron_state_missing`, `cron_job_ids_changed`).

Safety notes:
- `apply` fails unless `confirm` is exactly `true`.
- `confirm: true` on `dryRun`/`report` is ignored with a warning.
- Last-apply metadata is stored as `notification-policy-last-apply.json` under the plugin state directory.

### Step 6e: Optional Per-Profile Routing + Quiet Hours (WP-009)

You can route proactive notifications to multiple recipients by adding `notifications.routing`:

```json
"notifications": {
  "routing": {
    "profiles": [
              {
                "id": "ops-day",
                "channel": "telegram",
                "to": "123456",
                "timezone": "America/New_York",
                "alertsQuietMode": "defer_flush",
                "quietHours": { "startLocalTime": "22:00", "endLocalTime": "07:00" }
              },
              {
                "id": "owner",
                "channel": "telegram",
                "to": "654321",
                "alertsQuietMode": "suppress",
                "quietHours": { "startLocalTime": "22:00", "endLocalTime": "07:00" }
              }
            ],
            "topicRoutes": {
              "brief/daily": ["ops-day", "owner"],
              "alerts/evaluate": ["ops-day"]
    }
  }
}
```

Rules:
- `profiles` is required and max 25 entries.
- `topicRoutes` must include both `brief/daily` and `alerts/evaluate`.
- Route arrays must reference existing profile IDs and cannot contain duplicates.
- `profiles[].timezone` inherits root `timezone` if omitted.
- `alertsQuietMode` options:
  - `ignore` (default): alerts evaluate/announce normally.
  - `suppress`: alerts evaluate during quiet hours but announcements are suppressed.
  - `defer_flush`: alerts evaluate during quiet hours, suppressed summaries are queued, then a deterministic flush runs once at quiet-hours end.
- `alertsQuietMode: "suppress"` and `"defer_flush"` require `quietHours`.

Operational notes:
- When routing is enabled, do not pass explicit `chatId` or `channel` to `shopify.installCron`.
- Run `shopify.notificationPolicy` (`dryRun` then `apply`) after routing changes.
- `shopify.status` includes routing summary (`routingProfiles`, `topicRoutes`, `quietHoursAdjustedProfiles`, `alertsQuietModesByProfile`, `alertsQuietQueue`) when active.

### Step 6b: Enable Near-Real-Time Webhooks (Optional)

Webhook mode lets Shopify push events to the gateway within seconds, instead of waiting up to `refresh.everyHours` for the next scheduled sync.

#### 1) Confirm the app install has the required Admin API access

Shopify's current access-scope UI no longer exposes a separate
`write_webhook_subscriptions` toggle. Webhook subscription management is handled
through the app's authenticated Admin API access and app configuration.

Practical operator guidance:

- keep the usual Shopify read scopes in place for the plugin's data access
- ensure the app install is current after any scope/app-config changes
- if webhook registration fails, debug app identity, callback URL reachability,
  or webhook secret/HMAC setup first instead of looking for a missing webhook
  scope checkbox

#### 2) Use your Shopify app client secret as webhook signing secret

Shopify signs webhook requests with your app's **client secret** (`shpss_...`),
so OpenClaw must validate against that same value.

Do **not** generate a random webhook secret for Shopify deliveries.

#### 3) Save the webhook secret in `~/.openclaw/.env`

```bash
SHOPIFY_WEBHOOK_SECRET=<your Shopify app client secret (shpss_...)>
```

#### 4) Add webhook config to `~/.openclaw/openclaw.json`

Inside `plugins.entries["shopify-assistant"].config`:

```json
{
  "webhooks": {
    "enabled": true,
    "path": "/webhooks/shopify",
    "secret": { "source": "env", "provider": "default", "id": "SHOPIFY_WEBHOOK_SECRET" }
  },
  "webhookPublicUrl": "https://your-public-gateway-url"
}
```

`webhookPublicUrl` must be an absolute HTTPS URL reachable by Shopify.

#### 5) Expose the gateway publicly (self-hosted/dev example)

Using Tailscale Funnel:

```bash
tailscale funnel --bg 18789
tailscale funnel status
```

Use the printed `https://...` URL as `webhookPublicUrl`.

If status shows `tailnet only`, Shopify cannot reach your endpoint and delivery
attempts will fail (commonly 503 at the edge).

> Switching Funnel/Serve mode does **not** require restarting OpenClaw gateway.
> It changes network exposure only.

#### 5b) Lock down again after testing

```bash
# Disable public internet exposure
tailscale funnel reset

# Keep endpoint accessible only inside your tailnet
tailscale serve --bg 18789
tailscale serve status
```

For production, use a stable public HTTPS ingress with tight path controls
(for example only `/webhooks/shopify`) and keep HMAC validation enabled.
If the gateway must stay private, front it with a minimal public relay that
verifies Shopify signatures and forwards internally.

#### 6) Restart gateway (cache clear required)

```bash
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

#### 7) Register Shopify subscriptions

Ask your agent:

> "Set up Shopify webhooks"

This calls `shopify.setupWebhooks` and processes these topics:
- `PRODUCTS_UPDATE`
- `ORDERS_CREATE`
- `ORDERS_UPDATED`
- `APP_UNINSTALLED`

The setup is idempotent for the same `topic + callbackUrl`: reruns should report `existing` instead of creating duplicates.

#### 8) Local signed curl smoke test

This verifies the handler + HMAC validation without changing Shopify admin:

```bash
SECRET=$(grep SHOPIFY_WEBHOOK_SECRET ~/.openclaw/.env | cut -d= -f2)
BODY='{"id":12345,"title":"Test Product"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" -binary | base64)

curl -s -X POST http://localhost:18789/webhooks/shopify \
  -H "Content-Type: application/json" \
  -H "x-shopify-topic: products/update" \
  -H "x-shopify-shop-domain: your-store.myshopify.com" \
  -H "x-shopify-hmac-sha256: $SIG" \
  -d "$BODY"
```

Expected response: `ok`.

#### 9) Troubleshooting

- `shopify.setupWebhooks` says webhooks are disabled:
  Set `webhooks.enabled: true` in plugin config.
- `shopify.setupWebhooks` says `webhookPublicUrl` missing/invalid:
  Set a reachable absolute HTTPS URL.
- Shopify admin shows webhook delivery `503`:
  Confirm `webhookPublicUrl` is publicly reachable (not `tailnet only`), e.g. `tailscale funnel status`.
- `shopify.setupWebhooks` returns Shopify `userErrors`:
  Treat this as an app-install/app-config problem first. Re-check the app
  install, callback URL reachability, and webhook secret/HMAC setup. Do not
  assume there is a missing `write_webhook_subscriptions` scope toggle in the
  current Shopify UI.
- Smoke test returns `Invalid Shopify signature` or Shopify admin shows webhook `401`:
  Ensure `SHOPIFY_WEBHOOK_SECRET` is your Shopify app client secret (`shpss_...`) and matches `webhooks.secret`.
- Webhook is accepted but sync does not run:
  Confirm webhooks are enabled and check gateway logs for poller warnings.

## Supported Questions

Ask Shopify Assistant these natural language questions:

| Intent | Example Questions |
|--------|-------------------|
| **compare_yesterday_vs_lastweek** | "How did yesterday compare to last week?" "Compare yesterday sales to the same day last week" |
| **yesterday_kpis** | "What were my sales yesterday?" "Show me yesterday's KPIs" "How many orders did I get yesterday?" |
| **week_to_date_kpis** | "How is this week going?" "Show week to date performance" "This week's sales so far" |
| **top_products_yesterday** | "What sold best yesterday?" "Top products from yesterday" "Best sellers yesterday" |
| **top_products_7d** | "What are my top products this week?" "Best sellers past 7 days" "Top performers this week" |
| **restock_suggestions** | "What should I restock?" "Which products are running low?" "Restock suggestions" |
| **show_alerts** | "Show my alerts" "Any alerts?" "What needs my attention?" |
| **last_refresh_status** | "When did we last sync?" "How fresh is the data?" "Last refresh status" |
| **sync_now_instructions** | "How do I sync now?" "Can I force a refresh?" "Manual sync instructions" |
| **help_supported_questions** | "What can you tell me about my store?" "What questions can I ask?" "Help" |

## Available Tools

You can also call these tools directly:

- `shopify.testConnection` - Verify Shopify API connectivity
- `shopify.syncNow` - Manually trigger a data sync
- `shopify.installCron` - Schedule automated refresh/brief/alerts
- `shopify.dailyBrief` - Get the daily briefing on demand
- `shopify.evaluateAlerts` - Check for alerts manually
- `shopify.query` - Send natural language queries to the assistant
- `operator.inboxTriage` - Read-only Gmail triage for prompts about what unread
  email matters and which customer replies need drafting
- `operator.emailRead` - Read a specific Gmail message so reply drafts stay
  grounded in the actual email
- `operator.calendarAgenda` - Read-only Google Calendar agenda for schedule
  review and meeting prep
- `operator.meetingPrep` - Read-only meeting/supplier-call prep through the
  Google Workspace lane
- `operator.followupList` - Read the durable repo-managed list of follow-ups,
  reminders, deadlines, and unresolved open loops
- `operator.followupUpsert` - Create or update a durable follow-up item for
  customer, supplier, finance, strategy, operations, or general work
- `operator.followupResolve` - Mark a durable follow-up item resolved after it
  is handled
- `operator.financePrep` - Prepare bookkeeping and payout-review context from
  Shopify order-financial signals, refund activity, and recent sales snapshots
- `operator.financeFollowups` - Identify finance-related follow-ups from recent
  payment-status exceptions and refund activity
- `operator.preferenceContext` - Read confirmed owner preferences and repeated
  pattern suggestions for prompts about how the operator usually prepares
  bookkeeping reviews or follow-ups
- `operator.preferenceConfirm` - Record a merchant-confirmed preference or
  accept/reject an observed repeated pattern after conversational confirmation
- `operator.reviewArtifactSearch` - Search Google Workspace for likely review
  artifacts related to bookkeeping, supplier prep, or weekly review work
- `operator.reviewDocumentRead` - Read a specific Google Doc so review-packet
  prep can stay grounded in the actual notes/checklist
- `operator.reviewSheetRead` - Read a specific Google Sheet range for payout,
  bookkeeping, or supplier spreadsheet context
- `operator.reviewPacketPrep` - Assemble a read-only review packet by combining
  Google Workspace artifacts with the finance-prep lane
- `operator.supplierUpsert` - Create or update durable supplier coordination
  context such as contact email, cadence, and notes
- `operator.supplierContext` - Read supplier context across supplier notes,
  supplier follow-ups, and related workspace artifacts

## Privacy Statement

Shopify Assistant respects your data privacy:

- **No customer PII stored**: We only store aggregate metrics (order counts, revenue totals) and product identifiers
- **No customer names, emails, or addresses** are fetched or cached
- **Local caching**: Data is cached locally in your OpenClaw state directory
- **Your tokens**: Shopify API tokens are stored using OpenClaw's SecretRef system, never in plain text
- **No third parties**: Data flows directly between your OpenClaw instance and Shopify's API

## Shopify CLI (Optional)

For advanced users who prefer command-line workflows, Shopify CLI can manage apps and themes. This is **not required** for Shopify Assistant to work.

```bash
# Install Shopify CLI (optional)
npm install -g @shopify/cli

# Login to your store (optional)
shopify auth login --store your-store.myshopify.com
```

Shopify CLI is useful for theme development and app management but the Assistant only needs the Admin API token you obtained in Step 1.

## Remote Deployment Options

Running OpenClaw on a remote server? Here are two common setups:

### Docker on VPS with SSH Tunnel or Tailscale

```yaml
# docker-compose.yml
version: '3.8'
services:
  openclaw:
    image: openclaw/openclaw:latest
    volumes:
      - ./data:/data
    environment:
      - OPENCLAW_STATE_DIR=/data
      - OPENCLAW_TELEGRAM_TOKEN=${TELEGRAM_TOKEN}
    restart: unless-stopped
```

Access remotely via:
- **SSH tunnel**: `ssh -L 8080:localhost:8080 user@your-vps`
- **Tailscale**: Install Tailscale on the VPS for secure mesh networking

### Fly.io with Persistent Volume

```toml
# fly.toml
app = "your-openclaw-app"

[env]
  OPENCLAW_STATE_DIR = "/data"

[[mounts]]
  source = "openclaw_data"
  destination = "/data"
```

```bash
# Create the volume
fly volumes create openclaw_data --size 1 --region ord

# Deploy
fly deploy
```

The volume persists your Shopify data snapshots between deploys.

For deployment and rollback of the current OpenClaw bridge stack, see:

- `docs/operations/deploy.md`
- `docs/operations/rollback.md`

## End-to-End Demo

Follow these steps to see Shopify Assistant in action:

### Step 1: Start the OpenClaw Gateway

```bash
pnpm -C Reference/openclaw gateway:dev
```

### Step 2: Configure the Plugin in Control UI

1. Open http://localhost:18789 in your browser
2. Navigate to **Plugins > shopify-assistant**
3. Configure these required fields:
   - **storeDomain**: Your Shopify store domain (e.g., `your-store.myshopify.com`)
   - **adminApiToken**: Click "Add Secret" and select SecretRef type (e.g., 1Password, environment variable, or file)
   - **delivery.channel**: The channel for proactive messages, e.g. `telegram`, `discord`, `whatsapp`
   - **delivery.to**: Your chat/peer ID on that channel
   - **timezone**: Your local timezone (e.g., `America/New_York`, `Europe/London`)
4. Save the configuration

### Step 3: Test the Connection

Send a message to your agent in Telegram or the OpenClaw UI:

> "Test my Shopify connection"

Expected response: Connection successful with store name confirmation.

### Step 4: Create Initial Snapshots

Send a message to your agent:

> "Sync Shopify data now"

This downloads orders, products, and inventory data. First sync may take a few minutes for stores with many orders.

### Step 5: Install Cron Jobs

Send a message to your agent:

> "Install Shopify cron jobs for your-store.myshopify.com, send to chat ID YOUR_CHAT_ID on telegram"

This sets up:
- Data refresh every 6 hours
- Daily briefing at your configured time
- Hourly low stock alert checks

### Step 6: Try Example Questions

Ask these questions in Telegram or via the OpenClaw CLI:

| Question | Expected Response |
|----------|-------------------|
| "What were my sales yesterday?" | Yesterday's revenue, order count, and average order value |
| "Show me top products this week" | Best-selling products from the past 7 days with quantities sold |
| "Any low stock alerts?" | Products with inventory at or below your threshold |
| "When was data last refreshed?" | Timestamp of the most recent sync |

All responses include natural language summaries with key metrics highlighted.

---

## Troubleshooting

**Agent gives a generic response instead of calling Shopify tools**: The Shopify tools are not in the agent's tool allowlist. Add `"group:plugins"` to `tools.allow` in `~/.openclaw/openclaw.json` (see Step 3b). The symptom is the agent responding with its own analysis ("I found your token in .env...") instead of actually calling `shopify.testConnection` or `shopify.query`.

**"Invalid API key or access token" (401)**: Your token is wrong or expired. Common causes:
- You put the **Client Secret** (`shpss_...`) in the env instead of the access token (`shpat_...`) — these look similar but are completely different things
- You copied the token from the dev.shopify.com Credentials tab — that page only shows Client ID and Client Secret, never the access token
- The token was rotated in the Shopify app settings — if rotated, you need to redo the OAuth exchange (Step 1b) to get a new one

**Connection fails with config error**: Verify your `storeDomain` includes `.myshopify.com` and the env var name in your config matches what you set in `~/.openclaw/.env` (default: `SHOPIFY_ADMIN_TOKEN`).

**OAuth code expired or "invalid_request"**: The OAuth code from Step 1b is single-use and expires in ~10 minutes. If the curl exchange fails, redo the browser OAuth step to get a fresh code.

**No data appearing**: Run `shopify.syncNow` to create the initial snapshot. First sync may take a few minutes for stores with many orders.

**Alerts not sending**: Check that `delivery.to` is set to your chat/peer ID (not a bot token) and that `delivery.channel` matches a channel configured in OpenClaw. For Telegram, use `@userinfobot` to find your chat ID.

**Wrong timezone**: Use IANA timezone names like `America/New_York`, `Europe/London`, or `Asia/Tokyo`.

**Gateway not picking up a new token**: After updating `~/.openclaw/.env`, restart the gateway: `systemctl --user restart openclaw-gateway.service`

## Need Help?

Ask OpenClaw: "How do I set up Shopify Assistant?" or "What can the Shopify skill do?"
