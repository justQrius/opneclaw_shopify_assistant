# Operator Package Architecture And Custom Code Correction

Date: 2026-04-07

## Purpose

This note records a major product and architecture correction. It is the
deepest planning reset since the repo began.

The correction is grounded in a fresh audit of:

- the actual current capabilities of OpenClaw (v2026.3.3)
- the actual current capabilities of Hermes (v0.6.0+)
- the actual current MCP server ecosystem (April 2026)

The previous planning approach assumed the repo needed to build custom
operator layers (TypeScript tools) for cross-system synthesis, meeting prep,
inbox triage, finance prep, review packets, follow-ups, supplier coordination,
and memory. That assumption was directionally wrong.

Both runtimes are full agent operating systems. They already provide:

- cross-tool reasoning across all connected tools in a single conversation turn
- Google Workspace access (Gmail, Calendar, Drive, Docs, Sheets) via native skills
- persistent cross-session memory with semantic search
- full cron/scheduling with delivery routing
- 6-23 messaging channels
- browser automation
- web search and content extraction
- sub-agent delegation
- arbitrary MCP server connectivity
- proactive behavior primitives (heartbeat, standing orders, hooks)

The MCP ecosystem now provides official, vendor-maintained servers for:

- Google Workspace (official `@googleworkspace/cli` with MCP server mode)
- Stripe (23+ tools, full R/W, hosted at `mcp.stripe.com`)
- QuickBooks (official Intuit MCP, OAuth)
- Xero (official XeroAPI MCP, OAuth)
- HubSpot (official CRM MCP, read-only, OAuth 2.0)
- Salesforce (official DX MCP, full CRUD)
- Notion (official, 22 tools, full CRUD)
- Slack (official, search + send + canvases)
- Linear (official, full issue/project management)
- Asana (official remote MCP v2, OAuth)
- Atlassian/Jira/Confluence (official Rovo MCP, GA Feb 2026)
- Klaviyo (official, campaigns + flows + analytics)
- GitHub (official, full platform access)

The only major entrepreneur domain without an official MCP server is
**Shopify Admin** (merchant-side operations). Shopify's official MCP servers
are storefront-facing. Our custom Shopify plugin remains necessary and is our
primary vertical moat.

Other gaps: shipping/logistics (no MCP), banking/payroll (no MCP), tax (no MCP).

Read this alongside:

- [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md)
- [45 — Open-Ended Agentic Surface And Emergent Routines](./45-open-ended-agentic-surface-and-emergent-routines.md)
- [50 — Entrepreneur Capability Substrate Coverage Map](./50-merchant-capability-substrate-coverage-map.md)

## The Core Correction

The product is not a pile of custom tools. It is not even a pile of custom
synthesis layers. It is:

> a configured, opinionated agent instance with the right substrate connected,
> the right system prompt, and the right memory and trust boundaries

An agent with access to Google Workspace tools, Shopify tools, web search,
memory, and cron does not need custom "meeting prep" code or "inbox triage"
code or "finance prep" code. The agent IS the synthesis layer. You give it
tools and instructions, and it reasons across them. That is what agentic
systems do.

The repo has been building custom TypeScript orchestration for something the
LLM often does natively when given the right tools, runtime configuration,
trust policy, and system prompt.

## What We Actually Need To Build

| We Build | Why |
|---|---|
| Shopify Admin plugin | No official MCP exists. Already built. Our primary vertical moat. |
| System prompt / operator personality | This IS the product feel. No runtime provides this. |
| Pack manifest format | How packs declare tools, trust rules, and prompt fragments. |
| Onboarding and pack connection flow | Signup UX, OAuth orchestration, MCP server wiring. |
| Trust boundary configuration | Per-pack, per-tool read/write/approve policy. |
| Tenant lifecycle | Provisioning, billing, metering, offboarding. |
| Routine spec format (later) | Structured way for the agent to create durable routines. |

## What We Stop Building Custom Code For

| Stop Building | Use Instead |
|---|---|
| Inbox triage tools (`admin-tools.ts`) | System prompt instructions + native Gmail skill or MCP |
| Meeting prep tools (`admin-tools.ts`) | System prompt instructions + native Calendar + web search |
| Finance prep tools (`finance-tools.ts`) | System prompt instructions + Shopify plugin + accounting MCP |
| Review packet prep tools (`review-tools.ts`) | System prompt instructions + native Docs/Sheets/Drive |
| Follow-up tracking tools (`followup-tools.ts`) | System prompt instructions + native memory + cron |
| Supplier coordination tools (`supplier-tools.ts`) | System prompt instructions + native Gmail + Calendar + memory |
| Memory/preference tools (`memory-tools.ts`) | Native runtime memory (both runtimes have this) |

Six of eleven tool files in the Shopify plugin are now deprecated as long-term
live owner-surface layers. They should be archived out of the live surface
after verified native/MCP replacements are proven on the target runtime.
They should not receive standalone product-packet time, roadmap attention, or
further polish beyond what is strictly required to keep the current surface
safe until replacement is live.

The Shopify plugin should be thin and focused:

- store data sync and snapshots
- store state queries and alerts
- daily brief (Shopify-specific data)
- webhook receiver and validation
- cron job installation
- notification policy
- status reporting

Everything else should default to the agent reasoning across connected
substrate with good instructions, runtime configuration, and trust policy.

## Live Substrate Catalog Requirement

The repo needs a maintained catalog of official, vendor-maintained, or
otherwise explicitly trusted substrate:

- MCP servers
- native runtime skills
- official CLIs
- other verified agent-usable tools

This catalog is not optional background research. It must be woven into:

- packet drafting
- implementation planning
- review
- replacement/deprecation decisions

If a claimed official or trustworthy integration changes status, the catalog
must be updated before it is used as doctrine input.

## Product Package Model

### Layer 1: Core Operator (us, always)

This is the product. It is primarily configuration, not code:

- **System prompt**: The entrepreneur operator personality, behavior rules,
  proactive patterns, synthesis instructions
- **Trust boundary config**: What is read-only, what needs approval, what is
  auto-gated, per pack and per tool
- **Memory bootstrap**: Initial merchant profile schema, preference learning
  instructions, routine observation rules
- **Delivery config**: Channel setup, brief schedule, alert rules
- **Cron schedule**: Morning brief, end-of-day review, periodic sync jobs

### Layer 2: Capability Packs (MCP servers + native skills, configured not coded)

Each pack is:

1. An MCP server connection or native skill activation
2. A system prompt fragment that tells the agent how to use it for the
   entrepreneur
3. Trust boundary rules for that pack's tools

Example: Accounting Pack (QuickBooks):

- Connect: `mcporter config add quickbooks` with OAuth
- System prompt fragment: "You have access to the merchant's QuickBooks. When
  preparing financial reviews, cross-reference Shopify orders with QBO entries.
  Flag discrepancies. Never create or modify transactions without explicit
  approval."
- Trust: read-only by default, write requires approval

### Layer 3: Shopify Plugin (our one deep custom integration)

This stays. Shopify has no merchant Admin MCP. Our plugin provides store state
sync, alerts, briefs, inventory intelligence. This is our competitive moat.

### Layer 4: Agent-Authored Routines (later)

The agent observes repeated merchant behavior and proposes durable routines.
These are structured specs (trigger + data sources + synthesis template +
approval requirement), not code.

## Day-One Default Package

What every entrepreneur gets without connecting anything:

| Capability | Source | Custom Code? |
|---|---|---|
| Conversational business partner | System prompt | No |
| Web research and competitive intelligence | Native web_search + web_fetch | No |
| Document/PDF analysis | Native PDF tool | No |
| Task reminders and follow-ups | Native memory + cron | No |
| Morning brief (adapts to what is connected) | System prompt + cron | No |
| Delivery on chosen channel | Native channel support | No |
| Sub-agent delegation for research | Native sessions_spawn / delegate_task | No |

What they get after connecting during signup:

| Pack | Source | Custom Code? |
|---|---|---|
| Shopify / Commerce | Our Shopify plugin | Yes (already built) |
| Google Workspace | Official Google MCP or native gog/google-workspace skill | No |

What they connect after signup as needed:

| Pack | Source | Custom Code? |
|---|---|---|
| Stripe / Payments | Official Stripe MCP | No |
| QuickBooks / Xero | Official vendor MCP | No |
| HubSpot / CRM | Official HubSpot MCP | No |
| Notion / Knowledge | Official Notion MCP | No |
| Slack / Team comms | Official Slack MCP | No |
| Linear / Asana / Projects | Official vendor MCP | No |
| Klaviyo / Email marketing | Official Klaviyo MCP | No |
| GitHub / Dev | Official GitHub MCP | No |

## Revenue Gating Model

Gate on intelligence depth, not integration count:

| Tier | What It Is | Price Signal |
|---|---|---|
| Starter | Core operator + Shopify pack + 1 more pack + basic memory + 1 channel | $39-59/mo |
| Growth | Unlimited packs + deeper memory + proactive alerts + follow-ups + 2 channels | $99-149/mo |
| Pro | Everything + approval-gated actions + background agents + advanced research + durable routines | $199-299/mo |
| Enterprise | Everything + custom packs + SLA + team access | Custom |

Adding a pack costs us almost nothing (MCP server connection, not custom code),
so the marginal cost of higher tiers is primarily compute, not engineering.

## Repo-Owned vs External Substrate Split

### Build custom code when:

- It creates the core product intelligence (system prompt, personality, memory
  bootstrap, routine observation)
- It governs trust boundaries (approval model, authority tiers, per-pack policy)
- No official substrate exists and the merchant need is proven (Shopify Admin)
- It is tenant lifecycle and onboarding (provisioning, billing, pack connection)

### Use external substrate when:

- An official MCP server or runtime-native skill exists
- The integration is read-heavy (most of them are)
- The vendor maintains their own schema/auth changes
- Our value-add is synthesis on top (via system prompt), not the pipe itself

### Principled rule:

Custom code should concentrate on what is actually ours:

- the operator feel
- the trust model
- the onboarding experience
- the Shopify vertical moat
- the routine/memory evolution system

Everything else should be connected substrate that the agent reasons across
using system prompt instructions.

## Agent-Generated Extensions

The agent should eventually:

1. Create routine specs: trigger, data sources, synthesis pattern, approval rules
2. Suggest new pack connections: "I notice you mention Stripe a lot, want me to
   connect?"
3. Create custom brief templates: personalized to what this merchant cares about
4. Create custom alert rules: learned from observed patterns and preferences

The agent should NOT:

- Write TypeScript plugins or arbitrary code
- Install MCP servers without merchant approval
- Modify its own trust boundaries

The right model is a structured routine specification format, not code generation.
The agent configures and composes; it does not code.

## Runtime Audit Findings

### OpenClaw (v2026.3.3)

- 59 bundled skills + 6 extension skills
- Google Workspace via `gog` skill (Gmail, Calendar, Drive, Contacts, Sheets, Docs)
- 23 messaging channels
- Full MCP client via `mcporter` (stdio + HTTP + OAuth)
- Workspace memory + QMD + semantic search (multiple embedding backends)
- Full cron with missed-slot catch-up
- Built-in CDP browser automation
- Sub-agent delegation via `sessions_spawn` + ACP routing
- Heartbeat / standing orders / webhooks / Gmail Pub/Sub
- Lobster pipelines (deterministic multi-step with approvals)
- OpenProse (multi-agent orchestration language)
- Voice calls (Twilio/Telnyx/Plivo), TTS (ElevenLabs), STT (Whisper)
- Plugin hooks: before_prompt_build, before_agent_start, before_tool_call,
  after_tool_call, message_sending, message_sent, session_start, session_end

### Hermes (v0.6.0+)

- 53 built-in skills
- Google Workspace skill (Gmail, Calendar, Drive, Contacts, Sheets, Docs)
- 6 messaging platforms (Telegram, Discord, Slack, WhatsApp, Home Assistant, CLI)
- Native MCP client (stdio + HTTP)
- MEMORY.md + USER.md + session search + Honcho cross-session modeling
- Full cron with NL schedules and delivery routing
- Browserbase cloud browser
- Sub-agent delegation via `delegate_task` (3 parallel)
- Event hooks (gateway:startup, session:start/reset, agent:start/step/end)
- Skills Hub at agentskills.io with security scanning
- Agent self-creates skills via `skill_manage` tool

### MCP Ecosystem (April 2026)

Official vendor-maintained servers exist for the core entrepreneur stack:

- Productivity: Google Workspace, Notion, Slack
- Commerce/Finance: Stripe, QuickBooks, Xero
- CRM: HubSpot (read-only), Salesforce (full CRUD)
- Email Marketing: Klaviyo
- Project Management: Linear, Asana, Atlassian (Jira + Confluence)
- Development: GitHub

Gaps requiring custom integration:

- Shopify Admin (our plugin covers this)
- Shipping/Logistics (no MCP servers at all)
- Banking/Payroll (no MCP)
- Tax (no MCP)
- Discord (no official MCP)

Auth patterns: local servers use env vars (API keys); remote servers use
OAuth 2.1 with PKCE. Agent runtimes need a unified secret store + OAuth
token manager for multi-server orchestration.

## Cross-System Synthesis

Both runtimes confirm: the agent can natively reason across multiple connected
tools/skills/MCP servers in a single conversation turn. All tools appear in a
unified tool array. The LLM decides which to call and in what order.

No custom orchestration code is needed for cross-tool synthesis. The agent IS
the orchestration layer. System prompt instructions guide what it synthesizes
and how.

For deterministic multi-step pipelines with approval gates, OpenClaw provides
Lobster. For complex multi-agent orchestration, OpenClaw provides OpenProse.
These are runtime-native, not repo-owned.

## Mistakes This Correction Addresses

### 1. Building custom tools for things the agent does natively

The admin-tools, finance-tools, review-tools, memory-tools, followup-tools,
and supplier-tools are hand-coded orchestration for things an LLM with the
right tools and instructions does automatically.

### 2. Dual-runtime parity as a planning frame

Both runtimes are strong enough. The capability overlap is approximately 90%.
Pick one, configure it well, ship it. Runtime parity consumed significant
planning energy without delivering product.

### 3. Never designing the system prompt

50 research docs, 46 work packets, and no system prompt. The system prompt IS
the product for an agentic operating system. It defines personality, proactive
behavior, trust rules, synthesis patterns. This should have been designed first.

### 4. Treating MCP as a future option instead of the default integration path

The MCP ecosystem already covers a large portion of the entrepreneur stack. The
repo should have treated a live audited substrate catalog as the default input
to planning instead of building custom wrappers first.

### 5. Research-to-product ratio too high

50 research docs and still no packaged product. The next phase should be
ruthlessly product-focused.

### 6. Conflating operator capability with custom tool code

In an agentic system, most operator capabilities are emergent from
substrate + instructions, not from hand-coded tools. The product feel comes
from the system prompt, not from TypeScript.

## Next Packet Direction

The next packet should be:

**WP-047 — Operator Package Architecture: System Prompt, Pack Interface,
and Custom Code Audit**

M0: Audit every custom tool against native runtime capability. Classify as
keep (Shopify-specific), replace (native covers this), or simplify.

M1: Design the core operator system prompt and pack-specific prompt fragment
format. Prove the agent can do meeting prep and inbox triage with just
instructions and native tools.

M2: Define the capability pack interface (MCP server config + prompt fragment +
trust rules). Prove it with Shopify (existing) and Google Workspace (native).

M3: Define per-pack, per-tool trust boundary configuration.

M4: Revenue gating specification.

**This packet scope should be reshaped by the product surface direction in
[52](./52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md):
the merchant-zero end-to-end flow, Telegram as primary channel, the two-surface
model (channel + web app), and the human-like operator experience.**

## Closing

The right product direction is:

> configure the agent well, connect the substrate, and get out of the way

Custom code should exist only where no substrate does (Shopify Admin), where
the product feel requires it (system prompt, onboarding), and where trust
boundaries must be enforced (approval model, authority policy).

Everything else should default to the agent reasoning across connected
substrate with the right instructions, runtime configuration, and trust policy.
