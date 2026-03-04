# Production Deployment Guide

This document covers what is required to take the Shopify Assistant from a developer
self-setup to a production SaaS service where non-technical Shopify store owners
can onboard themselves in minutes.

---

## Current State vs. Production Target

| | Current (Developer Setup) | Production Target |
|---|---|---|
| Token acquisition | Manual OAuth via browser + curl | "Connect Shopify" button — automatic |
| Agent configuration | Manual edits to openclaw.json | Auto-provisioned per tenant |
| Tool allowlist | Manual `group:plugins` entry | Bundled in deployment template |
| Client skill level required | Developer | Any Shopify store owner |
| Time to first value | 30–60 min | Under 5 min |

---

## Production Onboarding Flow (Target)

This is what the client experience should look like:

```
1. Client visits your website → signs up → enters their store URL
   (e.g. cleveruseful.myshopify.com)

2. Client clicks "Connect Shopify"
   → Redirected to Shopify's standard OAuth permission screen
   → Sees plain-English list of what your app will access
     (orders, products, inventory — no technical jargon)
   → Clicks "Install app" (one click, familiar Shopify UI)

3. Shopify redirects back to your callback URL with a code
   → Your backend exchanges the code for an access token (shpat_...)
   → Token stored securely per-tenant, never shown to client
     (storage model: [09 § 1](./09-security-and-access.md#1-the-agents-access-to-secrets) — SecretRef via env injection)

4. Agent auto-provisioned and deployed for the client
   → openclaw.json generated from template with their store domain + token
   → group:plugins already in tools.allow in the template
   → Cron jobs installed automatically

5. Client receives Telegram message:
   "Your Shopify Assistant is ready! Your store cleveruseful is connected.
    Ask me anything about your sales, inventory, or top products."
```

No curl commands. No dev dashboards. No token copying.

---

## What Needs to Be Built

### 1. Onboarding Web App

A minimal web service with these endpoints:

```
GET  /connect                  → Shows "Enter your store URL" form
GET  /connect/shopify?shop=... → Builds OAuth URL, redirects to Shopify
GET  /callback                 → Receives code from Shopify, exchanges for token,
                                  triggers agent provisioning
GET  /status/:tenantId         → Shows connection status (connected / error)
```

The OAuth URL your backend constructs:
```
https://{shop}.myshopify.com/admin/oauth/authorize
  ?client_id={CLIENT_ID}
  &scope=read_orders,read_products,read_inventory,read_customers
  &redirect_uri=https://yourservice.com/callback
  &state={random_csrf_token}
  &grant_options[]=offline
```

`grant_options[]=offline` is critical — it gives a permanent token that doesn't
expire. Without it you get an online token tied to the user's session.

The token exchange your backend does (same curl we did manually, but automated):
```
POST https://{shop}.myshopify.com/admin/oauth/access_token
{ client_id, client_secret, code }
→ { access_token: "shpat_...", scope: "..." }
```

Your Shopify app credentials (already created in dev.shopify.com):
- Client ID: `45312e2a6e2d2b067dbeb0a2ddf5e17e`
- Client Secret: in your `.env` as `shpss_...`

> **Security:** Validate the `hmac` parameter on the callback to verify the request
> genuinely came from Shopify before exchanging the code. Shopify documents this
> verification process in their OAuth guide. This is the same HMAC pattern used
> for webhook signature verification (see [09 § 7](./09-security-and-access.md#7-hooks-and-prompt-injection)).

### 2. Agent Provisioning Service

When a callback succeeds, your backend needs to:

1. Store the token securely (encrypted at rest, per-tenant — see [09 § 9](./09-security-and-access.md#9-hardening-checklist-for-production-saas) for the full checklist)
2. Generate an `openclaw.json` from a template for this tenant:

```json
{
  "plugins": {
    "allow": ["shopify-assistant", "telegram", "discord"],
    "load": { "paths": ["/app/extensions/shopify-assistant"] },
    "entries": {
      "shopify-assistant": {
        "enabled": true,
        "config": {
          "storeDomain": "{shop}.myshopify.com",
          "adminApiToken": { "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" },  // SecretRef — see 09 § 1
          "delivery": { "channel": "{client_channel}", "to": "{client_chat_id}" },
          "timezone": "{client_timezone}",
          "refresh": { "everyHours": 6 },
          "brief": { "atLocalTime": "09:00" },
          "alerts": { "enabled": true, "lowStockThreshold": 5 }
        }
      }
    }
  },
  "tools": {
    "profile": "full",
    "allow": [
      "group:plugins",
      "cron", "web_search", "web_fetch", "message"
      // Production: do NOT include exec, spawn, shell, fs_write, fs_delete
      // Full hardening checklist: see 09 § 9
    ]
  }
}
```

3. Spin up an OpenClaw gateway instance for this tenant (Docker container or
   process with isolated `OPENCLAW_STATE_DIR`)
4. Inject `SHOPIFY_ADMIN_TOKEN=shpat_...` into that instance's environment
5. Inject `SHOPIFY_WEBHOOK_SECRET=shpss_...` (the Shopify app client secret)
   into that instance's environment for webhook HMAC verification
6. Send the client a Telegram message confirming they're connected

### 3. Token Refresh / Rotation Handling

Shopify offline tokens (`shpat_`) don't expire under normal use, but can be
invalidated if:
- Store owner manually revokes the app from their Shopify admin
- You rotate the app's client secret in dev.shopify.com
- The app is uninstalled from the store

Your service should listen for the `app/uninstalled` Shopify webhook and:
1. Mark the tenant's token as revoked
2. Stop their agent
3. Notify them to reconnect

### 4. Webhook Ingress and Secret Wiring (Critical)

Two recurring failure modes in production-like testing:

1. **Endpoint not publicly reachable** (for example Tailscale `tailnet only`)
   causes Shopify delivery failures (often HTTP 503 in Shopify admin) before
   requests reach the gateway.
2. **Wrong webhook secret** (random value instead of app client secret) causes
   HTTP 401 signature failures even when network ingress is healthy.

Required production rules:

- Webhook callback URL must be publicly reachable over HTTPS.
- Restrict public ingress to webhook path(s) only (`/webhooks/shopify`).
- `SHOPIFY_WEBHOOK_SECRET` must map to the Shopify app client secret (`shpss_...`).
- Keep replay/idempotency enabled and monitor delivery retries in Shopify admin.

Operational testing pattern:

1. Temporarily enable public ingress for validation.
2. Verify delivery with a real Shopify event.
3. Lock ingress back down if running private-only outside production.

---

## Deployment Architecture (Cloud)

Each tenant gets an isolated agent instance. Recommended approach:

```
┌─────────────────────────────────────────────────┐
│  Your Service                                   │
│                                                 │
│  ┌────────────┐    ┌──────────────────────────┐ │
│  │ Onboarding │    │  Tenant Manager          │ │
│  │ Web App    │───▶│  - Provision agents      │ │
│  │ (Node/Next)│    │  - Store tokens (KMS)    │ │
│  └────────────┘    │  - Monitor health        │ │
│                    └──────────┬───────────────┘ │
│                               │ spawn per tenant │
│              ┌────────────────┼──────────────┐  │
│              ▼                ▼              ▼   │
│         ┌────────┐      ┌────────┐     ┌──────┐ │
│         │Tenant A│      │Tenant B│     │  ... │ │
│         │gateway │      │gateway │     │      │ │
│         └────────┘      └────────┘     └──────┘ │
└─────────────────────────────────────────────────┘
```

Each OpenClaw gateway instance runs with:
- Its own `OPENCLAW_STATE_DIR` (isolated data, sessions, memory)
- Its own `SHOPIFY_ADMIN_TOKEN` env var (never shared across tenants)
- Its own Telegram bot token (or shared bot with per-tenant routing)
- The shopify-assistant plugin loaded from a shared read-only mount

This isolation model is the direct answer to OpenClaw's single-tenant design
(see [09 § 6 — The Multi-Tenancy Gap](./09-security-and-access.md#6-the-multi-tenancy-gap)).

Cloud options (roughly in order of operational simplicity):

| Platform | Fit | Notes |
|---|---|---|
| **Railway** | Good | Easy per-tenant env vars, persistent volumes, simple pricing |
| **Fly.io** | Good | Per-tenant Machines API, fast spin-up, good volume support |
| **Render** | Moderate | Less flexible for dynamic provisioning |
| **AWS ECS / GCP Cloud Run** | Full control | More setup, but scales to thousands of tenants |
| **Docker on VPS** | Simple start | Fine for first 10–50 tenants, manual scaling |

---

## Platform Baseline for Multi-Vertical Scale

Shopify is the first vertical; production infrastructure should be vertical-agnostic.

Shared platform services:

1. **Workflow engine** for durable onboarding/provisioning/billing/offboarding flows.
2. **Control plane API + DB** for tenant lifecycle, desired/observed state, and incident timelines.
3. **Queue + DLQ + replay tooling** for webhook/event durability and repair workflows.
4. **Observability/evals pipeline** for OTel telemetry and model/tool regression checks.

Recommended baseline data split:

- Postgres: system-of-record entities, workflow state, audit timeline.
- Redis: locks, idempotency windows, rate limits, short-lived queue metadata.
- Object storage: replay payloads, exported reports, eval artifacts.

---

## Reliability Model: SLOs, SLIs, and Error Budgets

Production quality should be measured, not inferred.

Initial SLI/SLO set:

| SLI | Target SLO | Notes |
|---|---|---|
| Tenant provisioning success rate | >= 99% weekly | Includes container ready + cron installed |
| Time to first value (TTFV) | p50 < 10 min, p90 < 20 min | OAuth start to first usable insight |
| Snapshot freshness compliance | >= 95% tenants within refresh window | Derived from `meta.asOf` |
| Alert delivery success | >= 99% attempted alerts delivered | Per configured channel |
| Webhook processing latency | p95 < 120s | Ingest to processed state |
| Critical tool success rate | >= 99% | `syncNow`, `dailyBrief`, `evaluateAlerts`, `query` |
| Workflow completion success | >= 99% | Provision/offboard/billing workflows finish without operator intervention |
| Workflow stuck-run rate | < 0.5% | Runs exceeding max expected duration |
| Trace coverage | >= 95% critical paths | Provisioning, webhook handling, tool execution have end-to-end trace IDs |
| Eval regression pass rate | 100% required suite | Blocking suite for policy + adversarial + contract checks |

Error-budget policy:

1. If any trust/onboarding SLO breaches budget, exploratory feature rollout pauses.
2. Recovery work takes priority over net-new capabilities.
3. Resume exploration only after two consecutive green checks.

---

## Webhook and Reconciliation Best Practice

Use both real-time events and periodic reconciliation.

Recommended pattern:

1. Webhooks for fast updates.
2. Idempotent event processing with dedupe keys.
3. Daily/periodic reconciliation sync against Shopify source-of-truth.
4. Dead-letter queue for failed events with replay tooling.

This avoids silent drift from missed or delayed webhook delivery.

---

## Observability and Eval Release Gate

Before rolling a feature from beta cohort to all tenants:

1. Reliability gate passes (SLOs in this document are green).
2. Required eval suites pass (policy, adversarial, replay/idempotency, contract).
3. Trace coverage for the changed path is confirmed.
4. Rollback runbook exists and is tested.

This keeps fast AI-agent delivery compatible with production reliability.

---

## Distribution: Direct Install (Chosen Path)

We distribute via direct install — merchants visit your website, sign up, and
connect their store through the standard Shopify OAuth flow. No App Store listing.

**Why not the App Store:**
- App Store listing requires using Shopify's Billing API exclusively — no Stripe
- Shopify takes ~15–20% revenue share on every subscription charge
- App Review adds weeks of delay to each release
- At a premium price point ($99–299/month), the economics of 15–20% don't work
  unless App Store organic traffic materially exceeds your own acquisition channels

**From the merchant's perspective, the experience is identical** — they see the
same standard Shopify OAuth permission screen whether installing from the App Store
or via your website.

The App Store remains a future option if organic discovery there ever justifies
the tradeoffs. See [10 §9](./10-shopify-app-requirements.md#9-future-app-store-listing-deferred)
for what that transition would require. The full compliance analysis (OAuth,
billing architecture, UI requirements, operational checklist) is in
[10 — Shopify Integration Requirements](./10-shopify-app-requirements.md).

---

## What "No Technical Setup" Actually Means for the Client

After the "Connect Shopify" OAuth flow, the client needs to choose their preferred
channel and connect it so the agent knows where to send proactive messages
(daily brief, alerts, cron results). This can be streamlined:

**Onboarding question:** "Where would you like to receive your daily briefings and alerts?"
- Telegram → client messages your bot `/start`, bot captures their chat ID automatically
- WhatsApp → similar flow via WhatsApp bot
- Discord → client joins your server, bot captures their user/channel ID
- Slack → client installs your Slack app, bot captures their user ID

The captured `{ channel, chatId }` pair feeds directly into the provisioning service
as `delivery.channel` and `delivery.to` in the tenant's config.

Note: this is only for **proactive delivery**. The client can still have a conversation
with the agent on any channel OpenClaw has configured — the delivery setting only
controls where unsolicited messages (briefs, alerts) go.

End-to-end, the client flow becomes:
- Enter store URL → click Connect Shopify → choose channel → connect bot → done.

---

## Beta Delivery Protocol (AI-Agent Fast Iteration)

During beta, implementation speed can be high with AI coding agents. Deployment
discipline must still be explicit:

1. Keep trust and onboarding gates ahead of feature expansion (see [12](./12-execution-gates-beta-learning-ai-agents.md)).
2. Ship exploratory features only behind rollout guards for selected beta tenants.
3. Require a hypothesis and primary metric for every exploration change.
4. Ensure every experiment has a rollback path that does not require tenant data migration.
5. Record adopt/iterate/kill decisions weekly and feed them back into [05](./05-full-product-vision.md).

If G0 or G1 in [12](./12-execution-gates-beta-learning-ai-agents.md) is not green,
pause exploratory deployments and focus on reliability gaps.

---

## Immediate Next Steps (Before Cloud Deployment)

Before building the full provisioning service, validate the product with a
simpler setup:

1. **Closed beta:** Manually onboard first 5–10 clients using the developer
   setup flow documented in SKILL.md. Validate that the product works and
   clients find value before investing in automation.

2. **Build onboarding web app:** A single-page form that handles the OAuth flow
   and generates a ready-to-run `openclaw.json` for you to deploy manually.
   This removes the token pain for clients without requiring full automation.

3. **Automate provisioning:** Once you have a stable client template and cloud
   provider chosen, build the provisioning service.

4. **Instrument SLIs from day one:** Add telemetry for provisioning success,
   TTFV, snapshot freshness, webhook lag, and alert delivery before scaling beta.

5. **Add durable workflows before broad rollout:** Provisioning and offboarding
   should run through workflow state machines with replay, not one-shot workers.

6. **Add eval + trace gates before GA:** Enforce required eval suites and
   end-to-end tracing on all critical tenant flows.

The developer setup in SKILL.md remains relevant for self-hosting power users
even after the production service exists.
