# Execution Roadmap and Program Plan

Date: 2026-03-06

Historical note:
This roadmap captured an earlier, more architecture-first execution sequence.
Use it as historical context only where helpful. Current product-program
direction should be taken from:

- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md)
- [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md)
- `.handoff/DECISIONS.md`

## Purpose

This document is the missing layer between:

- long-term strategy in `research/`
- day-to-day execution in `.handoff/`

It is not a giant master plan.
It is a compact program roadmap that defines:

- what phase the project is in now
- what outcomes matter next
- what sequence makes sense
- what should intentionally wait

Use it to guide backlog and work-packet selection.

## Current Program State

The project is no longer in discovery-only mode.

The current state is:

- the vision, doctrine, architecture, and stack direction are now documented
- the engineering operating system is in place
- the multi-agent workflow is formalized
- the Shopify assistant plugin exists as the first real vertical implementation
- there is no active execution packet yet after the research and process build-out

That means the project is now in:

> Transition from research/alignment into production-first execution.

## Program Rule

> Keep the roadmap stable enough to guide priority, but let exact execution
> emerge through thin work packets, production learning, and review.

## What This Roadmap Optimizes For

1. Getting to a real deployable production loop quickly
2. Learning from production-like use, not just local development
3. Preserving the current Shopify investment while reducing long-term lock-in
4. Building toward a reusable assistant platform, not only a one-off plugin

## Phase Map

### Phase A: Production Baseline

Primary goal:

- establish one repeatable, observable, production-like deployment path

Success looks like:

- deployment path is documented and repeatable
- secrets and runtime configuration are controlled
- ingress and webhook handling are production-safe
- logs and operational checks exist
- the team can ship, verify, and roll back a thin slice with confidence

### Phase B: Production Learning Loop

Primary goal:

- prove one high-value Shopify loop in a deployed environment

Success looks like:

- a beta-safe merchant flow works end-to-end
- one or more stores can receive real briefs, alerts, and approved actions
- failures are observable
- evals and operational checks catch regressions before broad rollout

### Phase C: Platform Extraction

Primary goal:

- split durable Shopify domain logic from OpenClaw-coupled adapter code

Success looks like:

- a framework-agnostic Shopify core boundary exists
- OpenClaw-specific code is more clearly isolated
- migration cost stops increasing

### Phase D: Control Plane and Durability

Primary goal:

- move production authority out of the assistant shell

Success looks like:

- control-plane responsibilities are explicit
- durable workflow orchestration is introduced
- policy, audit, approvals, scheduling, and retries are no longer runtime-local accidents

### Phase E: Runtime Transition

Primary goal:

- move toward the long-term runtime shape without losing business logic

Success looks like:

- the extracted Shopify core can be driven by a thinner runtime
- OpenClaw remains a bridge or comparison baseline, not the product center

## Horizon Plan

### Now

Program outcome:

- production baseline for the Shopify-first assistant

Priority outcomes:

- deployment baseline
- production environment and secret flow
- ingress and webhook hardening
- observability and smoke-check baseline
- first repeatable deploy/verify/rollback loop

Likely packet themes:

- deployment setup and runtime management
- production-safe webhook and ingress path
- logs, traces, and operator checks
- deployment smoke tests
- first real cloud bridge host
- remote operator access model and deployment stack choice

### Next

Program outcome:

- prove a real production learning loop and reduce lock-in risk

Priority outcomes:

- one validated merchant value loop
- eval baseline for agent behavior
- clearer boundary between Shopify core and OpenClaw adapter code
- reduced dependence on runtime-local scheduling and implicit operational behavior

Likely packet themes:

- brief/alert/action loop hardening
- eval harness for key assistant behaviors
- Shopify core extraction seams
- workflow and policy boundary tightening

### Later

Program outcome:

- evolve the Shopify-first product into a reusable platform substrate

Priority outcomes:

- control plane services
- durable workflow engine
- runtime transition path
- multi-vertical readiness

Likely packet themes:

- tenancy, policy, and credential control-plane work
- Temporal-class workflow introduction
- runtime adapter migration
- broader platform capabilities that remain aligned with the doctrine

## Explicit Non-Priorities Right Now

These are intentionally not the default focus for the next phase:

- broad feature expansion before deployment baseline exists
- multi-vertical expansion before Shopify proves the production loop
- deep investment in OpenClaw-specific surfaces that increase migration cost
- speculative agent features without a production learning hypothesis
- premature platform complexity that is not needed for the next thin slice

## Dependency Rules

The sequence should follow these dependencies:

1. production baseline before broad feature expansion
2. observability and rollback before high-risk experimentation
3. proven merchant loop before large platform expansion
4. Shopify core extraction before major runtime transition
5. control plane and durable workflows before broad automation authority

## How This Connects To Work Packets

This roadmap does not replace `.handoff/`.

It should guide:

- what enters `BACKLOG.md`
- what becomes the next active packet
- what gets deferred

Default rule:

- roadmap chooses the important outcomes
- work packets choose the smallest next slice

## Immediate Next Step

`WP-011` and `WP-012` are complete.

The next immediate step is `WP-013`:

- first real cloud OpenClaw bridge host

That packet should explicitly define:

- cloud provider choice
- remote access model for Codex, Claude Code, OpenCode, and owner
- deployment stack shape
- secret injection model
- webhook ingress model
- smoke-check and rollback path on the real host

See also:

- [29 — Hosted Beta Rollout Sequence and Bridge Host Access Model](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)

## Outcome Standard

Roadmap progress should be measured in outcomes, not activity.

Good signs:

- a slice ships
- it is observable
- it teaches something useful
- it reduces risk or unlocks the next phase

Bad signs:

- more documents but no deployed learning
- more features but no production confidence
- more runtime coupling but no platform leverage

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [27 — Research Consolidation and Canonical Map](./27-research-consolidation-and-canonical-map.md)
- [29 — Hosted Beta Rollout Sequence and Bridge Host Access Model](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
