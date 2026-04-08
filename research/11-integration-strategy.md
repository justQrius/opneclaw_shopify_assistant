# Integration Strategy: Official APIs, MCP Servers, and Reference Implementations

*Governs how every capability beyond the Shopify plugin gets built or connected.
The principle: prefer official, vendor-maintained integrations; where that is
not available, only use explicitly reviewed and trustworthy alternatives. No
unvetted community substrate should enter the agent's trust boundary by default.*

---

## The Core Principle

> **Before writing a line of code, search GitHub. Before choosing an integration
> method, verify it's vendor-maintained. Before giving the agent a tool, confirm
> it doesn't need exec.**

Three reasons this matters:

1. **Supply chain** — A community OpenClaw skill or unvetted MCP server runs
   inside our agent's process with full plugin trust. A compromised or poorly
   written skill can exfiltrate secrets, modify memory, or call arbitrary APIs.

2. **Maintenance** — Official vendor integrations are updated when APIs change.
   Community wrappers go stale silently and fail in production.

3. **Auditability** — Official integrations have known behavior. We can point to
   the vendor's documentation and changelog. Community code is a black box.

---

## Integration Method Hierarchy

Ranked from most preferred to least:

This hierarchy is intentionally aligned with the newer platform doctrine:
direct APIs and official MCP are preferred on the core trust path; CLI, shell,
and browser automation remain valid agent-native mechanisms but should sit behind
adapters, brokers, or isolated execution tiers rather than becoming raw agent authority.

### A. Official Vendor MCP Servers via mcporter

OpenClaw includes `mcporter` — a full MCP client CLI that connects to any MCP
server over HTTP or stdio, with OAuth support and TypeScript code generation.

```bash
mcporter list                              # see configured servers
mcporter call stripe.list_customers        # call a tool directly
mcporter auth notion                       # OAuth flow for Notion
mcporter emit-ts stripe --mode client      # generate typed client
```

When a vendor publishes an official MCP server, this is the preferred integration
path: vendor-maintained, follows the vendor's own auth and rate-limit patterns,
and automatically gets their updates.

**Verified official / trustworthy MCP servers for our use cases (updated April 2026):**

| Service | MCP Server | Vendor-Maintained? | Key Capabilities |
|---|---|---|---|
| **Google Workspace** | `@googleworkspace/cli` (`gws mcp`) | ✅ Google | Gmail, Calendar, Drive, Docs, Sheets, Slides, Chat |
| **Shopify Storefront** | `shopify.dev/docs/apps/build/storefront-mcp` | ✅ Shopify | Product search, cart, policies, order status |
| **Stripe** | `mcp.stripe.com` (remote) or `@stripe/mcp` (local) | ✅ Stripe | 23+ tools: payments, invoices, customers, refunds, disputes, balance |
| **QuickBooks** | `github.com/intuit/quickbooks-online-mcp-server` | ✅ Intuit | QBO accounting data, read/write |
| **Xero** | `github.com/XeroAPI/xero-mcp-server` | ✅ XeroAPI | Xero accounting API bridge |
| **HubSpot** | `developers.hubspot.com/mcp` | ✅ HubSpot | CRM: contacts, companies, deals, tickets (read-only) |
| **Salesforce** | Salesforce DX MCP Server | ✅ Salesforce | Full CRUD CRM records |
| **Notion** | `developers.notion.com/docs/mcp` (remote) or `@notionhq/notion-mcp-server` (local) | ✅ Notion | 22 tools: pages, databases, blocks, comments, full CRUD |
| **Slack** | Zencoder-maintained server (verify current stewardship before use) | ⚠️ Trusted/verify | Search, send messages, canvases |
| **Linear** | Official Linear MCP | ✅ Linear | Full issue/project management |
| **Asana** | `mcp.asana.com/v2/mcp` (remote) | ✅ Asana | Full Work Graph access |
| **Atlassian** | Rovo MCP Server (GA Feb 2026) | ✅ Atlassian | Jira + Confluence |
| **Klaviyo** | `developers.klaviyo.com/en/docs/klaviyo_mcp_server` | ✅ Klaviyo | Campaigns, flows, analytics |
| **GitHub** | `api.githubcopilot.com/mcp/` (remote) or Docker image | ✅ GitHub | Issues, PRs, repos, CI, security |

**Gaps requiring custom integration:**

| Service | Status | Notes |
|---|---|---|
| **Shopify Admin** | No official merchant-side MCP | Our custom plugin covers this. This is our moat. |
| **Shipping/Logistics** | No MCP servers | ShipStation, EasyPost, Shippo all lack MCP |
| **Discord** | No official MCP | Community implementations only |
| **Mailchimp** | No official MCP | Klaviyo is the better ecommerce bet |
| **Banking/Payroll** | No MCP | Gusto, Plaid, Mercury — none have MCP |

*Note (April 2026): The Shopify Storefront MCP serves shoppers, not merchants.
Shopify Admin MCP does not cover the merchant-operator use case. Our custom
Shopify plugin remains necessary and is justified as our primary vertical moat.
See research/51 for the full custom-code correction.*

This table is a live operating artifact, not background research. Packet
drafts, implementation plans, and reviews that rely on MCP/native substrate
should cite and update this catalog when integration status changes.

**How to add an MCP server to mcporter:**
```bash
mcporter config add <server-name> --url https://mcp.example.com
# or for stdio:
mcporter config add <server-name> --stdio "npx @vendor/mcp-server"
```

### A1. MCP Broker Policy (Required in Production)

Do not expose MCP servers directly to unrestricted agent calls. Add a broker
policy layer with:

1. Approved server allowlist
2. Approved tool allowlist per server
3. Per-tenant credentials only
4. Audit trail for every MCP invocation
5. Fast revoke path for compromised credentials or servers

Security linkage: [09 §13](./09-security-and-access.md#13-mcp-broker-and-authorization-boundary).

### B. Our Own Plugins Calling Official Vendor APIs Directly

Same pattern as `shopify-assistant`: a TypeScript plugin that imports the vendor's
official SDK or calls their REST/GraphQL API directly. We control the code, choose
exactly which operations to expose to the agent, and can add business logic
(e.g., "only allow read operations").

Use this when:
- No official MCP server exists for the service
- The integration needs custom business logic (filtering, formatting, combining calls)
- The service requires write operations that need careful scope control

**Example pattern (same as shopify-assistant):**
```typescript
// plugins/klaviyo-plugin/src/campaigns.ts
export async function getCampaignMetrics(args: CampaignArgs, config: KlaviyoConfig) {
  const client = new KlaviyoAPI({ apiKey: config.apiKey });
  const data = await client.campaigns.getCampaignRecipientEstimation(args.campaignId);
  return formatForAgent(data);
}
```

### C. Official CLI Tools as Plugin Internals

Official vendor CLIs (Stripe CLI, GitHub CLI `gh`, Shopify CLI) are
well-tested, vendor-maintained, and often expose operations not yet in REST/GraphQL
APIs. They can be called from inside a plugin — the plugin has exec access to
specific whitelisted commands; the agent does not.

**The key distinction:**
```
❌ Agent has exec → agent can run anything (dangerous)
✅ Plugin has exec for one specific CLI command → plugin exposes only what it wants
```

**Example:**
```typescript
// Inside a plugin (trusted code — not agent-facing)
import { execFile } from "child_process";

async function stripeBalance(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("stripe", ["balance", "retrieve", "--format=json"],
      { env: { ...process.env } },
      (err, stdout) => err ? reject(err) : resolve(stdout)
    );
  });
}
```

The agent calls `plugin.stripeBalance()` — it never touches exec.

**Official CLIs worth wrapping this way:**
| CLI | Vendor | What it enables |
|---|---|---|
| `stripe` | Stripe | Balance, payout, dispute management |
| `gh` | GitHub | Issues, PRs, repo ops |
| `shopify` | Shopify | App deployment, theme, CLI-only admin ops |

### D. OpenClaw Core Infrastructure (Always Fine)

These are OpenClaw's own first-party tools — not third-party integrations at all:

| Tool | Use |
|---|---|
| `web_search` | Search the web (Brave/Perplexity) |
| `web_fetch` | Fetch any URL |
| `cron` | Schedule recurring tasks |
| `memory` | Persistent cross-session memory |
| `message` | Deliver messages to the owner's channel |
| `sessions_spawn` | Spawn sub-agents for parallel tasks |

No vetting needed — these are maintained by OpenClaw directly.

---

## Model Provider Abstraction (Cross-Vertical Requirement)

Integrations should not hard-bind the product to a single model provider.

Required pattern:

1. Define workload classes (`fast`, `deep`, `tool-heavy`, `batch`).
2. Map each class to an ordered provider/model policy (primary + fallback).
3. Keep provider-specific SDK logic behind adapters, not inside business flows.
4. Emit normalized telemetry per model call (latency, token/cost, failure type).

This lets us optimize quality/cost and switch providers per vertical without
rewriting plugins.

---

## GitHub First: Reference Implementations

> **Always search GitHub before building. Adapt > copy > build from scratch.**

There is almost always a reference implementation to learn from. The time saved
finding a solid starting point vastly outweighs the cost of a 10-minute GitHub
search.

### Key repos to check before building anything

**Shopify-specific:**
| Repo | What it is |
|---|---|
| [`Shopify/shop-chat-agent`](https://github.com/Shopify/shop-chat-agent) | Official Shopify reference: storefront AI chat agent with MCP tools, product search, cart, checkout |
| [`Shopify/reasonableai`](https://github.com/Shopify/reasonableai) | Shopify's own auditable generative AI framework — good patterns for safe AI in ecommerce |

**MCP servers & tools:**
| Repo | What it is |
|---|---|
| [`modelcontextprotocol/servers`](https://github.com/modelcontextprotocol/servers) | Official MCP reference implementations (fetch, filesystem, git, memory, time) |
| [`ever-works/awesome-mcp-servers`](https://github.com/ever-works/awesome-mcp-servers) | Curated list — search here for the service you need |
| [`makenotion/notion-mcp-server`](https://github.com/makenotion/notion-mcp-server) | Official Notion MCP server |
| [`github/github-mcp-server`](https://github.com/github/github-mcp-server) | Official GitHub MCP server |

**Search strategy:**
```
Before building a Klaviyo integration:
  GitHub search: "klaviyo mcp server" → check if vendor-maintained
  GitHub search: "klaviyo shopify agent" → reference implementations
  GitHub search: "klaviyo node client" → official SDK to wrap

Before building any new plugin:
  1. Is there an official vendor MCP server? → use mcporter
  2. Is there a reference implementation? → adapt it
  3. Is there an official SDK? → wrap it as a plugin
  4. Only then: build from scratch against the raw API
```

---

## What's Off the Table

| Integration type | Why |
|---|---|
| Community OpenClaw skills (`himalaya`, `nano-pdf`, `xurl`, etc.) | Unreviewed code in our agent's trust boundary; wraps unvetted CLIs |
| Community MCP servers (not vendor-published) | Unknown maintainer, no accountability, may exfiltrate data |
| Direct agent `exec` access | Agent can run anything on the host — covered in [09 §5](./09-security-and-access.md) |
| Third-party npm packages in plugins without review | Supply chain risk — pin versions, audit before adding |
| OpenClaw skills for services we haven't audited | Even if they "work," the code hasn't been reviewed for our threat model |

**The test for any new integration:**
> "If this integration were compromised or buggy, what's the worst it could do?"
>
> - Access to the Shopify token? → scoped by what the plugin exposes
> - Access to other tenants' data? → per-tenant container isolation prevents this
> - Ability to run shell commands? → only if agent or plugin has exec, which we deny
> - Ability to call arbitrary external URLs? → only via `web_fetch`, which we allow deliberately

---

## Capability Map: Integration Method for Each Feature

This is the definitive reference for how each planned capability gets integrated.
Update this when a new integration is added or a method changes.

### Already Built

| Capability | Integration Method | Status |
|---|---|---|
| Shopify data (sales, inventory, products) | Our plugin (`shopify-assistant`) → Shopify GraphQL Admin API | ✅ Production |

### Market & Competitive Intelligence

| Capability | Integration Method | Notes |
|---|---|---|
| Web search | OpenClaw core `web_search` | No change needed |
| Monitor competitor prices/pages | OpenClaw core `web_fetch` + `cron` | No change needed |
| Summarize competitor content | OpenClaw core `web_search` + LLM | No change needed |
| Monitor RSS/blog feeds | Plugin → direct HTTP fetch of RSS XML | Simpler than `blogwatcher`; no CLI dep |
| Monitor X/Twitter mentions | Plugin → official X API v2 | Official SDK: `twitter-api-v2` |
| Weather for seasonal planning | Plugin → Open-Meteo (free, no key) or wttr.in | Open-Meteo has no auth requirement |

### Content Creation

| Capability | Integration Method | Notes |
|---|---|---|
| Draft product descriptions | LLM + `web_search` (core) | No new integration needed |
| Generate product/marketing images | Plugin → OpenAI Images API (official) | `openai` SDK |
| Voice briefings (TTS) | Plugin → ElevenLabs API (official) OR OpenAI TTS | Official APIs, no CLI |
| Transcribe owner voice notes | Plugin → OpenAI Whisper API (official) | API variant only, no local model |

### Team & Operations

| Capability | Integration Method | Notes |
|---|---|---|
| Discord notifications/embeds | OpenClaw built-in Discord channel (first-party) | Already configured as delivery channel |
| Slack notifications | Plugin → official Slack Web API (`@slack/web-api`) | No official Slack MCP yet |
| Notion operations database | `mcporter` → `makenotion/notion-mcp-server` (official) | Vendor-maintained MCP |
| Trello task tracking | Plugin → official Trello REST API | Simple REST API, no MCP server |
| Email reports/alerts | Plugin → Resend or SendGrid official API | No CLI; pure API integration |
| Post to X/Twitter | Plugin → official X API v2 | Same plugin as monitoring |

### Commerce & Billing

| Capability | Integration Method | Notes |
|---|---|---|
| Stripe payments/refunds (admin) | `mcporter` → Stripe official MCP server | Vendor-maintained |
| Klaviyo email marketing | `mcporter` → Klaviyo MCP server (verify vendor) OR plugin → official API | Verify MCP ownership |
| Shopify storefront queries | `mcporter` → Shopify Storefront MCP (official) | Separate from our Admin API plugin |

### Memory & Automation

| Capability | Integration Method | Notes |
|---|---|---|
| Persistent memory | OpenClaw core `memory-core` | No change |
| Scheduled tasks | OpenClaw core `cron` | No change |
| Parallel sub-tasks | OpenClaw core `sessions_spawn` | No change |

### Documents

| Capability | Integration Method | Notes |
|---|---|---|
| PDF extraction | Plugin → PDF.js (pure JS, no CLI) or AWS Textract API | No subprocess needed |

---

## Adding a New Integration: Decision Checklist

When someone proposes a new capability, run through this:

```
1. Is there an official vendor MCP server?
   Yes → use mcporter (Method A)
   No  → continue

2. Is there a reference implementation on GitHub?
   Yes → review it; adapt if vendor-maintained or quality is high
   No  → continue

3. Does the vendor have an official SDK or REST/GraphQL API?
   Yes → build a plugin wrapping it (Method B)
   No  → continue

4. Does the vendor have an official CLI tool?
   Yes → plugin wraps it internally with execFile (Method C)
   No  → evaluate whether the integration is worth building at all

5. Does this integration hard-code a single model provider?
   Yes → add provider adapter and routing policy before rollout
   No  → continue

At each step: does this require exec at the agent level?
   Yes → reject or restructure (exec must stay inside plugin code, never agent-facing)
```

---

## Beta Exploration Guardrails for New Integrations

Fast AI-agent implementation is encouraged during beta, but new integrations
must remain controlled:

1. Every integration experiment needs a written hypothesis and one primary metric.
2. Roll out to a limited beta cohort first (flagged rollout), not all tenants.
3. Keep agent tool surface unchanged unless explicitly approved by security review.
4. Prefer read-only integration mode first; add writes only after proven value.
5. Any experiment that requires agent-level `exec` is rejected by default.
6. MCP experiments must pass broker policy review (`server/tool allowlists`) before rollout.
7. New integrations must emit traceable telemetry and eval evidence before broad rollout.

If trust/onboarding gates are red, pause integration expansion and close those
gaps first. See [12](./12-execution-gates-beta-learning-ai-agents.md).

---

## References

- [05 — Full Product Vision](./05-full-product-vision.md) — capability map by tier
- [09 §5 — Exec Access](./09-security-and-access.md) — why agent exec is denied
- [09 §9 — Hardening Checklist](./09-security-and-access.md#9-hardening-checklist-for-production-saas) — production config
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md) — beta execution control
- [mcporter SKILL.md](../reference/openclaw/skills/mcporter/SKILL.md) — mcporter CLI reference
- [Shopify Storefront MCP](https://shopify.dev/docs/apps/build/storefront-mcp) — official docs
- [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) — official MCP reference implementations
- [MCP authorization spec](https://modelcontextprotocol.io/specification/2025-03-26/basic/authorization) — auth boundary guidance
- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) — production hardening
- [Shopify/shop-chat-agent](https://github.com/Shopify/shop-chat-agent) — Shopify's reference AI agent
