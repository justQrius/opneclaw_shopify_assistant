# Full Product Vision: AI Personal Assistant for Shopify Store Owners

*Built on OpenClaw. The Shopify plugin was experiment one. This is the full picture.*

---

## The Core Idea

A Shopify store owner runs their business mostly alone or with a tiny team. They're doing
product sourcing, customer support, inventory management, marketing, logistics, and
bookkeeping — all at once. They don't need another dashboard. They need a person.

**The product is a personal AI that works for the store owner the way a great business
partner would** — knows the store inside out, handles the routine, flags the important,
and is always reachable on whatever channel the owner already uses.

This is not a chatbot. It's not a reporting tool. It's an always-on AI business partner.

---

## What OpenClaw Gives Us (Foundation)

OpenClaw is not just a messaging bot framework. After a thorough audit of the codebase,
it is a full AI agent platform with:

- **52 built-in skills** — web search, PDF processing, email, GitHub, Notion, Slack, image generation, and more
- **39 extensions** — every major messaging channel (Telegram, WhatsApp, Discord, Signal, iMessage, Slack, SMS, voice calls) plus memory backends, orchestration engines, and more
- **Multi-agent system** — spawn sub-agents in parallel, thread-bound sessions, orchestrator patterns
- **Persistent memory** — vector DB backed, semantic search, per-agent isolated
- **Browser automation** — full Chrome control, login management, form filling, scraping
- **Cron/scheduling** — any recurrence pattern, agent-invoked, result delivery
- **Plugin SDK** — publish custom tools as npm packages (what our Shopify plugin is)
- **Voice** — talk mode, voice calls, wake words, TTS/STT

The Shopify plugin we built adds the ecommerce data layer on top. Together they form
a complete product.

---

## The Experience Layer: How Store Owners Interact

### Primary Channel: Telegram (or WhatsApp)
The owner adds the bot. That's it. No dashboard to learn. No new app. Just messaging.
They already know how to use Telegram. The assistant meets them there.

Other channels available for the same assistant:
- **WhatsApp** — for owners who prefer it (most common globally)
- **Discord** — for stores with a community (gaming, streetwear, collectibles)
- **Slack** — for stores with an operations team
- **Voice** — phone call for urgent alerts ("Your top product just went out of stock")
- **iMessage** — for Apple ecosystem users
- **Web chat** — backup, available at yourbrand.com/chat

**The assistant has one identity across all channels.** Same memory, same context, same
personality. Channel is just the interface.

---

## Capability Map: What the Assistant Can Do

### Tier 1 — Already Built (Shopify Plugin)
These work today on our system:

| Capability | How |
|---|---|
| Sales metrics (yesterday, WTD, MTD) | `shopify.query` → GraphQL |
| Top products analysis | `shopify.query` → intent routing |
| Inventory levels + restock suggestions | `shopify.query` → inventory data |
| Low stock alerts | `shopify.evaluateAlerts` → cron-triggered |
| Daily morning briefing | `shopify.dailyBrief` → cron at 9am |
| Data sync (every 6h) | `shopify.syncNow` → cron-triggered |
| Natural language queries | `shopify.query` → 10 intent router |

### Tier 2 — Enabled by OpenClaw Built-ins (No New Plugin Code)

These work by wiring together existing OpenClaw capabilities with the right system prompt
and skill configuration:

| Capability | OpenClaw Feature Used |
|---|---|
| Web search for market research | `web_search` (Brave/Perplexity) |
| Monitor competitor prices | `web_fetch` on competitor URLs, cron-scheduled |
| Extract data from supplier PDFs | `nano-pdf` skill |
| Summarize product reviews from web | `summarize` skill + `web_fetch` |
| Draft product descriptions | LLM + web_search for SEO keywords |
| Generate marketing copy | LLM + image description from `media` tool |
| Send email reports | `himalaya` skill (IMAP/SMTP) |
| Slack team notifications | `slack` extension/skill |
| Read/write Notion inventory DB | `notion` skill |
| Track tasks in Trello | `trello` skill |
| Social media monitoring (X/Twitter) | `xurl` skill |
| Remember customer preferences | `memory-core` + `memory-lancedb` |
| Schedule any agent task | `cron` tool |
| Run parallel research tasks | `sessions_spawn` sub-agents |
| Voice alerts for urgent issues | `voice-call` extension (Twilio/Telnyx) |
| Generate product images (AI) | `openai-image-gen` skill |

### Tier 3 — New Plugins to Build (Extend the Platform)

These require building new OpenClaw plugins beyond the Shopify data plugin:

| Capability | Plugin to Build |
|---|---|
| Process refunds / order management | `shopify-admin-actions` plugin (browser automation of Shopify admin OR REST API write operations) |
| Customer support replies | `shopify-support` plugin (read customer messages, draft responses, track tickets) |
| Shipping + logistics | `shopify-fulfillment` plugin (ShipStation/EasyPost/Shippo API) |
| Accounting sync | `shopify-accounting` plugin (QuickBooks/Xero/Wave API) |
| Email marketing | `shopify-email` plugin (Klaviyo/Mailchimp API) |
| Ad performance | `shopify-ads` plugin (Meta Ads + Google Ads API) |
| Reviews management | `shopify-reviews` plugin (Judge.me/Okendo/Yotpo API) |
| Supplier orders | `supplier-ordering` plugin (email + web automation) |
| Returns automation | `shopify-returns` plugin (Loop/AfterShip Returns API) |
| Inventory forecasting | `shopify-forecast` plugin (ML on order history → restock prediction) |

Each of these is a focused plugin following the exact same pattern as `shopify-assistant`.

---

## The Agent Architecture

### Multiple Specialized Agents, One Interface

The single Telegram bot the owner sees is actually orchestrated from multiple agents:

```
Store Owner (Telegram/WhatsApp)
          │
          ▼
┌─────────────────────────────────────┐
│  FRONT AGENT (main)                 │
│  - Receives all messages            │
│  - Routes to sub-agents             │
│  - Has full system prompt + memory  │
│  - Knows the owner personally       │
└──────┬──────────┬──────────┬────────┘
       │          │          │
       ▼          ▼          ▼
┌──────────┐ ┌─────────┐ ┌──────────────┐
│ SHOPIFY  │ │ SUPPORT │ │  RESEARCH    │
│ AGENT    │ │ AGENT   │ │  AGENT       │
│          │ │         │ │              │
│ Data,    │ │ Customer│ │ Competitor   │
│ metrics, │ │ inbox,  │ │ prices, news,│
│ alerts   │ │ replies │ │ trends       │
└──────────┘ └─────────┘ └──────────────┘
```

This gives:
- **Specialization** — each agent has a focused system prompt and tool set
- **Parallelism** — research + data queries + support handling run simultaneously
- **Cost control** — use cheaper models for background/research agents, best model for the main conversation
- **Audit trails** — each agent's session is separately logged
- **Fault isolation** — a support agent failure doesn't kill the main agent

### Memory Architecture

```
Per-tenant memory (vector DB)
├── Store knowledge
│   ├── Product catalog (embeddings)
│   ├── Historical sales patterns
│   └── Supplier contacts and terms
├── Owner preferences
│   ├── Communication style
│   ├── Priorities and goals
│   └── What they care about most
└── Customer knowledge (if support enabled)
    ├── Customer order history
    ├── Past issues and resolutions
    └── Preferences and notes
```

The front agent injects relevant memory into every conversation automatically.
The owner never has to repeat themselves. After a week, the assistant knows their business.

---

## The Daily Life of a Store Owner With This Assistant

### Morning (automatic, no input required)
```
9:00am — Telegram message arrives:
"Good morning! Here's your overnight summary:
 📦 23 orders (↑18% vs last Tuesday)
 💰 $4,821 revenue
 🏆 Best seller: Vintage Logo Hoodie (8 units)
 ⚠️ Alert: Blue Cap - Large is at 3 units (below your threshold of 5)
 📊 WTD: $18,240 (on track for your $25k weekly goal)

 Anything you want to dig into?"
```

### During the Day (reactive, owner-initiated)
```
Owner: "Someone's asking for a refund on order 4821, what's the deal?"
Assistant: "Order #4821 — placed 3 days ago, Vintage Logo Hoodie (L), $89.
 Customer says it arrived damaged. I can see their photo in the email.
 Your policy is free returns within 30 days. Want me to process the refund?
 Or draft a response asking for more details first?"

Owner: "Process it"
Assistant: [calls shopify-admin-actions plugin] "Done. Refund of $89 issued.
 Customer will receive confirmation within 24hrs. I've also flagged the
 supplier batch — this is the 3rd damaged item from that shipment."
```

### Research (on demand)
```
Owner: "What are our competitors charging for hoodies right now?"
Assistant: [spawns research sub-agent, web_fetch on 3 competitor URLs]
 "Here's what I found across your main competitors:
  - Brand A: $75–95 (similar quality, currently running 20% off)
  - Brand B: $110–130 (premium positioning)
  - Brand C: $55–65 (budget segment)
  Your Vintage Logo Hoodie at $89 is mid-premium. Given Brand A's
  current sale, you might want to hold promotions until they reset."
```

### Proactive (alert before owner notices)
```
[No prompt from owner]
Assistant (2pm): "⚡ Just noticed: your Facebook ad for the Summer Collection
 has spent $340 today but only 2 conversions ($89 each). ROAS is 0.52.
 Your usual threshold is 2.0+. Want me to pause it and reallocate budget
 to the Hoodie campaign that's running at 4.1 ROAS?"
```

### End of Day (automatic)
```
6:00pm — Telegram message:
"Day wrap-up: 41 orders total, $8,120 revenue.
 Action needed: Blue Cap - Large now at 2 units. Restock form pre-filled
 for your supplier — need your sign-off to send.
 Tomorrow: scheduled email to your top 50 customers about the new drop."
```

---

## Product Tiers (Business Model Alignment)

Different store owners need different depths. The plugin architecture maps cleanly to tiers:

### Starter — "The Basics"
- Shopify data plugin only (what we've built)
- Daily brief + alerts + natural language queries
- Telegram channel
- Price: $29–49/month

### Growth — "The Operations Layer"
- Everything in Starter
- Customer support handling (draft + review or auto-reply)
- Competitor monitoring (2–3 tracked competitors)
- Email/Slack team notifications
- WhatsApp or Discord channel option
- Price: $79–99/month

### Pro — "The Full Partner"
- Everything in Growth
- Admin actions (refunds, order edits, fulfillment triggers)
- Accounting sync (QuickBooks/Xero)
- Ad performance monitoring (Meta + Google)
- Email marketing integration (Klaviyo)
- Inventory forecasting
- Multi-channel (Telegram + WhatsApp + Slack simultaneously)
- Voice alerts for critical issues
- Price: $149–199/month

### Enterprise — "Full Automation"
- Everything in Pro
- Custom integrations on request
- Dedicated support agent for their specific stack
- SLA guarantees
- Price: Custom

Each tier corresponds to which plugins are loaded in the tenant's `openclaw.json`.
No code changes per tenant — just configuration.

---

## What Makes This Different from Competitors

| Feature | This Product | ChatGPT / Claude | Shopify Inbox | Generic CRM bots |
|---|---|---|---|---|
| Knows YOUR store data live | ✅ | ❌ | Partial | ❌ |
| Works in Telegram/WhatsApp | ✅ | ❌ | ❌ | Sometimes |
| Proactive alerts without asking | ✅ | ❌ | Limited | ❌ |
| Remembers you across sessions | ✅ | Limited | ❌ | ❌ |
| Can take actions (refunds, etc.) | ✅ (with plugin) | ❌ | Limited | Limited |
| Runs 24/7 without your input | ✅ | ❌ | ❌ | ❌ |
| Extensible (new integrations) | ✅ | ❌ | ❌ | Limited |
| Competitor monitoring | ✅ | Manual | ❌ | ❌ |
| Voice alerts | ✅ | ❌ | ❌ | ❌ |

---

## Build Roadmap (Technical)

### Phase 1 — Current (Done)
- [x] Shopify data plugin (metrics, inventory, alerts, brief, cron)
- [x] cron.ts fix (installCron works in any deployment)
- [x] Manual onboarding flow (SKILL.md)
- [x] Architecture documented — fork strategy, per-tenant containers, provisioning ([06](./06-deployment-strategy.md), [07](./07-technical-architecture.md), [08](./08-production-deployment.md))
- [x] Security analysis — secrets model, exec access, multi-tenancy, hardening ([09](./09-security-and-access.md))
- [x] Distribution decision — direct-install SaaS, Stripe billing, App Store deferred ([10](./10-shopify-app-requirements.md))

### Phase 2 — Beta (Next)
- [ ] Onboarding web app (OAuth flow, Telegram bot ID capture) — see [08 §1](./08-production-deployment.md#1-onboarding-web-app)
- [ ] CSRF state token + HMAC validation in OAuth flow — required before beta ([10 §3](./10-shopify-app-requirements.md#3-oauth--installation-flow))
- [ ] Stripe billing integration (subscribe, trial, webhook handling) — see [10 §2](./10-shopify-app-requirements.md#2-billing-stripe-no-shopify-revenue-share)
- [ ] Merchant dashboard UI (status, settings, self-serve disconnect) — see [10 §5](./10-shopify-app-requirements.md#5-merchant-dashboard-required-for-usability)
- [ ] Privacy policy (required before any public launch) — see [10 §6](./10-shopify-app-requirements.md#6-privacy-policy-and-data-handling)
- [ ] Provisioning service (auto container spin-up) — see [07 §4](./07-technical-architecture.md#layer-4-provisioning-service-needs-to-be-built), [09 §6](./09-security-and-access.md#6-the-multi-tenancy-gap)
- [ ] System prompt crafted for Shopify expert persona — see [07 §1a](./07-technical-architecture.md#1a-agent-system-prompt-most-important)
- [ ] Fork + initial branding (name, logo, Telegram bot registration) — see [06](./06-deployment-strategy.md), [07 §1b](./07-technical-architecture.md#1b-branding-ui-name-metadata)
- [ ] Docker image build pipeline

### Phase 3 — Growth Tier
- [ ] `shopify-admin-actions` plugin (refunds, order edits via API)
- [ ] Competitor monitoring (scheduled web_fetch jobs)
- [ ] Multi-channel support (WhatsApp OR Discord as second channel)
- [ ] Customer memory (memory-lancedb integration)

### Phase 4 — Pro Tier
- [ ] `shopify-fulfillment` plugin (ShipStation/EasyPost)
- [ ] `shopify-ads` plugin (Meta + Google Ads APIs)
- [ ] `shopify-email` plugin (Klaviyo integration)
- [ ] `shopify-accounting` plugin (QuickBooks)
- [ ] Voice alerts (Twilio/Telnyx integration)
- [ ] Multi-agent orchestration (front agent + specialized sub-agents)

### Phase 5 — Platform
- [ ] Plugin marketplace (store owners can add/remove integrations)
- [ ] Shopify App Store listing *(optional/deferred — only if App Store organic discovery justifies ~15-20% revenue share; see [10 §9](./10-shopify-app-requirements.md#9-future-app-store-listing-deferred))*
- [ ] Partner integrations (ShipBob, Gorgias, Recharge, etc.)

---

## Open Questions / Decisions Needed

1. **Product name** — drives domain, Telegram bot name, brand identity
2. **Primary channel** — Telegram first, then WhatsApp? Or launch both simultaneously?
3. **First beta clients** — which 3–5 store owners to onboard manually to validate?
4. **Hosting** — Railway vs. Fly.io vs. self-hosted VPS for beta phase? (comparison in [08](./08-production-deployment.md))
5. **LLM model selection** — Claude Sonnet 4.6 as default? What's the cost per tenant at scale?
6. ~~**Shopify App Store**~~ — **Decided: deferred.** We distribute as direct-install SaaS with Stripe billing. No App Store listing unless organic discovery there materially exceeds our own acquisition channels. See [10](./10-shopify-app-requirements.md).
7. **Support ticket → human escalation** — when does the AI say "let me connect you with the team"?
