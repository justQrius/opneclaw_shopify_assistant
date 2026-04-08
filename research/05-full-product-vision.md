# Full Product Vision: AI Personal Assistant for Shopify Store Owners

Consolidation note:
This remains the canonical product-vision document. Where implementation or
runtime assumptions here differ from newer platform documents, the newer
canonical doctrine and architecture set outrank those assumptions:
[20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md),
[22](./22-reference-architecture-for-a-private-personal-assistant-platform.md),
[23](./23-technology-decision-scorecard-for-an-agent-native-platform.md), and
[27](./27-research-consolidation-and-canonical-map.md). The newest product-
development correction is [51](./51-operator-package-architecture-and-custom-code-correction.md):
the product is a configured agent instance, not a pile of custom tools. Most
operator capabilities (meeting prep, inbox triage, finance prep, review packets,
follow-ups, supplier coordination) should be system prompt instructions + native
substrate + official MCP servers, not custom TypeScript. Only the Shopify Admin
plugin, the system prompt, trust boundaries, onboarding, and tenant lifecycle
justify custom code.

The earlier correction in [42](./42-vision-first-runtime-native-doctrine.md)
remains valid but is now superseded by the deeper reset in [51](./51-operator-package-architecture-and-custom-code-correction.md).

Tier 2 and Tier 3 capability tables below that describe building custom plugins
for each integration should be read as the historical plan, not the current
direction. The current direction is: official MCP servers and native runtime
skills for everything except Shopify Admin, which remains a custom plugin.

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

### The Product Feeling We Want

At the product surface, this should feel like magic:

- it already knows the owner's business
- it notices what matters before they ask
- it coordinates tools and specialists intelligently
- it feels proactive, adaptive, and alive

Under the hood, it should still be engineered conservatively where trust matters:

- approvals remain explicit
- retries and scheduling are durable
- side effects are controlled
- billing, lifecycle, and deletion are deterministic
- audit and recovery paths always exist

This is the design rule for the whole platform:

> **Agentic at the product surface. Deterministic at the trust boundary.**

That is how the assistant can feel magical without becoming flaky, unsafe, or
operationally fragile.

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

### Channel: Owner's Choice (Discord is our current default)

The channel is not hardwired — it's a configuration value (`delivery.channel` in
`openclaw.json`). Each store owner connects whichever channel they already use.
During onboarding, they pick one; the agent delivers proactive messages (briefs,
alerts) there, and they can start conversations from it too.

**Why Discord as the current default:**
- Works globally without a phone number requirement (unlike WhatsApp)
- Free and widely used by ecommerce communities
- Supports rich formatting, embeds, and threads natively
- Strong fit for owner + small team setups (server channels = topics)
- Bot setup is frictionless compared to WhatsApp Business API

The agent works the same way on any channel — same memory, same context, same
personality. Channel is just the delivery interface.

**Supported channels (owner picks one at onboarding, can change later):**
- **Discord** — current default; rich formatting, no phone required
- **Telegram** — instant, lightweight, popular with technical users
- **WhatsApp** — highest global reach, requires Business API setup
- **Slack** — best for stores with an operations team
- **Voice** — phone call for urgent alerts ("Your top product just went out of stock")
- **iMessage** — Apple ecosystem users only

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

### Integration Policy

> **Official integrations only — official vendor APIs, official vendor MCP servers,
> or OpenClaw core infrastructure. No community OpenClaw skills, no unvetted
> third-party packages in the agent's trust boundary.**

OpenClaw includes **mcporter** — a built-in MCP client that connects to any
official vendor MCP server (HTTP or stdio, with OAuth). This means we can use
Stripe's official MCP server, Notion's official MCP server, and Shopify's own
MCP servers directly, without writing wrapper code.

Integration methods in preference order:
1. **Official vendor MCP server via mcporter** — vendor-maintained, auto-updated
2. **Our own plugin calling official vendor API/SDK** — full control, same pattern as `shopify-assistant`
3. **Official vendor CLI wrapped inside a plugin** — exec stays in trusted plugin code, never agent-facing
4. **OpenClaw core tools** — `web_search`, `web_fetch`, `cron`, `memory`, `message` — always fine

Before building anything: **search GitHub first**. There is almost always a
reference implementation. Key repos: [`Shopify/shop-chat-agent`](https://github.com/Shopify/shop-chat-agent),
[`modelcontextprotocol/servers`](https://github.com/modelcontextprotocol/servers),
[`ever-works/awesome-mcp-servers`](https://github.com/ever-works/awesome-mcp-servers).

Full integration strategy, MCP server catalog, security constraints, and the
decision checklist for new integrations: [11 — Integration Strategy](./11-integration-strategy.md).

### Tier 2 — Beyond the Shopify Plugin

These capabilities extend the assistant using official integrations and
OpenClaw's core infrastructure. No community OpenClaw skills are used.

**Market & Competitive Intelligence** — all via OpenClaw core

| Capability | How | Method |
|---|---|---|
| Web search / market research | `web_search` (core) | OpenClaw core |
| Monitor competitor prices / pages | `web_fetch` + `cron` (core) | OpenClaw core |
| Summarize competitor content | `web_search` + LLM (core) | OpenClaw core |
| Monitor RSS / blog feeds | Plugin → direct RSS HTTP fetch | Build: plugin |
| Monitor brand mentions on X/Twitter | Plugin → official X API v2 | Build: plugin |
| Weather for seasonal planning | Plugin → Open-Meteo API (free, no auth) | Build: plugin |

**Content Creation** — all via official APIs

| Capability | How | Method |
|---|---|---|
| Draft product descriptions | LLM + `web_search` (core) | OpenClaw core |
| Generate product / marketing images | Plugin → OpenAI Images API | Build: plugin |
| Voice briefings (TTS) | Plugin → ElevenLabs or OpenAI TTS API | Build: plugin |
| Transcribe owner voice notes | Plugin → OpenAI Whisper API | Build: plugin |

**Team & Operations** — official MCP servers where available

| Capability | How | Method |
|---|---|---|
| Discord notifications / embeds | OpenClaw built-in Discord (first-party channel) | Core channel |
| Slack notifications | Plugin → official Slack Web API | Build: plugin |
| Notion operations database | `mcporter` → `makenotion/notion-mcp-server` | MCP (official) |
| Trello task tracking | Plugin → official Trello REST API | Build: plugin |
| Email reports / alerts | Plugin → Resend or SendGrid API | Build: plugin |
| Post to X/Twitter | Plugin → official X API v2 (shared with monitoring) | Build: plugin |

**Commerce & Billing Integrations** — official MCP servers

| Capability | How | Method |
|---|---|---|
| Stripe payments / refund management | `mcporter` → Stripe official MCP server | MCP (official) |
| Klaviyo email marketing data | `mcporter` → Klaviyo MCP (verify vendor) or plugin | MCP or plugin |
| Shopify storefront queries | `mcporter` → Shopify Storefront MCP (official) | MCP (official) |

**Memory & Automation** — OpenClaw core + QMD backend

| Capability | How | Method |
|---|---|---|
| Remember owner preferences | QMD backend (`memory.backend = "qmd"`) — BM25+vector hybrid | OpenClaw core (config) |
| Temporal knowledge (facts that change) | Zep/Graphiti via `mcporter` (Phase 2) | MCP official |
| Schedule recurring tasks | `cron` (core) | OpenClaw core |
| Parallel research sub-tasks | `sessions_spawn` (core) | OpenClaw core |

*Memory deep-dive: [12 — Memory Architecture](./12-memory-architecture.md)*

**Documents**

| Capability | How | Method |
|---|---|---|
| Extract data from supplier PDFs | Plugin → PDF.js (pure JS, no subprocess) | Build: plugin |

### Security Constraints: Agent Tool Allowlist

The production agent config (see [09 §9](./09-security-and-access.md#9-hardening-checklist-for-production-saas))
is explicit about what the agent can and cannot access:

**Allowed:** `group:plugins`, `web_search`, `web_fetch`, `cron`, `memory`, `message`

**Denied:** `exec`, `spawn`, `shell`, `fs_write`, `fs_delete`, `fs_move`

CLI tools (Stripe CLI, GitHub CLI, etc.) can still be used — but only as
internals of a trusted plugin. The plugin calls `execFile` for one specific
command; the agent never touches exec. See [11 §C](./11-integration-strategy.md)
for the pattern.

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

Memory is a three-layer stack — see [doc 12](./12-memory-architecture.md) for the
full evaluation. Summary:

```
Layer 3 (Phase 2+): Temporal Knowledge — Zep/Graphiti
  Facts that change over time: inventory states, supplier changes,
  time-bounded promotions, strategic pivots. Tracks when facts become
  valid and when they are superseded.

Layer 2 (Phase 1): Semantic Memory — QMD (BM25+vector hybrid)
  Owner preferences, standing instructions, past decisions, business
  context. Hybrid full-text + vector search. Local, zero API cost.
  Temporal decay surfaces recent context over stale facts.

Layer 1 (Already built): Operational Store Data — Shopify plugin
  Live sales, inventory, products, orders via GraphQL. Not "memory"
  — structured data fetched on demand.
```

Memory categories stored in QMD:
- **Owner preferences** — communication style, alert thresholds, report schedule
- **Business profile** — target audience, product positioning, flagship products
- **Past decisions** — what was decided and why
- **Recurring patterns** — seasonal norms, operational rhythms

The agent injects relevant memory into every conversation automatically. The owner
never has to repeat themselves. After a week, the assistant knows their business.
Per-tenant isolation: each container has its own QMD index — no cross-tenant leakage.

---

## Cross-Vertical Platform Layers (Required)

Shopify is the first vertical, not the final architecture boundary. To support
additional verticals without rewriting core systems, the product needs these
shared platform layers:

1. **Durable workflow orchestration** — tenant provisioning, retries, webhook
   repair, billing lifecycle, and offboarding run as replay-safe workflows
   (not ad-hoc background jobs).
2. **Control plane state model** — canonical tenant record with explicit
   `desiredState` and `observedState`, plus operator-visible timelines.
3. **Data layer split by purpose**:
   - Postgres for system-of-record entities (tenants, plans, policy, workflow state)
   - Redis for ephemeral coordination (locks, rate limits, short-lived queues)
   - Object storage for artifacts (trace payloads, replay files, exports, evidence)
4. **Unified observability + evals** — OpenTelemetry traces/metrics/logs plus
   LLM eval datasets and regression checks in the same release workflow.
5. **Model provider abstraction** — route by policy and workload class
   (`fast`, `deep`, `tool-heavy`) so the platform is not pinned to one provider.

Without these layers, each new vertical increases operational complexity faster
than feature velocity.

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

## Beta Execution Model (Fast Build, Controlled Risk)

We will ship quickly with AI coding agents, but execution is constrained by
explicit gates and measurable outcomes.

Operating rules:

1. Gate order is fixed: trust foundation -> onboarding reliability -> PMF loop -> paid beta.
2. Exploration is allowed in beta, but only behind flags and with a defined hypothesis + metric.
3. If trust or onboarding gates are red, expansion features are deprioritized automatically.
4. Every exploratory feature must have an adopt/iterate/kill decision window.

Near-term architecture bets for scalable beta:

1. Control plane reconciliation for tenant lifecycle
2. Durable workflow engine for onboarding, billing, and repair paths
3. Event-first webhook pipeline with periodic reconciliation syncs
4. Centralized action policy tiers for all write-capable flows
5. Unified observability/evals pipeline and SLO/error-budget release discipline
6. Cost governor with per-tenant limits and degrade modes

Canonical execution governance is defined in:
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)

Use this vision doc for direction and scope; use [12](./12-execution-gates-beta-learning-ai-agents.md)
for weekly execution control and prioritization.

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
- [ ] Run G0/G1 go-no-go checks from [12](./12-execution-gates-beta-learning-ai-agents.md) before expanding feature scope
- [ ] Define and instrument core SLOs (provisioning, TTFV, freshness, alert delivery, webhook lag)
- [ ] Implement tenant lifecycle state machine + control plane reconciler
- [ ] Introduce durable workflow orchestration for provisioning, retries, and offboarding
- [ ] Introduce event-first webhook processing with reconciliation worker
- [ ] Implement centralized action policy tiers (`read_only`, `draft_only`, `approved_write`, `auto_write_limited`)
- [ ] Establish platform data layer split (Postgres system-of-record + Redis ephemeral + object storage artifacts)
- [ ] Add OpenTelemetry tracing/metrics/logs and eval regression checks to release gates
- [ ] Implement model-provider abstraction with policy-based routing (no single-provider lock-in)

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
