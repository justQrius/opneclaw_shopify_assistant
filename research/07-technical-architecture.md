# Technical Architecture: Rebranded Shopify AI Assistant

*How all the technical pieces fit together to deliver a white-labeled personal AI assistant
to Shopify store owners — from signup to daily use.*

---

## What the Client Experiences

From the store owner's perspective, none of OpenClaw exists. They see:

```
1. They land on YourBrand.com
2. Sign up → enter their store URL → click "Connect Shopify"
3. Shopify OAuth screen (standard, trusted by store owners)
4. Redirected back → "Connected! Message @YourBrandBot on Telegram to get started"
5. They message the bot → bot greets them by store name
6. From that point: they have a personal AI that knows their store
```

Every touchpoint — the website, the Telegram bot name/avatar, the agent's voice and
personality — is your brand. OpenClaw is invisible infrastructure.

---

## The Full Technical Stack

```
┌─────────────────────────────────────────────────────────────┐
│  CLIENT LAYER  (what the store owner sees)                  │
│                                                             │
│  YourBrand.com          @YourBrandBot (Telegram)            │
│  ├── Signup/onboarding  └── All agent conversations         │
│  └── OAuth flow                                             │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│  YOUR SERVICES  (what you build)                            │
│                                                             │
│  Onboarding Web App          Provisioning Service           │
│  ├── /connect                ├── Creates openclaw.json      │
│  ├── /callback (OAuth)       ├── Stores shpat_ token        │
│  └── /status/:tenantId       ├── Spins up tenant container  │
│                              └── Sends welcome Telegram msg │
└────────────────────────┬────────────────────────────────────┘
                         │ spawns per tenant
┌────────────────────────▼────────────────────────────────────┐
│  PER-TENANT AGENT  (one per store owner)                    │
│                                                             │
│  Docker container: yourbrand:latest                         │
│  ├── OpenClaw gateway  ← the engine (your fork)             │
│  │   ├── Agent runtime (LLM orchestration)                  │
│  │   ├── Telegram delivery (your bot token)                 │
│  │   ├── Cron scheduler                                     │
│  │   └── Tool execution runtime                             │
│  │                                                          │
│  └── Shopify Assistant plugin  ← the ecommerce brain        │
│      ├── shopify.syncNow / shopify.query                    │
│      ├── shopify.dailyBrief / shopify.evaluateAlerts        │
│      └── shopify.installCron                                │
│                                                             │
│  Env injected by provisioning (see 09 § 1 for secrets model):│
│  ├── SHOPIFY_ADMIN_TOKEN=shpat_...  (this tenant's token)   │
│  ├── OPENCLAW_STATE_DIR=/data/{tenantId}                    │
│  └── TELEGRAM_BOT_TOKEN=...  (your shared bot token)        │
│                                                             │
│  Persistent volume: /data/{tenantId}                        │
│  └── Shopify snapshots, cron state, agent memory            │
└─────────────────────────────────────────────────────────────┘
```

---

## Layer 1: Your Fork of OpenClaw

The fork is the engine. You change three things and leave everything else alone:

### 1a. Agent System Prompt (most important)

This is what makes the agent feel like a Shopify expert, not a generic AI.
The system prompt lives in the OpenClaw config or a dedicated file in the core.
It defines:

```
You are [BrandName], a personal AI assistant for Shopify store owners.
You have deep expertise in ecommerce: sales analysis, inventory management,
product performance, and growth strategy.

You have access to real-time data from {store_owner}'s Shopify store:
- Live sales metrics (revenue, orders, AOV)
- Inventory levels and restock alerts
- Top-performing products
- Historical trends

Your role is not just to answer questions — proactively surface insights,
flag problems before they become expensive, and help the owner make
better decisions faster. Be concise, specific, and use their actual numbers.

Tools available: [shopify.query, shopify.syncNow, shopify.dailyBrief, ...]
```

This single change transforms a general-purpose agent into a Shopify business advisor.

> **Security note:** The system prompt is also the primary defence against prompt
> injection via Shopify data (product titles, order notes containing adversarial text).
> A strong, explicit persona resists instruction injection. See [09 § 7](./09-security-and-access.md#7-hooks-and-prompt-injection).

### 1b. Branding (UI, name, metadata)

Changes to the fork's source code:
- Product name in UI chrome, page titles, error messages
- Logo and color scheme in the web control panel
- `package.json` name fields
- Any hardcoded `openclaw.ai` references → your domain
- Docker image name: `yourbrand/agent:latest`

### 1c. Default Configuration Template

The fork ships with a default `openclaw.json` template that pre-configures:
- `tools.allow` already includes `"group:plugins"` (no manual step for clients)
- `plugins.load.paths` points to `/app/extensions/shopify-assistant`
- Sane defaults (refresh every 6h, brief at 09:00, low stock threshold 5)

This eliminates all the manual setup steps from SKILL.md. By the time a client's
container boots, it's already configured correctly.

> **Security note:** The production template must also implement the hardening
> checklist from [09 — Security, Access, and Trust Model § 9](./09-security-and-access.md#9-hardening-checklist-for-production-saas):
> deny `exec`/`shell`/`fs_write`, restrict to loopback, and use a per-tenant
> gateway auth token.

---

## Layer 2: Shopify Assistant Plugin (already built)

The plugin in this repo (`extensions/shopify-assistant/`) does not change.
It gets copied into the fork's Docker image at build time:

```dockerfile
FROM openclaw/openclaw:latest
COPY extensions/shopify-assistant /app/extensions/shopify-assistant
# Agent system prompt and branding applied via fork
```

The plugin provides all the Shopify-specific tools the agent uses. The `cron.ts` fix
means `shopify.installCron` works correctly in any deployment method.

What the agent can do after the plugin is loaded:
- Answer natural language questions about sales, inventory, products
- Deliver a morning briefing automatically every day
- Alert on low stock or sales drops without being asked
- Refresh data in the background every 6 hours
- Respond immediately when the owner asks anything

---

## Layer 3: Onboarding Web App (needs to be built)

A minimal Node.js / Next.js service. Four endpoints (per [08-production-deployment.md](./08-production-deployment.md)):

```
GET  /connect                   → "Enter your store URL" form
GET  /connect/shopify?shop=...  → Builds OAuth URL, redirects to Shopify
GET  /callback                  → Receives code, exchanges for shpat_ token,
                                   writes to DB, triggers provisioning
GET  /status/:tenantId          → Shows connection status
```

After `/callback` succeeds:
1. Token stored encrypted in your DB (Postgres + KMS, or equivalent) — see [09 § 1](./09-security-and-access.md#1-the-agents-access-to-secrets) for the SecretRef injection pattern and [09 § 9](./09-security-and-access.md#9-hardening-checklist-for-production-saas) for the full token handling checklist
2. Provisioning service called with `{ tenantId, shopDomain, shpatToken, telegramChatId }`
3. Welcome message sent to client via Telegram

The Telegram chat ID collection is a separate small flow:
- Client messages your bot `/start`
- Bot captures and stores their chat ID linked to their signup session
- Onboarding page polls until the chat ID is received

---

## Layer 4: Provisioning Service (needs to be built)

Called after a successful OAuth callback. Does this sequence:

```typescript
async function provisionTenant(tenant: {
  tenantId: string;
  shopDomain: string;   // cleveruseful.myshopify.com
  shpatToken: string;   // shpat_...
  channel: string;      // "telegram" | "discord" | "whatsapp" — chosen during onboarding
  chatId: string;       // peer ID on that channel, captured by the bot on /start
  timezone: string;     // from onboarding form
}) {
  // 1. Encrypt and store token
  await storeEncryptedToken(tenant.tenantId, tenant.shpatToken);

  // 2. Generate openclaw.json from template
  const config = buildConfig(tenant);  // fills storeDomain, telegram.to, timezone

  // 3. Spin up container (Railway / Fly / Docker)
  await spawnContainer({
    image: "yourbrand/agent:latest",
    name: `tenant-${tenant.tenantId}`,
    env: {
      SHOPIFY_ADMIN_TOKEN: tenant.shpatToken,
      OPENCLAW_STATE_DIR: `/data/${tenant.tenantId}`,
    },
    config,          // written to /home/openclaw/.openclaw/openclaw.json
    volume: `/data/${tenant.tenantId}`,
  });

  // 4. Wait for gateway to be ready, then install cron jobs
  await waitForGatewayReady(tenant.tenantId);
  await callTenantGateway(tenant.tenantId, "shopify.installCron", {
    storeKey: tenant.shopDomain,
    chatId: tenant.chatId,       // peer ID on their chosen channel
    channel: tenant.channel,     // e.g. "telegram", "discord", "whatsapp"
    timezone: tenant.timezone,
  });

  // 5. Welcome message
  await sendTelegramMessage(tenant.telegramChatId,
    `Your Shopify assistant is ready! Your store ${tenant.shopDomain} is connected.
     Ask me anything — sales, inventory, top products, or anything else about your store.`
  );
}
```

---

## What the Agent Knows and Can Do

Once provisioned, the agent is a genuine Shopify expert for that store.
The combination of system prompt + plugin tools means:

| Store owner asks | What happens technically |
|---|---|
| "How did yesterday go?" | Agent calls `shopify.query` → intent: `yesterday_kpis` → reads cached snapshot → formats response |
| "What should I restock?" | Agent calls `shopify.query` → intent: `restock_suggestions` → evaluates inventory levels |
| "Compare this week to last" | Agent calls `shopify.query` → intent: `compare_yesterday_vs_lastweek` |
| Nothing — it's 9am | Cron fires → agent calls `shopify.dailyBrief` → Telegram message arrives |
| Product drops below 5 units | Cron fires → agent calls `shopify.evaluateAlerts` → alert sent if actionable |
| "What can you help me with?" | Agent responds from system prompt knowledge + calls `shopify.query` help intent |

The agent also has OpenClaw's general capabilities (web search, memory, reasoning)
so it can answer non-Shopify questions too — shipping logistics, marketing ideas,
seasonal trends — making it genuinely useful beyond just data retrieval.

---

## What Already Exists vs. What Needs to Be Built

### Already Done
- [x] Shopify Assistant plugin (all tools, cron, alerts, brief, query)
- [x] `shopify.installCron` working via direct WebSocket gateway call
- [x] Manual onboarding flow (SKILL.md) — usable for beta
- [x] Production architecture design ([08-production-deployment.md](./08-production-deployment.md))
- [x] Shopify OAuth flow documented end-to-end

### Needs to Be Built
- [ ] Fork of OpenClaw with branding + system prompt
- [ ] Docker image build pipeline (`yourbrand/agent:latest`)
- [ ] Onboarding web app (OAuth flow, 4 endpoints)
- [ ] Provisioning service (container spin-up, config injection)
- [ ] Tenant database (token storage, status tracking)
- [ ] Telegram bot registration (via BotFather — 2 minutes)
- [ ] Shopify app listing (dev.shopify.com — for production OAuth)
- [ ] Infrastructure choice (Railway / Fly.io / AWS — see [08-production-deployment.md](./08-production-deployment.md))

### Can Be Deferred
- [ ] Shopify App Store listing (direct install works for beta)
- [ ] Billing / subscription management
- [ ] Client dashboard / web portal
- [ ] Multi-language support

---

## Recommended Build Order

```
Phase 1 — Validate (manual, current setup)
  Onboard 3–5 beta clients using SKILL.md flow
  Confirm the product delivers value before building automation

Phase 2 — Semi-automated
  Build onboarding web app (OAuth flow only)
  Manually provision containers for new clients
  Validates the OAuth flow and token handling works

Phase 3 — Fork + branding
  Fork OpenClaw, apply system prompt and visual branding
  Build Docker image pipeline
  Confirm containerized deployment works end-to-end

Phase 4 — Full automation
  Build provisioning service (auto container spin-up)
  Connect onboarding web app → provisioning service
  First clients onboard without manual intervention

Phase 5 — Scale
  Monitoring, billing, Shopify App Store listing
```

The plugin code (`extensions/shopify-assistant/`) is already production-ready
and does not change across these phases.
