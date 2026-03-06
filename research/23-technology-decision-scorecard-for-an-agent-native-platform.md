# Technology Decision Scorecard for an Agent-Native Platform

Date: 2026-03-06

## Purpose

This document defines a reusable scorecard for choosing:

- agent runtimes
- orchestration layers
- integration mechanisms
- sandbox and browser infrastructure
- memory systems
- observability and eval tooling
- developer tooling and engineering practices

The scorecard exists so decisions do not drift toward hype, convenience, or
whoever wrote the best marketing page last week.

It should also account for durable market signals. A technology should not be
selected only because it is popular, but recurring adoption patterns can reveal
real product requirements such as background execution, artifact delivery,
reviewability, protocol interoperability, or sandboxed execution.

## Scoring Rule

Every decision should be evaluated in this order:

1. Hard gates
2. Weighted score
3. Boundary placement
4. Migration and rollback plan

If a candidate fails a hard gate, do not rescue it with a strong weighted score.

## Hard Gates

The candidate is rejected if any of these are true for the intended placement.

### Universal Hard Gates

- cannot be reasonably observed in production
- cannot be disabled or rolled back cleanly
- forces critical business logic into framework-specific internals
- creates unacceptable tenant or data boundary risk
- has licensing terms incompatible with the intended product use
- lacks a realistic maintenance path

### Core Trust Boundary Hard Gates

Apply these when the technology would sit inside:

- the policy broker
- runtime core
- control plane
- workflow layer
- core domain adapters

Reject if:

- it requires unrestricted shell or host authority
- it hides side effects behind opaque abstractions
- it cannot enforce approvals or permission boundaries
- it does not support strong auditability
- it makes provider or vendor lock-in effectively irreversible

### Experimental / Edge Layer Hard Gates

Apply these when the technology is only for:

- sandbox workers
- browser fallback
- developer tooling
- cohort-limited experiments

Reject if:

- it cannot be isolated
- it cannot be rate-limited
- it cannot be attached to traces or artifacts

## Weighted Scorecard

Score each category from `1` to `5`.

- `1` = poor
- `3` = acceptable
- `5` = excellent

Use the weights below for core production decisions.

| Category | Weight | What it means |
| --- | --- | --- |
| Outcome fit | 20 | Improves privacy, security, reliability, personal context, safe actionability, or cross-vertical reuse |
| Trust-boundary fit | 20 | Appropriate for the layer where it will live |
| Operability | 15 | Observable, replayable, rate-limitable, debuggable, disable-able |
| Replaceability | 15 | Can be swapped later without rewriting core product logic |
| Security and privacy posture | 10 | Supports least privilege, scope control, auditability, data minimization |
| Ecosystem maturity | 10 | Real docs, maintenance activity, production evidence |
| Developer ergonomics | 5 | Speed, clarity, quality of implementation experience |
| Cost efficiency | 5 | Reasonable at expected scale relative to value |
| Product-pattern fit | 5 | Supports durable agentic product patterns such as background work, reviewable outputs, governed execution, or interoperability |

Total possible weighted score: `525`

Interpretation:

- `445-525`: strong default choice
- `365-444`: viable with known tradeoffs
- `285-364`: use only with specific justification
- `<275`: not recommended

## Boundary Placement Check

After scoring, answer:

1. Where does this technology live?
2. Is that the deepest layer it needs to live in?
3. Could it be pushed outward behind an adapter or broker?
4. If frontier models absorbed more generic capability next year, would this still
   remain a durable product layer?

Placement levels:

- `L1` core trust boundary
- `L2` internal platform service
- `L3` isolated execution tier
- `L4` developer tooling only
- `L5` experiment only

The same technology may be acceptable at `L3` and unacceptable at `L1`.

## Category-Specific Guidance

### A. Runtime / Agent Framework

What to score heavily:

- structured tool support
- framework lock-in risk
- thin adapter friendliness
- support for human approval steps
- provider neutrality
- eval and tracing ergonomics

Important question:

- does this runtime improve the assistant experience without trying to become the whole platform?

Examples of scorecard interpretation:

- a strong runtime can still be rejected if it forces core domain logic into graph-specific or framework-specific constructs

### B. Workflow / Durable Orchestration

What to score heavily:

- replay safety
- human-in-the-loop support
- failure recovery
- observability
- idempotency friendliness

Important question:

- can this run the boring but critical flows that must not break?

### C. Integration Mechanism

Candidates:

- direct API/SDK
- official MCP
- CLI adapter
- sandboxed shell
- browser automation

What to score heavily:

- auditability
- argument control
- approval support
- vendor accountability
- blast radius

Important question:

- is this the safest and clearest way to achieve the capability?

### D. Sandbox / Browser Infra

What to score heavily:

- isolation
- teardown
- artifact capture
- network policy
- cost control
- traceability

Important question:

- does this make risky execution manageable or merely possible?

### E. Memory / Knowledge Layer

What to score heavily:

- inspectability
- separation of concerns
- retrieval quality
- retention control
- deletion support

Important question:

- does this improve personal continuity without turning the system into an opaque blob?

### F. Observability / Evals Tooling

What to score heavily:

- trace coverage
- vendor neutrality
- integration with workflows and tools
- production debugging utility
- release-gate utility

Important question:

- can this help us understand why the system acted the way it did?

## Standard Evaluation Template

Use this template for any major decision:

```md
Candidate:
Category:
Intended placement:

Hard gates:
- Pass / Fail:
- Notes:

Weighted scores:
- Outcome fit:
- Trust-boundary fit:
- Operability:
- Replaceability:
- Security and privacy posture:
- Ecosystem maturity:
- Developer ergonomics:
- Cost efficiency:
- Product-pattern fit:

Weighted total:

Model-substitution resilience:

Why this is better than the next-best option:

Known risks:

Migration / rollback plan:

Decision:
```

## Current Default Recommendations

These are current defaults, not eternal truths.

### Runtime

- Default direction: PydanticAI
- Backup direction: LangGraph
- Bridge only: OpenClaw

### Workflow

- Default: Temporal

### Integration hierarchy

1. direct official API/SDK
2. official MCP behind broker
3. official CLI behind adapter
4. sandboxed shell
5. browser automation

### Core data and observability

- Postgres
- Redis
- object storage
- OpenTelemetry

### Sandbox and execution

- isolated workers plus sandbox provider
- browser automation provider only for fallback/high-value cases

## Example Scorecard Snapshots

### Example 1: Official MCP server for a non-core integration

Expected outcome:

- often scores well if brokered behind policy
- may fail if proposed as a direct unrestricted tool surface

Interpretation:

- acceptable at `L2` or `L3`
- often unacceptable at `L1` without broker controls

### Example 2: Browser automation for a core business workflow

Expected outcome:

- may score high on capability coverage
- usually scores lower on reliability, auditability, and replaceability

Interpretation:

- acceptable as fallback path
- poor default for the main product data plane

### Example 3: New agent framework with impressive demos

Expected outcome:

- may score high on ergonomics and novelty
- often weak on replaceability, operability, or boundary fit

Interpretation:

- do not adopt because it "feels agent-native"
- adopt only if it materially improves outcome fit and survives the hard gates

## Review Cadence

Because the ecosystem is changing quickly, the scorecard itself should be reviewed:

- every quarter
- when a major architecture decision is reopened
- when a new category of tooling becomes relevant
- when market adoption reveals a durable new product pattern that affects user expectations

The vision and doctrine should change slowly. The scorecard can evolve faster.

## Final Rule

The most important question is always:

> Does this technology help us build a more personal, private, secure, reliable,
> and magical assistant without trapping the platform inside it?

And immediately after that:

> If the underlying models get much better, does this layer become more valuable,
> or does it disappear?

If the answer is no, the decision should not proceed.

## Related Documents

- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [21 — Agent-Native Stack Map for Production-Grade Personal Assistants](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)
- [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
- [27 — Research Consolidation and Canonical Map](./27-research-consolidation-and-canonical-map.md)
