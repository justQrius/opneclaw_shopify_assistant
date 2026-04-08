# Product Surface Architecture: Channel Choice, Merchant-Zero Flow, and UX Doctrine

Date: 2026-04-07

## Purpose

This note records a second major direction shift, extending the custom-code
correction in [51](./51-operator-package-architecture-and-custom-code-correction.md)
with a product-surface architecture.

Where 51 answered "what should we build with" (configured agent + MCP, not
custom tools), this note answers:

- "what does the merchant actually experience?"
- "on which surface?"
- "what should the first 5 minutes feel like?"
- "how should the operator sound and behave at the UX surface?"

These are not background research questions. They change what we build, in
what order, and what the product architecture looks like at the surface level.

Read this alongside:
- [51 — Operator Package Architecture And Custom Code Correction](./51-operator-package-architecture-and-custom-code-correction.md)
- [45 — Open-Ended Agentic Surface And Emergent Routines](./45-open-ended-agentic-surface-and-emergent-routines.md)
- [05 — Full Product Vision](./05-full-product-vision.md)

## The Direction Shift

### From "channel as delivery pipe" to "channel IS the product"

The previous planning treated the messaging channel as a delivery mechanism —
where the agent's text output arrives. That framing is wrong for an
entrepreneur agentic operating system.

The channel is where the operator lives. The merchant wakes up, sees a
message on their phone, and responds. If rich interactions require opening a
separate web app, the merchant won't do it — the operator degrades to
text-in/text-out and the product feels like a chatbot, not a business partner.

**The channel must support:**
- rich artifacts rendered inline (dashboards, tables, charts)
- approval flows with interactive buttons (approve / reject / modify)
- generative UI for review packets and financial summaries
- voice for urgent or hands-free moments
- proactive push without restrictions
- persistent conversation and cross-session memory

### From "architecture first" to "merchant-zero experience first"

Before defining pack interfaces, trust boundary schemas, and revenue tiers,
we should design and build the actual merchant experience. The owner is
merchant zero. The product should be judged by the full merchant journey:

1. Land on the web app → understand what this is
2. Sign up → connect systems (Shopify, Google Workspace)
3. Deploy/provision → receive first working agent
4. Experience first value immediately

This means the next packet should be shaped around the merchant-zero flow,
not around internal architecture milestones.

## Two Product Surfaces

### Surface 1: The channel (where the operator lives)

This is the primary product surface. The merchant spends 95% of their time
here. It must support:

- Daily conversation with the operator
- Proactive morning briefs, alerts, and follow-ups
- Rich artifacts: dashboards, tables, charts, review packets
- Approval flows: approve/reject/modify with inline buttons
- Generative UI: the operator dynamically generates interactive views
- Voice: urgent alerts, hands-free conversations
- Human-like language: concise, situational, confident, businesslike

### Surface 2: The merchant web app (where the system is managed)

This is the control panel. The merchant comes here for configuration, not
daily interaction. It supports:

- Signup and onboarding flow
- Pack connection (Shopify, Google, Stripe, etc.)
- Trust boundary settings (read-only vs approval-gated per pack)
- Billing and account management
- Artifact archive (see things on a bigger screen when desired)
- Session transcripts and audit history
- Routine management (view, edit, revoke agent-created routines)

**The key design principle: rich interactions happen in the channel, not in
the web app.** The web app can serve as an archive and big-screen view, but
the primary interaction surface is the channel. If a feature requires the
merchant to leave the channel to use it, we should question whether the
channel surface is strong enough.

## Channel Capability Audit (April 2026)

Audited four channels across 10 dimensions. Full data below; summary first.

> **Sourcing note:** The ratings below are based on platform documentation and
> developer references available in April 2026 (Telegram Bot API docs, Discord
> Components V2 docs, Slack Block Kit + Canvas docs, WhatsApp Business Platform
> docs). Before treating these as settled doctrine for implementation planning,
> each dimension should be re-verified against live platform capabilities.
> Specific areas to verify with live testing: Telegram Mini Apps rendering
> performance under real bot traffic, Discord Components V2 interactive limits,
> Slack Canvas interactive element support, and WhatsApp Business API messaging
> window enforcement. The live substrate catalog requirement (research/51)
> applies here: capability claims should cite verified current documentation.

### Official Documentation Register

The table below is the minimum source set used for the channel comparison. It
is intentionally vendor-primary. If implementation work depends on a claim that
is not backed here, add the source before treating the claim as settled.

| Platform | Official source(s) reviewed | What they support in this note |
|---|---|---|
| **Telegram** | `https://core.telegram.org/bots/webapps`, `https://core.telegram.org/bots/api`, `https://core.telegram.org/bots/payments`, `https://core.telegram.org/bots/features#deep-linking` | Mini Apps/webview, inline keyboards and callbacks, payments, deep linking |
| **Discord** | `https://docs.discord.com/developers/components/overview`, `https://docs.discord.com/developers/components/reference`, `https://docs.discord.com/developers/change-log` | Components V2 layout/interactivity, message limits, no embedded arbitrary webview in normal bot messages |
| **Slack** | `https://api.slack.com/block-kit`, `https://api.slack.com/surfaces/tabs`, `https://api.slack.com/surfaces/canvases` | Block Kit interaction model, Home tab surface, Canvas capabilities and limitations |
| **WhatsApp** | `https://whatsapp.github.io/WhatsApp-Nodejs-SDK/`, Meta/WhatsApp Business Platform official docs for interactive messages, templates, and conversation windows | Cloud API operational model, interactive messaging, outbound/template constraints, conversation window rules |

### Verification Notes By Platform

- **Telegram**
  - Strongest documented support for in-channel rich UI because Mini Apps are
    full web apps embedded in Telegram.
  - Inline buttons, callback queries, payments, and deep links are directly
    documented in Telegram's bot platform docs.
- **Discord**
  - Richer than plain text because Components V2 supports structured layouts and
    interactivity.
  - Still not equivalent to Telegram Mini Apps for arbitrary embedded web UI in
    the normal message surface, so "channel is the product" is more constrained.
- **Slack**
  - Strong messaging and home-tab surfaces, but Canvas is not the same as a
    general embedded web app and currently has explicit interaction limits.
  - Slack remains strong for team/workspace operations, weaker for the
    entrepreneur-primary "operator in your pocket" surface.
- **WhatsApp**
  - Strong human habit channel, weak product-surface channel.
  - The main limiting factors remain template/conversation-window constraints
    and lack of an embedded rich webview surface comparable to Telegram Mini
    Apps.

### Summary Ratings (0-5 per dimension, 50 max)

| Dimension | Telegram | Discord | Slack | WhatsApp |
|---|---|---|---|---|
| **Artifacts** | 5 | 4 | 4 | 1 |
| **Generative UI** | 5 | 3 | 3 | 0 |
| **Approval UX** | 5 | 5 | 4 | 2 |
| **Review packets** | 5 | 4 | 4 | 2 |
| **Voice** | 3 | 4 | 1 | 2 |
| **Proactive push** | 5 | 5 | 4 | 2 |
| **Memory continuity** | 5 | 4 | 5 | 1 |
| **Deep linking** | 5 | 3 | 4 | 1 |
| **Multimodal** | 5 | 4 | 3 | 3 |
| **Web app embedding** | 5 | 0 | 2 | 0 |
| **TOTAL** | **48** | **36** | **34** | **14** |

### Why Telegram Wins

**Mini Apps are the crown jewel.** A full HTML/CSS/JS webview embedded
natively in the chat. Anything a web app can render, Telegram can render
inline. This is what makes "the channel IS the product" technically
feasible.

Additional Telegram advantages:

- **Suggested Posts API**: native approve/decline methods — an approval UX
  primitive built into the platform
- **Styled buttons**: success (green), danger (red), primary (blue) with
  callback queries and full payload routing
- **Checklists**: native checklist types for multi-step workflows
- **Cloud Storage + Device Storage**: persistent cross-session state inside
  the Mini App
- **Payments**: Telegram Stars, Google Pay, Apple Pay, subscriptions.
  Revenue gating can live in the channel
- **Zero onboarding friction**: create a bot in 30 seconds via @BotFather.
  No app store review, no BSP, no per-message fees
- **Unrestricted proactive push**: no template approval, no 24-hour window
  like WhatsApp. The operator can message the merchant anytime
- **Homescreen shortcuts**: PWA-like experience from the Mini App
- **Biometric authentication**: for trust-boundary-sensitive operations
- **Deep linking**: `t.me/bot?start=PAYLOAD` and `t.me/bot/appname` for
  Mini App direct links

### Why Not The Others

**Discord (36/50)**: Components V2 is powerful but declarative — you compose
rich layouts within Discord's component model, not arbitrary UI. No embedded
webview. Strong voice channels. Good for team-oriented use cases, but solo
entrepreneurs are less likely to live in Discord.

**Slack (34/50)**: Block Kit + Home Tab + Canvas is rich, but Canvas does
not support interactive elements. No embedded web app. Per-seat costs for
advanced features. Workspace-centric model doesn't match solo entrepreneur
persona. Better for established businesses already on Slack.

**WhatsApp (14/50)**: Text-in/text-out with stub buttons. 24-hour messaging
window. Template approval required for outbound. No webview. No structured
cards. No generative UI. Suitable only as a notification channel for
merchants who prefer WhatsApp reach.

### Emerging Channels (Watch, Don't Ship)

- **RCS for Business**: Webviews reached GA April 2025. Rich cards improving.
  But consumer-initiated conversations not yet supported, carrier-dependent.
  Monitor for 2027.
- **Apple Messages for Business**: List Pickers, Forms, Apple Pay, iMessage
  Apps are compelling. Apple ecosystem only. Requires MSP. Worth future
  integration for Apple-heavy markets.

## Product Surface Architecture

```
┌─────────────────────────────────────────────────┐
│                 MERCHANT WEB APP                  │
│  Signup · Onboarding · Pack Connection           │
│  Trust Boundaries · Billing · Audit History      │
│  Artifact Archive · Routine Management           │
└────────────────────┬────────────────────────────┘
                     │
                     │  configures & manages
                     │
┌────────────────────▼────────────────────────────┐
│              TELEGRAM (PRIMARY)                   │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │  Mini App (HTML/CSS/JS webview)             │ │
│  │  Dashboards · Charts · Review Packets       │ │
│  │  Approval Workflows · Generative UI         │ │
│  │  Financial Summaries · Inventory Reports    │ │
│  │  Payments · Subscriptions                   │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │  Bot API (message-driven)                   │ │
│  │  Inline Keyboards · Callback Queries         │ │
│  │  Proactive Briefs · Alerts · Follow-ups      │ │
│  │  Deep Links · Suggested Posts · Checklists   │ │
│  │  Voice Messages · Rich Formatting            │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
└───────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────┐
│           SECONDARY / COMPLEMENTARY CHANNELS        │
│                                                     │
│  OpenClaw Canvas — richer desktop visualizations    │
│  Voice Calls — urgent alerts, hands-free moments   │
│  WhatsApp — notification-only push channel          │
│  Discord — team/workspace variant                   │
└─────────────────────────────────────────────────────┘
```

## Merchant-Zero End-to-End Flow

The owner is merchant zero. The product should be judged by the full journey:

### Signup
- Land on the web app
- Understand what the product is (entrepreneur agentic operating system)
- Create account (email + password or OAuth)
- Select plan (Starter default)

### Connect Systems
- Connect Shopify (OAuth or token — our primary vertical)
- Connect Google Workspace (official MCP or native gog skill)
- Optionally connect more packs later (Stripe, QuickBooks, etc.)

### Deploy / Provision
- Backend provisions the agent instance with connected packs
- Agent receives system prompt (entrepreneur operator personality)
- Agent receives pack-specific prompt fragments and trust rules
- Agent connects to the merchant's Telegram via bot

### First Live Experience (the critical 5 minutes)
- Merchant receives first message from the operator on Telegram
- Operator introduces itself naturally, not robotically
- Operator proactively delivers something useful immediately:
  - a morning brief (if Shopify is connected: store status, alerts, overnight orders)
  - or a "here's what I can see" summary of connected systems
  - or a "what should I care about today?" prompt
- Merchant can respond naturally — the conversation is open-ended
- Rich interactions available from the start: inline brief card with
  drill-down buttons, Mini App for deeper views

### Ongoing
- Operator proactively pushes briefs, alerts, follow-ups
- Merchant responds or asks arbitrary questions
- Operator uses all connected substrate dynamically
- Repeated behavior becomes routines over time
- New packs connectable from the web app

## Human-Like Operator Experience

### The Operator Is Not An AI Assistant

The system prompt and UX writing are core product work. The operator should
feel like a business partner who is available 24/7, not like an AI chatbot.

**Do not:**
- say "as an AI" or "I'd be happy to help"
- use robotic instruction-following language
- use obvious tool-call language ("I will now query your Shopify store")
- default to bullet-point formatting when a human wouldn't
- over-explain or add unnecessary qualifiers
- use generic hedging language ("it seems like", "you might want to")

**Do:**
- be concise and direct
- be situational — adjust tone based on urgency and context
- be confident without pretending — state what you know, flag what you
  don't, and don't hedge when the data is clear
- be businesslike, natural, and human
- use the merchant's name after onboarding
- reference past conversations and decisions (memory makes this personal)
- be proactive — push information, don't just wait for queries

### Language Examples

**Bad (AI assistant):**
> "I'd be happy to help you with that! Let me query your Shopify store to
> retrieve the latest sales data. Here's what I found:
> - Total sales: $4,821
> - Orders: 23
> - Best seller: Vintage Logo Hoodie
> Is there anything else I can help you with?"

**Good (business partner):**
> "Overnight: 23 orders, $4,821. Hoodie still leading. Blue Cap - Large is
> down to 3 units — want me to draft the reorder?"

The difference: concise, no ceremony, action-oriented, human.

## Implications For WP-047

The existing WP-047 scope (custom code audit, system prompt, pack interface,
trust boundaries, revenue gating) remains valid but must be reshaped around
the merchant-zero flow:

1. The system prompt design (M1) must include the human-like operator
   personality, not just capability routing
2. The pack interface (M2) must be proved inside Telegram, not just
   conceptually
3. A new milestone should cover the merchant-zero end-to-end flow
4. The Telegram Mini App surface should be a first-class deliverable, not
   deferred
5. The channel choice affects which native capabilities we use and how the
   system prompt instructs the agent

## Implications For Future Packets

After WP-047, the packet sequence should be driven by the merchant-zero
experience:

1. **Merchant web app** — signup, onboarding, pack connection, provisioning
2. **Telegram Mini App** — rich artifact rendering, approval workflows,
   generative UI
3. **Operator system prompt** — personality, proactive behavior, synthesis
   patterns, human-like language
4. **Deprecated tool retirement** — after native/MCP replacements are proven
5. **Voice interface** — voice calls for urgent alerts and hands-free moments
6. **Secondary channels** — WhatsApp notifications, Discord for teams

## Relation To Research 51

Doc 51 answered: "what should we build with?" — configured agent + MCP, not
custom tools.

This doc (52) answers: "what does the merchant experience, on which surface,
and how should it feel?"

Together they define:
- the implementation model (51: configured agent, not custom code)
- the product surface model (52: channel IS the product, Telegram primary)
- the merchant experience (52: merchant-zero flow, human-like operator)
- the architecture (52: Telegram Mini App + Bot API + merchant web app)

## Closing

The right product direction is:

> the merchant signs up, connects their systems, and immediately starts
> working with an operator that lives in their pocket — rich, proactive,
> human, and genuinely useful from the first message

The channel is not a delivery pipe. It is the product.
