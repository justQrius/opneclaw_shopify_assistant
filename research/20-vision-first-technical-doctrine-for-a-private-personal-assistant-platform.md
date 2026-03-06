# Vision-First Technical Doctrine for a Private Personal Assistant Platform

Date: 2026-03-06

## Purpose

The product vision should be stable even when the agent ecosystem is not.

Frameworks, SDKs, MCP servers, model providers, agent runtimes, and "agent-native"
infrastructure are changing quickly. If the platform is designed around today's
tooling fashion, it will become brittle. If it is designed around the product
vision and desired outcomes, it can absorb tooling change without losing direction.

This document defines the doctrine that all technical choices should map back to.

## Market Direction Constraint

Current market movement matters, but it should influence the doctrine in the
right way.

The durable signals from current agentic products and vendor platforms are:

- users increasingly want systems that do work, not only answer questions
- visible outputs, progress, and artifacts increase trust and adoption
- long-running and background execution are becoming normal expectations
- interoperability is becoming a real layer, with MCP now and A2A emerging
- sandboxes, observability, evals, and governed execution are becoming baseline
  production requirements

This doctrine therefore assumes that the platform must remain:

- outcome-oriented rather than chat-only
- artifact- and workflow-aware rather than prompt-centric
- protocol-aware without becoming protocol-dependent
- adaptable as the agent-native stack changes

## The Vision

The long-term product is:

> A truly personal, private, secure, reliable AI assistant that can operate on
> your behalf, adapt to specific domains, and remain trustworthy enough to become
> part of your daily life and business operations.

That means:

- personal, not generic
- private by default, not surveillance-shaped
- secure by design, not bolted on later
- reliable enough for recurring real work
- extensible across domains without rebuilding the whole system
- adaptable as the agent ecosystem evolves

## The Desired Outcomes

Everything technical should serve these outcomes:

### 1. Personal

The assistant should know the user's preferences, routines, constraints, goals,
relationships, and current operating context well enough to reduce repeated setup
and repeated explanation.

### 2. Private

The user should feel that their assistant works for them, not for an advertising
network, a data marketplace, or an uncontrolled plugin ecosystem.

### 3. Secure

The assistant must preserve confidentiality, limit blast radius, resist prompt
injection and tool abuse, and expose clear approval boundaries for sensitive actions.

### 4. Reliable

The assistant should not disappear, lose state, double-execute actions, silently
skip important flows, or produce random operational behavior under routine failures.

### 5. Actionable

The assistant must eventually do useful work, not only answer questions. That
requires safe tool use, policy enforcement, and durable workflows.

### 6. Extensible

A new vertical should mostly add new domain connectors, actions, ontology, and
policies, not force a rewrite of the platform core.

### 7. Replaceable at the Edge

Models, runtimes, frameworks, channels, and integration protocols should be
replaceable. The user relationship, product policy, and durable state model should not be.

### 8. Magical User Experience

The assistant should feel agentic, proactive, and unusually capable. It should
not feel like a rigid workflow app wearing an AI skin.

## Core Product Axioms

These are the non-negotiable design axioms.

### Axiom 1: The assistant is a product, not a wrapper around a model

The value is not "access to a model with tools." The value is a trustworthy,
stateful, policy-governed operating layer around real work.

### Axiom 2: Private beats viral

The product should optimize for trust, continuity, and user reliance, not for
maximum data collection or lowest-friction growth loops.

### Axiom 3: Reliability beats novelty

A smaller set of capabilities that work repeatedly is more valuable than a large
set of flashy capabilities that fail unpredictably.

### Axiom 3a: Magic matters

The product still needs to feel magical. Reliability is not the opposite of
magic; reliability is what makes magic believable.

### Axiom 4: Policy must exist outside the prompt

Approval requirements, access levels, action classes, retention rules, and kill
switches must be enforced by systems, not merely described in prompts.

### Axiom 5: Deterministic systems own side effects

LLM reasoning can propose and prioritize. Deterministic systems should own
identity, entitlements, retries, billing, scheduling, and side-effectful execution.

### Axiom 6: Structured state is not memory

Operational truth, semantic memory, temporal knowledge, and audit logs are
different system concerns and should remain separate.

### Axiom 7: The platform is shared, domains are modular

The reusable platform owns orchestration, policy, identity, memory, observability,
and evaluation. A domain package owns its ontology, connectors, actions, and rules.

### Axiom 8: Assume models will absorb generic intelligence features

The moat should not be:

- generic prompting
- generic summarization
- generic retrieval wrappers
- generic search or research wrappers
- generic tool-calling shells

The durable value should live in:

- trust boundaries
- workflow ownership
- domain semantics
- policy and approvals
- data governance
- embedded operating context

## Technical Doctrine

### 1. Architecture Doctrine

The architecture should be hybrid, not purely agentic.

Guiding rule:

> Agentic at the product surface. Deterministic at the trust boundary.

Deterministic platform responsibilities:

- control plane
- durable workflow execution
- provisioning and lifecycle management
- policy and approval enforcement
- integration brokerage
- credential handling
- audit and observability
- scheduling and retry semantics
- state transitions and compensations

Agentic responsibilities:

- interpretation of user intent
- explanation and summarization
- prioritization across candidate actions
- research and synthesis
- drafting messages, plans, or proposed actions
- choosing among allowed tools when dynamic reasoning is needed

This keeps the experience agentic while preventing the product from delegating
critical guarantees to free-form loops.

The reason for this split is stable. Anthropic's guidance still strongly favors
simple, composable patterns, workflows for predictable tasks, and agents only
when flexibility is truly needed. Temporal's durability model reinforces the same
conclusion for long-running operational flows.

Sources:

- [Anthropic: Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Temporal Docs](https://docs.temporal.io/)

### 2. Tooling Doctrine

Tools should be chosen by trust boundary, determinism, and auditability, not by hype.

Preferred hierarchy:

1. Direct native API/SDK call inside trusted application code
2. Official MCP server behind a broker and policy layer
3. Official CLI wrapped by trusted service code
4. Controlled shell or bash in sandboxed internal workers
5. Browser automation or computer use as a last resort

Interpretation:

- Native APIs are best for core business flows because they are explicit,
  typed, testable, and easier to govern.
- MCP is good for bounded interoperability, especially when the vendor owns
  the server or clearly supports the protocol.
- CLIs are useful when they represent the vendor's most mature interface, but
  they should remain behind internal adapters rather than becoming direct agent tools.
- Bash and local shell are engineering primitives, not product trust primitives.
- Browser automation is the fallback for systems without good interfaces, not a center of gravity.

Important nuance:

The goal is not to ban CLI, shell, or MCP. The goal is to place each mechanism
at the correct trust boundary.

Agent-native technologies remain important here. The doctrine is not anti-MCP,
anti-CLI, or anti-computer-use. It is anti-confused-boundary design.

Sources:

- [MCP Architecture](https://modelcontextprotocol.io/specification/2024-11-05/architecture/index)
- [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [Anthropic: Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)

### 3. Agent Pattern Doctrine

Use the least autonomous pattern that achieves the outcome.

Pattern order:

1. Single-shot structured generation
2. Retrieval plus structured generation
3. Predefined workflow with model steps
4. Single agent with bounded tools
5. Multi-agent only when decomposition clearly improves results

Multi-agent is justified when:

- tasks can be parallelized
- different specialists materially improve quality
- context separation reduces interference
- the task value justifies extra token cost and operational complexity

Multi-agent is not justified when:

- the flow is deterministic
- the success path is known in advance
- one agent already performs well enough
- the user will not perceive enough additional value to justify cost

Source:

- [Anthropic: How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

### 4. Security Doctrine

A private assistant platform should assume:

- prompt injection will happen
- tools will be misused if boundaries are weak
- users will eventually over-trust the assistant
- vendors and protocols will evolve faster than internal policy docs

Security posture:

- least privilege by default
- explicit policy tiers for read, draft, approved write, limited auto-write
- per-tenant or per-user scoped credentials
- output validation before side effects
- audit logs for all sensitive decisions and actions
- emergency disable and revoke paths
- no uncontrolled plugin trust boundary for core flows
- isolation strong enough to prevent cross-tenant leakage

Relevant external guidance remains aligned with this:

- MCP documents emphasize confused deputy, token passthrough, SSRF, session hijack,
  and scope minimization risks.
- OWASP GenAI guidance continues to treat prompt injection and insecure output handling
  as core categories.
- NIST AI RMF remains the right governance frame for trustworthiness rather than a narrow checklist.

Sources:

- [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [OWASP Top 10 for LLM Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [NIST AI RMF Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence)

### 5. Privacy Doctrine

Privacy is not just encryption and secret storage. A truly personal assistant must
minimize exposure by design.

Required privacy properties:

- data minimization by workload
- scoped retention windows
- deletion and uninstall guarantees
- separation between operational data, semantic memory, and audit history
- no unnecessary centralization of raw sensitive data
- clear operator access boundaries
- avoid using user data to improve the system unless explicitly governed

The product should be able to explain:

- what data it stores
- why it stores it
- how long it stores it
- who can access it
- how to delete or revoke it

### 6. Infrastructure Doctrine

Infrastructure should be selected for isolation, durability, replay, observability,
and operator clarity.

Platform primitives that should remain stable:

- control plane database
- durable workflow engine
- object storage for artifacts and evidence
- ephemeral coordination layer
- secret/vault integration
- observability stack
- evaluation pipeline
- sandbox boundary for risky execution

Infrastructure should be "agent-native" only where that produces clear operational value.

That means:

- use workflow infrastructure because agentic systems need durable, replay-safe flows
- use trace-native observability because agent behavior spans multiple services and tools
- use isolated worker or sandbox patterns where shell, browser, or code execution is unavoidable
- do not adopt "agent-native" infrastructure merely because it is branded for agents

The correct question is not "is it agent-native?" The correct question is "does it improve
trust, control, observability, and recovery for this product shape?"

Sources:

- [Temporal Docs](https://docs.temporal.io/)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs/)

### 7. Engineering Doctrine

Engineering practices should assume non-determinism at the model layer and determinism
at the system boundary.

Required practices:

- strong schemas for tool inputs and outputs
- contract tests for integrations
- replay and idempotency tests for event flows
- policy tests for write gating and approvals
- eval suites for quality and safety behavior
- production trace review for important failures
- offline fixtures and replays for debugging
- shadow or dual-run validation before major runtime shifts
- clear rollback strategies for all side-effectful changes

Anthropic's tool-writing guidance is especially relevant here: tool descriptions,
specs, strict data models, and evaluation-driven iteration materially affect agent reliability.

Source:

- [Anthropic: Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)

### 8. Development Doctrine

The way the team builds should reflect the instability of the ecosystem.

Rules:

- keep framework-specific code thin
- put business logic behind stable internal interfaces
- prefer adapters over entanglement
- treat runtime migrations as expected, not exceptional
- design with observability from day one
- version prompts, policies, tools, and evals together
- document why a tool or framework was chosen, not only what was chosen

This is how the platform stays adaptable while the market changes.

## Technology Selection Framework

When evaluating any new framework, protocol, library, infra product, or tool,
judge it against the vision first.

### Tier 1: Outcome Fit

Does it improve one or more of:

- privacy
- security
- reliability
- personal context quality
- safe actionability
- cross-vertical reuse

If not, it is not a priority.

### Tier 2: Boundary Fit

Where does it sit?

- inside the core trust boundary
- behind an adapter
- in internal developer tooling only
- in experimentation only

The deeper it sits in the trust boundary, the higher the bar.

### Tier 3: Replaceability

Can we remove it later without rewriting the platform?

Good candidates:

- have clear interfaces
- avoid trapping domain logic
- preserve data portability
- do not require product identity to depend on them

### Tier 4: Operational Proof

Can we observe, test, rate-limit, audit, replay, and disable it?

If not, it is not ready for core production.

### Tier 5: Ecosystem Volatility

If the space is moving quickly, prefer:

- protocols over products
- adapters over deep embeddings
- boring system boundaries over magical abstractions

### Tier 6: Model-Substitution Resilience

Ask:

- if frontier models got much better, would this layer become more valuable or less?
- are we building on model progress, or merely renting a temporary gap in model capability?
- if the vendor shipped this feature natively, what durable value would remain?

## What Should Stay Stable as Technology Changes

These should remain stable even as the ecosystem evolves:

- product vision
- policy tiers
- trust boundaries
- data model categories
- workflow semantics
- identity model
- audit requirements
- evaluation standards
- platform-versus-domain split

## What Should Be Allowed to Change

These should remain replaceable:

- agent runtime framework
- specific model providers
- memory implementation details
- channel providers
- integration protocols at the edge
- orchestration wrappers and helper SDKs
- developer-facing toolchains

## Strategic Implication

The company should think of itself as building:

> a trustworthy personal operating layer for humans and businesses

not:

> an assistant app built on whatever agent framework is currently popular

That framing is what will let the platform survive the next wave of changes in
MCP, agent runtimes, model providers, infra vendors, and "agent-native" tools.

## Final Doctrine

The vision leads to a simple rule:

> Build the platform around trust, policy, durability, and portability. Let the
> agent ecosystem plug into that architecture, not define it.

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [19 — Vision to Platform Requirements for Production Agentic AI](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
- [16 — Runtime Selection for Production](./16-runtime-selection-for-production.md)
- [17 — Integration Layer Selection for Production](./17-integration-layer-selection-for-production.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
- [27 — Research Consolidation and Canonical Map](./27-research-consolidation-and-canonical-map.md)
