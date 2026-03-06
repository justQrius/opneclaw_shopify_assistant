# Vision to Platform Requirements for Production Agentic AI

Date: 2026-03-06

## Why This Document Exists

The vision in [05](./05-full-product-vision.md) is stronger than a Shopify plugin plan. It describes a reusable product pattern:

- a domain-specific AI operator
- proactive, not only reactive
- action-taking, not only advisory
- multi-channel
- long-lived and stateful
- extensible across many verticals

That means the real task is not "pick an agent framework." The real task is to define the production-grade platform primitives required to support this product shape safely across Shopify first, then other verticals later.

This document extracts those platform requirements from the vision and maps them to current best practices for production agentic systems.

## The Vision, Distilled

After reviewing [04](./04-concept-shopify-personal-assistant.md), [05](./05-full-product-vision.md), and [12](./12-execution-gates-beta-learning-ai-agents.md), the intended product is best described as:

> An always-on domain operator that understands a business, watches the environment, recommends actions, executes bounded actions when allowed, and communicates through the owner's existing channels.

Important consequences:

1. This is not a chatbot.
2. This is not primarily a dashboard product.
3. This is not a generic "agent shell" business.
4. This is a control-plane-heavy, workflow-heavy, policy-heavy product with an agent layer attached.

That distinction matters. If the product is framed incorrectly as "an agent with tools," architecture will drift toward runtime-centric decisions. The vision actually requires product-centric architecture where the agent is one layer inside a larger operating system.

## The Product Invariants

These are the parts of the vision that should survive any runtime change:

### 1. Domain-Specific Intelligence

The assistant must know the business domain deeply enough to answer questions, explain changes, and surface the next action. In Shopify, that means orders, inventory, customers, products, campaigns, and operational rhythms. In other verticals, the same pattern applies with different entities.

Invariant:

- domain reasoning should sit on top of structured domain data, not only unstructured chat history

### 2. Proactive Operation

The assistant is expected to notice, schedule, monitor, and intervene. That implies event processing, cron execution, anomaly detection, thresholding, and recovery workflows.

Invariant:

- the system must operate when the user is absent

### 3. Bounded Actionability

The assistant must eventually take actions, but only inside explicit policy tiers. The vision already hints at this with "draft + approval" and limited auto-action.

Invariant:

- action policy is a first-class product primitive, not a prompt detail

### 4. Durable Memory and State

The system needs operational state, semantic memory, temporal knowledge, and audit history. These are different things and should not be collapsed into one vector database.

Invariant:

- memory is multi-layered and purpose-specific

### 5. Channel Independence

Telegram, WhatsApp, Discord, Slack, and voice are delivery surfaces, not the product core.

Invariant:

- channel adapters should be replaceable without changing the business logic or memory model

### 6. Vertical Portability

Shopify is the first vertical. The long-term platform must reuse the same orchestration, policy, identity, memory, and observability layers in other domains.

Invariant:

- the vertical-specific code should be a bounded domain package, not the platform center

## The Vision Implies a Workflow-First System

One of the most important implications is that the product is workflow-first, not agent-first.

Anthropic's guidance remains directionally correct here: start with the simplest composable pattern, distinguish workflows from agents, and only use agent autonomy where a predefined flow is insufficient. Anthropic explicitly recommends finding the simplest solution possible before increasing agentic complexity. That matches this vision well because many high-value flows are not open-ended at all:

- onboarding
- OAuth and provisioning
- scheduled sync
- daily brief generation
- webhook reconciliation
- refund approval flow
- offboarding and deletion

Those are workflows with durable state and clear transitions. They should not depend on free-form autonomous loops.

Sources:

- [Anthropic: Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Temporal](https://temporal.io/)

## Agent-Native Technology Still Matters

The conclusion is not "be less agentic." The conclusion is to be precise about
where agent-native technology creates user value and where deterministic systems
must still own guarantees.

Agent-native technology should stay central in these areas:

- user-facing initiative and proactive behavior
- dynamic tool choice and tool chaining
- cross-domain reasoning and synthesis
- multi-agent decomposition where it materially improves outcomes
- voice, real-time, and ambient interfaces
- memory retrieval and contextual adaptation
- browser and computer-use capabilities when no better interface exists

Deterministic systems should stay central in these areas:

- approvals
- retries
- scheduling
- provisioning
- billing
- workflow state
- deletion and offboarding
- auditability and recovery

This is not a compromise. It is the architecture required to create a system
that feels magical without becoming structurally unreliable.

## Core Architecture Consequence: Hybrid Deterministic + Agentic

The right architecture for this vision is a hybrid:

### Deterministic layer

- data ingestion
- reconciliation
- policy enforcement
- scheduling
- retries
- billing
- tenant lifecycle
- notification delivery
- action execution

### Agentic layer

- natural language interpretation
- prioritization
- summarization
- hypothesis generation
- research
- explanation
- drafting actions

This separation is not optional. Production-grade agentic systems fail when the same free-form loop is allowed to own deterministic infrastructure responsibilities.

## Required Platform Primitives

### 1. Control Plane

The vision requires a proper control plane, not just tenant config files.

Minimum responsibilities:

- canonical tenant record
- desired versus observed state
- provisioning status
- billing and entitlement status
- integration inventory
- policy tier configuration
- operator-visible timeline of state transitions

This is the reusable core for future verticals.

### 2. Durable Workflow Orchestration

The product must support long-running, replayable, retry-safe workflows. Temporal fits this requirement well because it preserves workflow state and recovers after failure rather than forcing custom retry and repair logic into the app.

High-value workflows:

- tenant provisioning
- OAuth completion
- initial sync and backfill
- daily briefing
- alert evaluation and delivery
- human approval waits
- refund or operational action execution
- uninstall and data deletion

Sources:

- [Temporal docs](https://docs.temporal.io/)
- [Temporal overview](https://temporal.io/)

### 3. Policy and Approval Engine

The vision assumes several action modes:

- read only
- draft only
- approved write
- limited autonomous write

This cannot live only in prompts. It needs explicit runtime enforcement, auditability, and operator tooling.

Minimum capabilities:

- per-tool permission classes
- per-tenant policy overrides
- per-action approval requirements
- emergency kill switch
- rollback and compensation hooks where possible

OpenAI's current safety guidance reinforces this point: use clear policy guidance, keep approvals on for MCP tools, and treat private data leakage as a real risk even without an active attacker.

Sources:

- [OpenAI: Safety in building agents](https://developers.openai.com/api/docs/guides/agent-builder-safety)
- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)

### 4. Integration Broker

The vision wants many integrations, but production-grade agentic AI cannot treat integrations as a raw list of tools. There needs to be a broker between the agent layer and external systems.

Broker responsibilities:

- official-only or approved integration registry
- scoped credential injection
- tool allowlists
- read versus write separation
- argument validation and normalization
- approval gates
- audit logging
- rate limiting
- revoke and quarantine controls

This is essential if the platform is going to scale beyond Shopify without accumulating trust-boundary debt.

### 5. Identity and Channel Graph

The vision spans multiple delivery channels and eventually teams. That implies a normalized identity layer:

- tenant
- store or business
- human users
- delivery endpoints
- roles and approvals
- communication preferences

Without this, every new channel becomes a bespoke edge case.

### 6. Multi-Layer Memory

The vision already separates operational data, semantic memory, and temporal knowledge. That is correct and should be kept.

Required split:

- structured operational state for live business facts
- semantic memory for owner preferences and business context
- temporal knowledge for facts that change validity over time
- immutable audit/event history for what happened and why

This is more than "pick a vector store." It is a state-modeling problem.

### 7. Unified Observability

Production agentic systems require end-to-end traceability across workflows, model decisions, tool calls, and user-visible outcomes.

OpenTelemetry is the right baseline because it is vendor-neutral and supports traces, metrics, and logs with shared context propagation.

Minimum observability requirements:

- trace ID on every critical path
- model invocation spans
- tool invocation spans
- workflow state transitions
- approval events
- delivery attempts
- cost and token metrics
- replay and stuck-run visibility

Sources:

- [OpenTelemetry](https://opentelemetry.io/)

### 8. Evals and Trace Review

The vision cannot be operated safely on vibes. It needs eval-driven development and production feedback loops.

OpenAI's current eval guidance is directionally useful here: define objectives, collect representative datasets, define concrete metrics, run comparisons, and continuously evaluate. Anthropic's multi-agent research notes add an important point for state-mutating systems: end-state evaluation matters more than turn-by-turn scoring for many workflows.

Required eval layers:

- answer quality
- policy adherence
- tool selection quality
- approval correctness
- alert precision and recall
- briefing usefulness
- workflow completion success
- end-state correctness after multi-step actions

Sources:

- [OpenAI: Evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)
- [Anthropic: multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

### 9. Model Routing and Cost Governance

The vision includes front agents, background agents, specialized sub-agents, and eventually many tenants. That means model choice is an operating concern, not a prompt tweak.

Required capabilities:

- workload classes such as `fast`, `deep`, `research`, `tool-heavy`
- provider abstraction
- token and spend budgets
- per-tenant quota and degrade modes
- fallback behavior when premium models are unavailable or too expensive

The vision will not scale economically if every request uses the best model by default. Anthropic's multi-agent research write-up explicitly notes that multi-agent systems consume materially more tokens than chat interactions, so value and routing discipline matter.

Source:

- [Anthropic: multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

### 10. Security and Risk Governance

A cross-vertical platform needs a stable governance model that is broader than app security alone.

NIST AI RMF remains the best high-level structure here: govern, map, measure, and manage. OWASP's current GenAI work remains useful for operational threat categories such as prompt injection and insecure output handling.

Required governance areas:

- threat modeling per integration and action class
- incident response for model/tool failures
- prompt injection defenses
- output validation before side effects
- data minimization and retention controls
- tenant isolation and deletion guarantees
- human override and recovery paths

Sources:

- [NIST AI RMF: Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence)
- [OWASP Top 10 for LLM Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)

## Multi-Agent Is a Tool, Not the Center

The vision includes multiple specialized agents. That is reasonable, but it should be adopted selectively.

Use multi-agent patterns when:

- tasks are breadth-first and parallelizable
- separate context windows increase quality
- specialized prompts or tools materially improve outcomes
- the task value supports the cost

Do not use multi-agent patterns when:

- a deterministic workflow suffices
- a single agent can solve the task reliably
- the user value does not justify token amplification

This matters because the vision includes both low-risk operational flows and high-variance research tasks. They should not share the same orchestration pattern by default.

## What Is Actually Cross-Vertical

If the goal is to reuse this platform in many verticals, the shared platform should be:

- control plane
- workflow engine
- policy engine
- integration broker
- identity and channel layer
- memory services
- observability and evals
- model routing and cost governance

The vertical-specific layer should be:

- domain ontology
- domain data connectors
- domain actions
- domain-specific scoring, alerts, and summaries
- domain policy templates

This is the core portability boundary.

## What Should Not Be Hard-Coded Into the Platform

The vision document correctly describes product goals, but several implementation assumptions should be treated as replaceable:

- OpenClaw as the permanent runtime
- OpenClaw extensions as the center of the integration strategy
- any single provider for models, memory, or delivery
- any single messaging channel as the identity anchor

The product vision survives all of those being replaced. That is the right way to think about a multi-vertical platform.

## What This Means for Current Architecture Work

The immediate implication is not "build everything now." It is to make sure new work aligns with the platform boundary implied by the vision.

Priority rules:

1. Extract domain logic from runtime adapters.
2. Build control-plane and workflow primitives before broad capability expansion.
3. Treat policy tiers as product architecture, not prompt text.
4. Keep direct official APIs on the core trust path.
5. Add observability and evals before scaling autonomous actions.
6. Make every new vertical prove it can reuse the shared platform layers.

## Final Interpretation

The vision is not asking for a better chatbot. It is asking for a reusable operating system for domain-specific AI operators.

That operating system needs:

- deterministic workflows for business-critical operations
- bounded agent autonomy where reasoning actually adds value
- strong policy and approval enforcement
- durable state and memory separation
- vendor-neutral observability and model routing
- a clean split between shared platform and vertical domain packages

If those primitives are built well, Shopify becomes the first vertical rather than a one-off product. If they are skipped, every future vertical will become a bespoke rewrite wrapped around a different agent runtime.

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)
- [16 — Runtime Selection for Production](./16-runtime-selection-for-production.md)
- [17 — Integration Layer Selection for Production](./17-integration-layer-selection-for-production.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)
