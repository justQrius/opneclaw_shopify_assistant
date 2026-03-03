# Deployment Strategy: Fork vs. Plugin Architecture

*Decision context: how to ship a production SaaS built on OpenClaw with Shopify Assistant and a custom brand.*

---

## The Core Question

Do we fork OpenClaw's source code, or do we build purely on top of it via the plugin system?

The answer depends on what we actually need to change. The two are not mutually exclusive — you can fork AND use the plugin system. But a fork carries real ongoing cost, so the question is: which parts of OpenClaw do we need to modify, and which can the plugin system handle?

---

## What the Plugin System Handles (No Fork Needed)

The plugin architecture is designed for these use cases:

- **Custom tools** (e.g., `shopify.syncNow`, `shopify.query`) — fully handled by the plugin SDK
- **Per-tenant config** — `openclaw.json` generated from a template, injected at deploy time
- **Scheduled jobs** — `cron.add` / `cron.list` via the gateway WebSocket API (what we fixed in `cron.ts`)
- **Telegram/channel delivery** — configured in the plugin's `delivery` block
- **Data storage** — plugin manages its own state dir under `OPENCLAW_STATE_DIR`
- **Multi-tenant isolation** — each tenant gets their own gateway instance with isolated state (security implications: [09 § 6](./09-security-and-access.md#6-the-multi-tenancy-gap))

For a "white-box SaaS where we ship OpenClaw + Shopify plugin", this is:

```
FROM openclaw/openclaw:latest          ← upstream, unmodified
COPY extensions/shopify-assistant /app/extensions/
# openclaw.json stamped per tenant by provisioning service
```

No fork. Upstream security patches and new features come in for free by bumping the base image.

---

## What Requires a Fork

| Requirement | Fork Required? | Notes |
|---|---|---|
| Custom Shopify plugin tools | No | Plugin system handles this |
| Per-tenant config/provisioning | No | Provisioning service + template |
| Cron jobs (refresh, brief, alerts) | No | Gateway WebSocket API |
| **Rebranding / white-label** | **Yes** | UI, name, logo, domain all in core |
| Custom onboarding UI inside the app | Probably yes | Depends on what the plugin API exposes |
| Modified auth flow (e.g., your own login) | Yes | Core gateway code |
| New gateway-level features (e.g., new delivery channels) | Yes | Core code |
| Shopify App Store listing under your brand | Yes | App identity is in the core |

---

## Since We Want to Rebrand: A Fork Is Justified

Rebranding means changing:

- Product name, logo, and UI chrome
- Domain (`yourproduct.com` instead of `openclaw.ai`)
- Default system prompts / agent persona
- Possibly the Telegram bot identity (your bot token, your bot name)
- App Store listing identity if we pursue Shopify App Store

All of these live in the core, not the plugin layer. A fork is the right call.

---

## The Right Fork Strategy

Forking doesn't mean abandoning upstream. The goal is to stay as close to upstream as possible so you can pull in improvements without constant merge conflicts.

### Recommended: "Thin Fork" Pattern

```
upstream/openclaw  ←─────────── periodic merges ──────────────┐
       │                                                        │
       ▼                                                        │
  your-fork/                                                    │
  ├── (all upstream code, mostly untouched)                    │
  ├── branding/          ← your changes live here              │
  │   ├── theme/                                               │
  │   ├── assets/                                              │
  │   └── config/                                              │
  └── extensions/        ← your plugins                        │
      └── shopify-assistant/                                    │
```

**Principles:**
1. **Never modify upstream files in place** if you can override them. Keep your changes in clearly-marked directories (`branding/`, `extensions/`).
2. **Merge upstream regularly** (monthly or on security releases) — conflicts will be minimal if you followed #1. Security releases are especially important: OpenClaw's gateway auth, secrets resolution, and exec approval system all live in core.
3. **Your plugin stays in `extensions/`** as it is now — the fix we made (`callGatewayDirect`) means it's fully self-contained and fork-agnostic.
4. **Config injection stays in your provisioning service** — don't hardcode tenant data into the fork.

### What "Branding" Typically Touches

- `src/ui/` or equivalent — product name, logo, color scheme
- Default agent system prompt — persona, name, tone
- `package.json` name/description fields
- Docker image name and tags
- Any hardcoded `openclaw.ai` URLs → your domain
- Telegram bot name (this is actually independent — controlled by BotFather, not the code)

---

## Deployment Architecture with a Fork

```
┌──────────────────────────────────────────────────────┐
│  Your Infrastructure                                  │
│                                                       │
│  GitHub: your-org/your-product (fork of openclaw)    │
│  ├── CI builds Docker image: yourproduct:latest       │
│  │   └── Includes shopify-assistant extension        │
│  │                                                    │
│  └── Provisioning Service                            │
│      ├── OAuth callback → stores shpat_ token (enc.) │  ← 09 § 1
│      ├── Generates openclaw.json per tenant           │  ← 09 § 9
│      └── Spins up gateway container per tenant        │  ← 09 § 6
│                                                       │
│  Per-tenant container:                               │
│  ├── Image: yourproduct:latest (your fork)            │
│  ├── Env: SHOPIFY_ADMIN_TOKEN=shpat_...               │
│  ├── Env: OPENCLAW_STATE_DIR=/data/{tenantId}         │
│  └── Volume: /data/{tenantId} (persistent)            │
└──────────────────────────────────────────────────────┘
```

---

## Control Plane Separation (Best Practice)

Keep the tenant control plane outside the OpenClaw fork:

- Fork responsibilities: runtime engine, branding, default config template.
- Control plane responsibilities: tenant lifecycle state machine, provisioning
  reconciliation, health checks, and incident workflow.

Why:

1. Keeps upstream merges simpler (thin fork remains thin).
2. Prevents operational logic from being coupled to runtime code releases.
3. Allows independent iteration speed for onboarding/provisioning reliability.

Design note: model tenant state transitions explicitly (`oauth_verified`,
`billing_active`, `container_ready`, `healthy`) and reconcile desired vs observed
state continuously rather than one-shot provisioning scripts.

---

## Platform Layers to Keep Outside the Fork

Beyond tenant provisioning, treat these as shared platform services across all
verticals (not Shopify-specific logic):

1. **Workflow engine** (durable execution): handles long-running onboarding,
   retries, backoff, compensation steps, and offboarding.
2. **Control plane database**: canonical tenant, plan, state transition, and
   incident records (`desiredState` vs `observedState`).
3. **Observability/eval plane**: OpenTelemetry telemetry plus model/tool eval
   regressions tied to release gates.
4. **Shared policy engine**: action tier enforcement and approval checks reused
   by every plugin/vertical.

Why this split matters:

1. The fork stays thin and merge-friendly.
2. Operational behavior can evolve without runtime fork releases.
3. New vertical plugins can reuse the same reliability/security infrastructure.

---

## Immediate Next Steps (Before Full Fork)

You don't need to set up the fork before validating the product. Recommended sequence:

1. **Now**: Keep using the path-based plugin on your dev machine (current setup). The `cron.ts` fix means it's production-ready code.

2. **Beta (first 5–10 clients)**: Manually onboard using the SKILL.md flow. Validate product-market fit before investing in automation.

3. **When rebranding begins**: Fork OpenClaw, make branding changes in a clearly-isolated directory, confirm CI/Docker builds work, then start migrating the deployment to the fork.

4. **Provisioning automation**: Build the onboarding web app ([08-production-deployment.md](./08-production-deployment.md)) against the fork's Docker image.

5. **Platform baseline**: Add durable workflow orchestration, control-plane DB
   schema, and OTel/eval instrumentation before scaling to multi-vertical usage.

The plugin code (`extensions/shopify-assistant/`) can stay in this separate repo and be referenced from the fork, or moved into the fork's `extensions/` directory — either works.

---

## Security Considerations

The fork/plugin architecture has direct security implications — the thin-fork pattern
minimises the plugin trust surface because your changes stay in clearly-delimited
directories. See [09 — Security, Access, and Trust Model](./09-security-and-access.md)
for the full analysis, particularly:
- **§ 3** (Plugin Trust Model) — why isolating changes to `extensions/` matters
- **§ 6** (Multi-Tenancy Gap) — why one container per tenant is the right model
- **§ 9** (Hardening Checklist) — what the generated `openclaw.json` must include

---

## Open Questions to Decide

- **Product name**: What do we call it? (Determines domain, Telegram bot name, UI chrome)
- **Shopify App Store**: Do we want a public listing, or direct-install only for now?
- **Agent persona**: Does the AI assistant have a name/personality beyond "your Shopify assistant"?
- **Other verticals**: The fork/plugin architecture scales to other store platforms (WooCommerce, etc.) — worth considering in the naming.
