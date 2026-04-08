# Research & Strategy Index

This folder contains the repo's research canon and several durable bridge-stage
planning, design, and architecture documents that predate the newer harness
layer split. Documents are numbered to reflect the logical reading order — from
market discovery through to production deployment.

Harness layering note:
- `research/` remains the source of truth for exploratory synthesis, external
  evidence, and any still-unpromoted canon.
- `docs/planning/`, `docs/design/`, and `docs/architecture/` now exist as the
  promotion targets for future ratified docs in those layers.
- Until those promotions happen, the numbered docs below remain authoritative
  where referenced.

Canonical reading note:
- The current source-of-truth platform set is anchored by [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md), [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md), and [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md).
- Shopify-first OpenClaw-era docs remain useful, but should be read as bridge-stage or vertical-specific context where they differ from the newer platform docs.
- Consolidated hierarchy and precedence are defined in [27](./27-research-consolidation-and-canonical-map.md).
- AI-generated external research inputs are useful synthesis aids, not canon by default. The current saved launch research inputs are [chatgpt_beta_launch_research.md](./chatgpt_beta_launch_research.md), [.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md), and [.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md).

---

## Canonical Map

### Core Source Of Truth

- [05 — Full Product Vision](./05-full-product-vision.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [23 — Technology Decision Scorecard for an Agent-Native Platform](./23-technology-decision-scorecard-for-an-agent-native-platform.md)
- [51 — Operator Package Architecture And Custom Code Correction](./51-operator-package-architecture-and-custom-code-correction.md) — **current direction anchor**
- [52 — Product Surface Architecture: Channel Choice, Merchant-Zero Flow, and UX Doctrine](./52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md) — **current direction anchor (extends 51)**
- [53 — Generative UI Architecture and Channel Surface](./53-generative-ui-architecture-and-channel-surface.md) — **current direction anchor (extends 52 with generative UI mapping)**

### Canonical Supporting Set

- [19](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
- [21](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)
- [24](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25](./25-model-capability-commoditization-and-product-survival.md)
- [26](./26-research-resource-stack-and-freshness-policy.md)
- [27](./27-research-consolidation-and-canonical-map.md)

### Shopify-First / Bridge-Stage Set

- [06](./06-deployment-strategy.md)
- [07](./07-technical-architecture.md)
- [08](./08-production-deployment.md)
- [09](./09-security-and-access.md)
- [10](./10-shopify-app-requirements.md)
- [11](./11-integration-strategy.md)
- [13](./13-memory-architecture.md)
- [14](./14-infrastructure.md)
- [16](./16-runtime-selection-for-production.md)
- [17](./17-integration-layer-selection-for-production.md)
- [18](./18-production-architecture-and-migration-path.md)

### Beta Launch Surface / GTM Set

- [30](./30-beta-vision-and-offer.md)
- [31](./31-landing-page-messaging-and-structure.md)
- [32](./32-beta-funnel-and-design-partner-application.md)

### Runtime Evaluation

- [33 — Hermes Agent Runtime Evaluation](./33-hermes-agent-runtime-evaluation.md)
- [34 — LangChain / LangGraph / Deep Agents Evaluation](./34-langchain-langgraph-deep-agents-evaluation.md)
- [35 — Composite Runtime Architecture: Hermes + Infrastructure Stack](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [36 — Browser Tier Options For Hermes And OpenClaw](./36-browser-tier-options-for-hermes-and-openclaw.md)

### Production Reality Check

- [37 — Production Agentic Commerce Reality Check: 2026](./37-production-agentic-commerce-reality-check.md) — Industry research on what's working in production

### Implementation Strategy

- [38 — Dual-Runtime Strategy and Capability Matrix](./38-dual-runtime-capability-matrix.md)

### Merchant Perspective

- [39 — Merchant Capability Map: Peace of Mind](./39-merchant-capability-map-peace-of-mind.md)
- [40 — Merchant Capability Implementation Map](./40-merchant-capability-implementation-map.md) — **Primary reference: Consolidates merchant needs, production reality, and implementation methods**
- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md) — **Working synthesis: what is aligned now, what remains proposed, and how recent research changes packet planning**
- [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md) — **Current directional correction: start from the ideal operator product, use runtime-native capability first, and add architecture primitives by proven need**
- [43 — A Day In The Life Of A Shopify Owner: Before AI vs With AI Operator](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md) — **UX anchor: how the owner's day and week should feel before AI, with AI, and in the agentic era**
- [44 — Merchant Operator Workflows And Product Surface](./44-merchant-operator-workflows-and-product-surface.md) — **Workflow bridge: the core operator loops, ideal Telegram surface, capability families, and first implementation sequence**
- [45 — Open-Ended Agentic Surface And Emergent Routines](./45-open-ended-agentic-surface-and-emergent-routines.md) — **Product principle: arbitrary entry, broad capability, merchant-specific memory, and durable routines emerging from use**
- [46 — Daily Admin Load And Agentic Admin Opportunities](./46-daily-admin-load-and-agentic-admin-opportunities.md) — **Surface expansion: the operator must absorb admin burden around the store, not just store-state questions**
- [47 — Runtime-Native Admin And Operator Use Cases From The OpenClaw Ecosystem](./47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md) — **Reference patterns: how agentic runtimes are already being used for inbox, brief, follow-up, prep, and cross-tool admin/operator jobs**
- [48 — Mixed-Source Synthesis, Typed Evidence, And The Evolving Shopify Surface](./48-mixed-source-synthesis-typed-evidence-and-evolving-shopify-surface.md) — **Current blocker note: why `WP-039` needs typed evidence, bounded synthesis, and ongoing Shopify surface evolution instead of more SOUL rule accretion**
- [49 — Admin Integration Substrate Strategy For WP-041](./49-admin-integration-substrate-strategy-for-wp-041.md) — combined Codex + Claude research on Google Workspace, Microsoft 365, MCP/gateway options, and why `WP-041` should go OpenClaw-first with `gws`
- [50 — Entrepreneur Capability Substrate Coverage Map](./50-merchant-capability-substrate-coverage-map.md) — **Substrate audit: maps all merchant capability families to installed vs missing substrate, corrects planning drift from narrow task packets**
- [51 — Operator Package Architecture And Custom Code Correction](./51-operator-package-architecture-and-custom-code-correction.md) — **CURRENT DIRECTION: deepest planning reset. Grounded runtime and MCP audit proves most custom operator tools should be replaced by system prompt + native substrate + official MCP servers. Defines product package model, day-one default, capability packs, revenue gating, and agent-generated routines.**
- [52 — Product Surface Architecture: Channel Choice, Merchant-Zero Flow, and UX Doctrine](./52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md) — **CURRENT DIRECTION (extends 51): channel IS the product, Telegram is primary shipping channel (Mini Apps + Bot API), merchant-zero end-to-end flow first, two-surface model (channel + web app), human-like operator experience, rich interactions in the channel not the web app**
- [53 — Generative UI Architecture and Channel Surface](./53-generative-ui-architecture-and-channel-surface.md) — **CURRENT DIRECTION (extends 52): OpenClaw already ships A2UI + Canvas generative UI. The gap is connecting these to the Telegram Mini App surface. A2UI (declarative catalog) for standard interactions, Canvas (open-ended) for arbitrary visualizations. Default to A2UI for security and consistency.**

### External Research Inputs / Synthesis Aids

- [chatgpt_beta_launch_research.md](./chatgpt_beta_launch_research.md)
- [.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md)
- [.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md)

---

## Phase 1 — Market Research: Why This?

### [01 — OpenClaw Ecosystem Market Research](./01-market-research-openclaw-ecosystem.md)
*Start here for market context.*

Overview of the OpenClaw ecosystem, its revenue profile ($274K/month), the
existing commercial landscape, and where gaps exist for a focused SaaS product.
Establishes that there is a real, proven market for managed OpenClaw-based services.

### [02 — Independent Deep Research: Business Opportunity](./02-independent-deep-research.md)
*A second opinion with harder edges.*

Independent multi-vector analysis of OpenClaw's actual architecture vs. its
marketing. Key finding: OpenClaw is single-tenant by design, but that makes it
*ideal* for a managed hosting model — one agent instance per client is a feature,
not a bug. Sets realistic constraints for the architecture decisions in Phase 3.

---

## Phase 2 — The Opportunity: Why Shopify?

### [03 — Shopify Vertical Analysis](./03-shopify-vertical-analysis.md)
*Why Shopify store owners, specifically.*

Deep dive into the Shopify vertical: store owner pain points, existing tool
fragmentation, willingness to pay, and why an AI assistant is uniquely suited
to this segment. Quantifies the addressable market and competitive landscape.

### [04 — Concept: Shopify Personal Assistant](./04-concept-shopify-personal-assistant.md)
*The product concept and pitch.*

Defines what the product actually is: not a dashboard, not a chatbot — an
AI business partner that knows the store, handles routine, and proactively
surfaces what matters. Includes the core pitch, value proposition, and the
initial capability map that informed the Shopify plugin build.

---

## Phase 3 — The Vision: What Are We Building?

### [05 — Full Product Vision](./05-full-product-vision.md)
*The complete picture. Read this to understand the full scope.*

Comprehensive vision built after auditing all 52 OpenClaw skills and 39 extensions.
Covers the full capability map across three tiers (already built / enabled by
OpenClaw built-ins / new plugins to build), product tiers (Starter/Growth/Pro/
Enterprise), competitive differentiation, daily life scenarios, multi-agent
architecture, cross-vertical platform layers (workflow engine, control plane,
observability/evals), and phased build roadmap. The single most important document.

---

## Phase 4 — Technical Strategy: How Do We Build It?

### [06 — Deployment Strategy: Fork vs. Plugin](./06-deployment-strategy.md)
*The build strategy decision.*

Answers whether to fork OpenClaw or stay purely plugin-based. Conclusion: a fork
is justified because we want to rebrand. Documents the thin-fork pattern for
staying close to upstream, what branding changes actually touch in the codebase,
and deployment architecture with per-tenant container isolation.

### [07 — Technical Architecture: Rebranded Product](./07-technical-architecture.md)
*How the full stack fits together technically.*

End-to-end architecture of the deployed product: the four layers (fork, plugin,
onboarding web app, provisioning service), agent system prompt design, per-tenant
Docker container model, provisioning service pseudocode, control-plane state
reconciliation, durable workflow orchestration, event-first webhook data pipeline,
platform data-layer split (Postgres/Redis/object storage), observability/evals
pipeline, and what exists vs. what still needs to be built. Includes the phased
build roadmap.

### [08 — Production Deployment Guide](./08-production-deployment.md)
*Implementation details for going live.*

Concrete implementation guide for the production SaaS: OAuth callback handling,
per-tenant `openclaw.json` template (with `delivery.channel` / `delivery.to`
for channel-agnostic proactive message routing), agent provisioning sequence,
token rotation handling, reliability SLO/error-budget policy, cloud platform
comparison (Railway, Fly.io, AWS, etc.), durable workflow/retry patterns,
DLQ/replay operations, and Shopify App Store vs. direct install tradeoffs.

---

## Phase 5 — Security and Access

### [09 — Security, Access, and Trust Model](./09-security-and-access.md)
*Read before going to production. Essential for the SaaS path.*

Comprehensive security analysis of OpenClaw's architecture based on source-code
review: secrets access model, agent self-modification capabilities, plugin trust
model, exec/shell access surface, gateway security and network binding, the
multi-tenancy gap (and why per-tenant containers solve it), hooks and prompt
injection via external Shopify data, and Shopify API scope minimization. Includes
hardening checklists for both self-hosted and production SaaS deployments.

---

## Phase 6 — Integration Strategy & Platform Compliance

### [11 — Integration Strategy: Official APIs, MCP Servers & Reference Implementations](./11-integration-strategy.md)
*Read before adding any new capability or choosing an integration method.*

Governs how every capability beyond the Shopify plugin gets built. Core principle:
official vendor integrations only — no community OpenClaw skills, no unvetted
packages in the agent's trust boundary. Documents OpenClaw's built-in `mcporter`
MCP client (connects to any official vendor MCP server), the four-tier integration
hierarchy (MCP → own plugin → CLI-in-plugin → core), the GitHub-first development
principle (adapt reference implementations before building from scratch), model
provider abstraction rules, and a per-capability decision checklist. Includes a
catalog of verified official MCP servers (Shopify, Stripe, Notion, GitHub) and
the definitive capability map showing the integration method for every planned
feature.

### [10 — Shopify Integration Requirements](./10-shopify-app-requirements.md)
*Read before building the onboarding web app or billing integration.*

Platform compliance requirements for a direct-install SaaS (no App Store listing).
Decision rationale: App Store requires Shopify Billing API exclusively (no Stripe)
plus ~15–20% revenue share — not justified at premium price points when you have
your own acquisition channels. Core requirements that apply regardless: CSRF state
token and HMAC validation in the OAuth flow (both currently missing, needed before
beta), GraphQL API already compliant, privacy policy required, merchant self-serve
disconnect UI required. Includes Stripe billing architecture, HMAC/CSRF code
snippets, operational checklist, and a deferred section for App Store if revisited.

---

## Phase 7 — Execution Governance (Beta)

### [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)
*Read before planning weekly implementation work.*

Defines go/no-go gates (trust, onboarding, PMF loop, paid beta), feature
exploration constraints for fast AI-agent delivery, weekly operating cadence, and
platform readiness gates for workflow durability and observability/eval coverage.

---

## Phase 8 — Memory Architecture

### [13 — Memory Architecture: OpenClaw Options & External Alternatives](./13-memory-architecture.md)
*Read before configuring the memory backend or adding memory-related capabilities.*

Deep evaluation of memory options for a business AI assistant. Covers the four types
of memory needed (operational data, semantic memory, episodic, temporal), OpenClaw's
three built-in backends (builtin/SQLite, QMD/BM25+vector hybrid, LanceDB/vector),
and external options (Mem0 hybrid graph, Zep/Graphiti temporal knowledge graph,
Qdrant vector store). Recommendation: QMD as the Phase 1 semantic memory layer
(local, zero API cost, BM25+vector hybrid); Zep/Graphiti as Phase 2 temporal
knowledge layer for business facts that change over time. Includes per-tenant
isolation analysis, system prompt guidance for onboarding, and a phased migration path.

---

## Phase 9 — Infrastructure

### [14 — Infrastructure: Cloud Platform Evaluation & Deployment Strategy](./14-infrastructure.md)
*Read before choosing where to deploy or setting up automated provisioning.*

Comprehensive evaluation of all cloud platforms for the per-tenant always-on
container model: Fly.io (Machines API, official one-app-per-customer pattern),
Northflank (purpose-built for per-tenant SaaS, strong alternative), Railway
(good for control plane only), Render and AWS Fargate (not recommended),
and Hetzner self-managed + K3s (right at 500+ tenants). Includes pricing tables
at 10/100/1,000 tenants, the critical Fly.io 20-app quota gotcha, E2B.dev
infrastructure as a comparable benchmark, supporting services (database, secrets,
monitoring), and a phased deployment roadmap tied to tenant count.

---

## Phase 10 — Ecosystem Alternatives

### [15 — OpenClaw Alternatives and Integration Stack Deep Research](./15-openclaw-alternatives-and-integration-stack-deep-research.md)
*Read before selecting long-term framework and integration stack strategy.*

Compares mature OpenClaw alternatives (agent frameworks) and external integration
platforms against OSS viability, provider neutrality, maintenance health, and
vendor lock-in risk. Includes ranked shortlists, red flags on open-core/source-
available licensing models, and a recommended layered architecture pattern.

---

## Phase 11 — Production Agentic Platform Requirements

### [19 — Vision to Platform Requirements for Production Agentic AI](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
*Read after the vision docs if the goal is a reusable cross-vertical platform.*

Translates the product vision into platform primitives required for production-
grade agentic systems: control plane, durable workflows, policy/approval engine,
integration broker, identity/channel graph, memory separation, observability,
evals, model routing, and cross-vertical boundaries. Separates the invariant
product vision from replaceable runtime choices.

### [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
*Read when making framework, tooling, infra, or engineering-practice decisions.*

Defines the stable technical doctrine that should survive ecosystem churn:
privacy, security, reliability, policy outside prompts, deterministic ownership
of side effects, tool hierarchy by trust boundary, infrastructure doctrine,
engineering doctrine, and a selection framework for rapidly changing agent-native
technology.

### [21 — Agent-Native Stack Map for Production-Grade Personal Assistants](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)
*Read when choosing agentic patterns, agent-native tools, infra layers, and engineering practices.*

Maps current agent-native patterns and infrastructure to the product architecture:
pattern ladder, tool hierarchy, runtime/orchestration split, sandbox strategy,
memory layers, observability/evals, infrastructure layers, and what should or
should not sit on the core trust boundary.

### [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
*Read when translating the doctrine into an implementation-ready platform design.*

Provides the layered reference architecture for the platform: experience layer,
assistant runtime, policy/tool broker, domain packages, execution tier, workflow
engine, control plane, data/memory split, observability/evals, and the current
recommended technology baseline.

### [23 — Technology Decision Scorecard for an Agent-Native Platform](./23-technology-decision-scorecard-for-an-agent-native-platform.md)
*Read when evaluating runtimes, MCP, infra, sandboxes, memory systems, or developer tooling.*

Defines the reusable decision framework: hard gates, weighted scoring, boundary
placement, category-specific guidance, and a standard template for evaluating
fast-moving agent-native technology against the product vision.

### [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
*Read when updating platform strategy against current vendor direction and product adoption patterns.*

Extends the earlier platform work with current market signals from Anthropic,
OpenAI, Google, Manus, and similar products. Explains why action-taking,
artifact-centric, background-capable systems are gaining adoption, what parts of
that direction look durable, and what it implies for protocol support,
execution infrastructure, observability, and product positioning.

### [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
*Read when deciding what product layers are durable versus likely to be absorbed by frontier models and first-party platforms.*

Analyzes which assistant features are increasingly being commoditized by model
platforms themselves, what kinds of products are most replaceable, which layers
remain durable, and how to design the product so model improvement strengthens
it instead of erasing it.

### [26 — Research Resource Stack and Freshness Policy](./26-research-resource-stack-and-freshness-policy.md)
*Read when deciding what sources to trust, how to stay current, and whether the research process has enough range across vendors, standards, benchmarks, academia, and practitioners.*

Defines the default resource stack for this project: vendor sources, neutral
standards, independent eval and benchmark organizations, academic platforms,
practitioner voices, and execution tooling. Also includes current coverage gaps
and a freshness cadence for ongoing research.

### [27 — Research Consolidation and Canonical Map](./27-research-consolidation-and-canonical-map.md)
*Read when you need to know which documents outrank others, which ones are canonical, and how to navigate the full research set without getting lost in older assumptions.*

Defines the current canonical hierarchy, resolves the main tensions between older
Shopify-first / OpenClaw-era docs and the newer platform doctrine, and establishes
document precedence going forward.

### [28 — Execution Roadmap and Program Plan](./28-execution-roadmap-and-program-plan.md)
*Read when you need the current phase, the next major outcomes, and the sequence that should guide backlog and work-packet selection.*

Defines the missing layer between long-term strategy and day-to-day packets:
current program state, Now/Next/Later horizons, execution priorities, dependency
rules, and the recommended next step into production-first execution.

### [29 — Hosted Beta Rollout Sequence and Bridge Host Access Model](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
*Read when planning the first real cloud host, the hosted beta rollout sequence, or the remote operator access model for coding agents and humans.*

Makes the near-term hosted rollout explicit: first cloud OpenClaw bridge host,
tenant-isolated hosted template, onboarding/provisioning MVP, managed beta,
then platform extraction and runtime transition. Also defines the remote access
requirements for Codex, Claude Code, OpenCode, and the owner, and frames what
`WP-013` must decide explicitly.

### [30 — Beta Vision and Offer](./30-beta-vision-and-offer.md)
*Read when defining what the public beta actually is, who it is for, what it includes, and how it should be positioned.*

Defines the beta as a managed design-partner program for Shopify owner-operators.
Sets the product promise, cohort shape, inclusion/exclusion boundaries, pilot
format, trust-surface requirements, and success standards for the first
customer-facing beta motion.

### [31 — Landing Page Messaging and Structure](./31-landing-page-messaging-and-structure.md)
*Read when planning the first public-facing site, headline, CTA structure, proof assets, and trust copy.*

Defines the message hierarchy and section order for the beta landing page:
hero, proof, daily brief value, proactive alerts, ask-anything intelligence,
how-it-works, trust boundary, beta program, and CTA logic. Keeps the page tied
to operator outcomes rather than generic agent hype.

### [32 — Beta Funnel and Design-Partner Application](./32-beta-funnel-and-design-partner-application.md)
*Read when setting up the beta application, qualification flow, founder-led outreach motion, and early funnel metrics.*

Defines the funnel from traffic to accepted design partner: source strategy,
application questions, fit rubric, review cadence, walkthrough path, early tool
stack recommendations, and the metrics that matter more than vanity signups.

### [chatgpt_beta_launch_research.md](./chatgpt_beta_launch_research.md)
*Read when you want a current external research synthesis of AI startup landing-page and controlled-beta patterns with direct links and launch examples.*

This is a saved external research memo focused on 2025-2026 landing-page,
proof-asset, CTA, launch-channel, and beta-pattern observations. Treat it as an
input to strategy work, not as a canonical product decision record.

### [.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md)
*Read when you want the OpenCode market research synthesis that maps current AI launch patterns back to repo doctrine and Shopify-specific product truth.*

This memo is the strongest adjunct synthesis for beta positioning and launch
motion. It is explicitly framed as research support, not a source-of-truth
architecture or execution document.

### [.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md)
*Read when you want the lighter-weight OpenCode teardown, source framing, and pattern notes behind the memo.*

This draft is useful for traceability and quick pattern review, but it should be
read as working research notes rather than a durable repo decision document.

---

## Reading Paths

**"I want the big picture fast"**
→ Read [04](./04-concept-shopify-personal-assistant.md) then [05](./05-full-product-vision.md)

**"I want to understand the market before the product"**
→ Read [01](./01-market-research-openclaw-ecosystem.md) → [02](./02-independent-deep-research.md) → [03](./03-shopify-vertical-analysis.md) → [04](./04-concept-shopify-personal-assistant.md) → [05](./05-full-product-vision.md)

**"I'm a developer joining the project"**
→ Read [05](./05-full-product-vision.md) → [06](./06-deployment-strategy.md) → [07](./07-technical-architecture.md) → [08](./08-production-deployment.md)

**"I'm setting up production infrastructure"**
→ Read [07](./07-technical-architecture.md) → [08](./08-production-deployment.md) → [09](./09-security-and-access.md)

**"I need the platform stack baseline beyond Shopify (multi-vertical)"**
→ Read [07](./07-technical-architecture.md) → [11](./11-integration-strategy.md) → [12](./12-execution-gates-beta-learning-ai-agents.md)

**"I need to understand security and access risks"**
→ Read [09](./09-security-and-access.md) (self-contained; links back to 07 and 08 for architecture context)

**"I need to ensure we're compliant with Shopify's platform rules"**
→ Read [10](./10-shopify-app-requirements.md) (direct rules + phase-by-phase checklists)

**"I need to add a new capability — how should I integrate it?"**
→ Read [11](./11-integration-strategy.md) (decision checklist + MCP server catalog + GitHub refs)

**"I'm running beta with fast AI-agent implementation and need execution control"**
→ Read [12](./12-execution-gates-beta-learning-ai-agents.md) then [05](./05-full-product-vision.md) and [08](./08-production-deployment.md)

**"I need to configure or improve the agent's memory?"**
→ Read [13](./13-memory-architecture.md) (memory types, QMD vs. Graphiti, phased roadmap)

**"I need to choose a cloud platform or set up automated provisioning?"**
→ Read [14](./14-infrastructure.md) (Fly.io vs. Hetzner, costs, provisioning API, phased rollout)

**"I need to evaluate OpenClaw alternatives and integration platforms?"**
→ Read [15](./15-openclaw-alternatives-and-integration-stack-deep-research.md) (ranked options, lock-in and licensing tradeoffs)

**"I need to understand what the vision actually implies for a reusable production agent platform?"**
→ Read [05](./05-full-product-vision.md) → [12](./12-execution-gates-beta-learning-ai-agents.md) → [19](./19-vision-to-platform-requirements-for-production-agentic-ai.md)

**"I need to choose tools, architecture, infra, or engineering practices without getting pulled around by ecosystem hype?"**
→ Read [05](./05-full-product-vision.md) → [19](./19-vision-to-platform-requirements-for-production-agentic-ai.md) → [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)

**"I need a concrete map of agentic patterns, tools, infrastructure, and development practices for this product?"**
→ Read [19](./19-vision-to-platform-requirements-for-production-agentic-ai.md) → [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [21](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)

**"I need the implementation-ready platform architecture?"**
→ Read [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [21](./21-agent-native-stack-map-for-production-grade-personal-assistants.md) → [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md)

**"I need a repeatable way to evaluate new agent-native tools, runtimes, or infra?"**
→ Read [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md) → [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md)

**"I need to understand where the broader agentic AI market is heading and how that should influence our platform?"**
→ Read [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [21](./21-agent-native-stack-map-for-production-grade-personal-assistants.md) → [24](./24-current-agentic-ai-market-direction-and-product-implications.md)

**"I need to understand what model progress is likely to commoditize, and how to design the product so it survives or benefits from that?"**
→ Read [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [24](./24-current-agentic-ai-market-direction-and-product-implications.md) → [25](./25-model-capability-commoditization-and-product-survival.md)

**"I need to improve the research process itself: source quality, coverage, and freshness."**
→ Read [24](./24-current-agentic-ai-market-direction-and-product-implications.md) → [25](./25-model-capability-commoditization-and-product-survival.md) → [26](./26-research-resource-stack-and-freshness-policy.md)

**"I need to understand which docs are canonical, which are supporting, and how to navigate the whole research set coherently."**
→ Read [27](./27-research-consolidation-and-canonical-map.md) then [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md) → [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md)

**"I need the current roadmap: what phase we are in, what comes next, and how packets should be chosen."**
→ Read [27](./27-research-consolidation-and-canonical-map.md) → [28](./28-execution-roadmap-and-program-plan.md) → [12](./12-execution-gates-beta-learning-ai-agents.md)

**"I need the near-term hosted rollout sequence and what WP-013 must decide about provider, access model, and deployment stack."**
→ Read [28](./28-execution-roadmap-and-program-plan.md) → [29](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md) → [08](./08-production-deployment.md) → [09](./09-security-and-access.md)

**"I need to define the managed beta itself: the offer, the landing page, and the design-partner funnel."**
→ Read [30](./30-beta-vision-and-offer.md) → [31](./31-landing-page-messaging-and-structure.md) → [32](./32-beta-funnel-and-design-partner-application.md) → [12](./12-execution-gates-beta-learning-ai-agents.md)

**"I need to evaluate OpenClaw successor runtimes (Hermes, LangGraph, Deep Agents)."**
→ Read [16](./16-runtime-selection-for-production.md) → [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md) → [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md) → [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md) → [33](./33-hermes-agent-runtime-evaluation.md) → [34](./34-langchain-langgraph-deep-agents-evaluation.md)

**"I want to compose Hermes/OpenClaw with infrastructure layers instead of replacing the runtime, and I need the current thinking on broad capability families / tiered runtime power."**
→ Read [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md) → [33](./33-hermes-agent-runtime-evaluation.md) → [34](./34-langchain-langgraph-deep-agents-evaluation.md) → [35](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)

**"I need to understand what's actually working in production agentic commerce, what merchants need, and why our product surface feels limited despite excellent architecture."**
→ Read [37](./37-production-agentic-commerce-reality-check.md) → [05](./05-full-product-vision.md) → [35](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)

**"I need the dual-runtime strategy (OpenClaw + Hermes), version tracking process, capability mapping (plugin vs skill vs MCP vs CLI), and official integrations catalog."**
→ Read [38](./38-dual-runtime-capability-matrix.md) → [33](./33-hermes-agent-runtime-evaluation.md) → [35](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)

**"I need to understand what merchants actually need to run their business — peace of mind, time savings, and superpowers — not just integration categories."**
→ Read [39](./39-merchant-capability-map-peace-of-mind.md) → [37](./37-production-agentic-commerce-reality-check.md) → [05](./05-full-product-vision.md)

**"I need the complete capability map: merchant needs, production reality, and implementation methods (plugin/skill/MCP/CLI) for each capability."**
→ Read [40](./40-merchant-capability-implementation-map.md) — **Primary reference, consolidates everything**

**"I need the current synthesis across product surface, autonomy model, runtime policy, and next-program shape without rereading four separate research docs and the recent chat history."**
→ Read [41](./41-merchant-operator-product-synthesis.md) → [42](./42-vision-first-runtime-native-doctrine.md) → [37](./37-production-agentic-commerce-reality-check.md) → [39](./39-merchant-capability-map-peace-of-mind.md) → [40](./40-merchant-capability-implementation-map.md)

**"I need the newest repo-level doctrine shift: vision and UX first, no limit on ambition, runtime-native first, and architecture only where proven necessary."**
→ Read [42](./42-vision-first-runtime-native-doctrine.md) → [05](./05-full-product-vision.md) → [41](./41-merchant-operator-product-synthesis.md)

**"I want to design from the store owner's lived experience: what their day feels like now, what it should feel like with an AI operator, and what product surface that implies."**
→ Read [43](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md) → [39](./39-merchant-capability-map-peace-of-mind.md) → [41](./41-merchant-operator-product-synthesis.md) → [42](./42-vision-first-runtime-native-doctrine.md)

**"I want the concrete operator product surface: the core owner workflow anchors, what Telegram should feel like, what capability families the product needs, and how personalized routines should emerge over time."**
→ Read [44](./44-merchant-operator-workflows-and-product-surface.md) → [43](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md) → [41](./41-merchant-operator-product-synthesis.md) → [42](./42-vision-first-runtime-native-doctrine.md)

**"I want the stronger product principle behind all of this: open-ended agentic surface, arbitrary merchant entry, and routines that emerge from repeated use instead of fixed workflow UX."**
→ Read [45](./45-open-ended-agentic-surface-and-emergent-routines.md) → [44](./44-merchant-operator-workflows-and-product-surface.md) → [43](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md) → [42](./42-vision-first-runtime-native-doctrine.md)

**"I want to make sure the operator covers daily admin life too, not just store operations."**
→ Read [46](./46-daily-admin-load-and-agentic-admin-opportunities.md) → [43](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md) → [45](./45-open-ended-agentic-surface-and-emergent-routines.md) → [44](./44-merchant-operator-workflows-and-product-surface.md)

**"I want reference patterns for what OpenClaw-like agents are already doing in the wild for admin, summaries, follow-up, and cross-tool operator work."**
→ Read [47](./47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md) → [46](./46-daily-admin-load-and-agentic-admin-opportunities.md) → [45](./45-open-ended-agentic-surface-and-emergent-routines.md)

**"I want to reset planning around the entrepreneur's real life and explicitly map capability families to installed and missing tools, plugins, skills, MCP servers, CLIs, and gateways."**
→ Read [50](./50-merchant-capability-substrate-coverage-map.md) → [44](./44-merchant-operator-workflows-and-product-surface.md) → [46](./46-daily-admin-load-and-agentic-admin-opportunities.md) → [41](./41-merchant-operator-product-synthesis.md) → [49](./49-admin-integration-substrate-strategy-for-wp-041.md)

**"I want the current external market research inputs that informed the beta-launch docs."**
→ Read [chatgpt_beta_launch_research.md](./chatgpt_beta_launch_research.md) → [.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md) → [30](./30-beta-vision-and-offer.md) → [31](./31-landing-page-messaging-and-structure.md) → [32](./32-beta-funnel-and-design-partner-application.md)

---

## Document Status

| # | Document | Status |
|---|---|---|
| 01 | Market Research — OpenClaw Ecosystem | Research complete |
| 02 | Independent Deep Research | Research complete |
| 03 | Shopify Vertical Analysis | Research complete |
| 04 | Concept: Shopify Personal Assistant | Draft complete |
| 05 | Full Product Vision | Draft complete |
| 06 | Deployment Strategy: Fork vs. Plugin | Decision made |
| 07 | Technical Architecture | Draft complete |
| 08 | Production Deployment Guide | Draft complete |
| 09 | Security, Access, and Trust Model | Analysis complete |
| 10 | Shopify Integration Requirements (direct-install SaaS) | Decision made |
| 11 | Integration Strategy: Official APIs, MCP Servers & GitHub Refs | Decision made |
| 12 | Execution Gates, Beta Learning Loop & AI-Agent Delivery | Active governance |
| 13 | Memory Architecture: OpenClaw Options & External Alternatives | Analysis complete |
| 14 | Infrastructure: Cloud Platform Evaluation & Deployment Strategy | Analysis complete |
| 15 | OpenClaw Alternatives and Integration Stack Deep Research | Analysis complete |
| 19 | Vision to Platform Requirements for Production Agentic AI | Analysis complete |
| 20 | Vision-First Technical Doctrine for a Private Personal Assistant Platform | Analysis complete |
| 21 | Agent-Native Stack Map for Production-Grade Personal Assistants | Analysis complete |
| 22 | Reference Architecture for a Private Personal Assistant Platform | Analysis complete |
| 23 | Technology Decision Scorecard for an Agent-Native Platform | Analysis complete |
| 24 | Current Agentic AI Market Direction and Product Implications | Analysis complete |
| 25 | Model Capability Commoditization and Product Survival | Analysis complete |
| 26 | Research Resource Stack and Freshness Policy | Analysis complete |
| 27 | Research Consolidation and Canonical Map | Analysis complete |
| 28 | Execution Roadmap and Program Plan | Analysis complete |
| 29 | Hosted Beta Rollout Sequence and Bridge Host Access Model | Analysis complete |
| 30 | Beta Vision and Offer | Analysis complete |
| 31 | Landing Page Messaging and Structure | Analysis complete |
| 32 | Beta Funnel and Design-Partner Application | Analysis complete |
| 33 | Hermes Agent Runtime Evaluation | Analysis complete |
| 34 | LangChain / LangGraph / Deep Agents Evaluation | Analysis complete |
| 35 | Composite Runtime Architecture: Hermes + Infrastructure | Analysis complete |
| 36 | Browser Tier Options For Hermes And OpenClaw | Analysis complete |
| 37 | Production Agentic Commerce Reality Check: 2026 | Research complete |
| 38 | Dual-Runtime Strategy and Capability Matrix | Research complete |
| 39 | Merchant Capability Map: Peace of Mind | Research complete |
| 40 | Merchant Capability Implementation Map | Research complete |
| 41 | Merchant Operator Product Synthesis | Research complete |
| 42 | Vision-First, Runtime-Native Doctrine | Research complete |
| 43 | A Day In The Life Of A Shopify Owner: Before AI vs With AI Operator | Research complete |
| 44 | Merchant Operator Workflows And Product Surface | Research complete |
| 45 | Open-Ended Agentic Surface And Emergent Routines | Research complete |
| 46 | Daily Admin Load And Agentic Admin Opportunities | Research complete |
| 47 | Runtime-Native Admin And Operator Use Cases From The OpenClaw Ecosystem | Research complete |
| 50 | Entrepreneur Capability Substrate Coverage Map | Research complete |
| 51 | Operator Package Architecture And Custom Code Correction | Current direction anchor |
| 52 | Product Surface Architecture: Channel Choice, Merchant-Zero Flow, and UX Doctrine | Current direction anchor (extends 51) |
| 53 | Generative UI Architecture and Channel Surface | Current direction anchor (extends 52 with generative UI mapping) |

*All documents are living drafts — update them as decisions are made and the product evolves.*
