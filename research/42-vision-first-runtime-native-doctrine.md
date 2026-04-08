# Vision-First, Runtime-Native Doctrine

Date: 2026-04-03

Superseded note (2026-04-07):
This doctrine remains valid in spirit but has been superseded by a deeper
correction in [51 — Operator Package Architecture And Custom Code
Correction](./51-operator-package-architecture-and-custom-code-correction.md).
The key advance in `51` over `42`: `42` said "use runtime-native capability
first" but still assumed custom operator layers were needed for cross-system
synthesis, meeting prep, inbox triage, etc. `51` grounds that same instinct in
an actual audit of both runtimes and the MCP ecosystem, and proves that the
agent IS the synthesis layer — most custom operator tools should not exist as
TypeScript at all. Read `51` as the current direction anchor; read `42` as the
valid earlier correction that `51` extends.

## Purpose

This note records a fundamental repo-level shift in how product, architecture,
research, packet planning, and implementation should work going forward.

The earlier doctrine established strong trust boundaries and durable
infrastructure instincts. That work was useful, but recent product dogfood and
owner direction made a deeper issue explicit:

> the repo has often reasoned from architecture downward instead of reasoning
> from the ideal operator product downward.

This document fixes that.

It should be read alongside:

- [05 — Full Product Vision](./05-full-product-vision.md)
- [35 — Composite Runtime Architecture](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [37 — Production Agentic Commerce Reality Check](./37-production-agentic-commerce-reality-check.md)
- [39 — Merchant Capability Map](./39-merchant-capability-map-peace-of-mind.md)
- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md)

## Decision Statement

The repo now adopts the following build philosophy:

1. **Vision and user experience first.**
   Start from the best merchant operator product we can imagine and justify.
   There is no artificial cap on the vision because of the current stack,
   current packets, or traditional software habits.

2. **Runtime-native first.**
   Hermes and OpenClaw are not thin shells to be heavily constrained up front.
   They are agent operating systems with broad native capability. The product
   should start by using that breadth.

3. **Architecture is demand-pulled, not pre-built.**
   Reliability, security, privacy, policy, audit, workflow, approval, and
   control-plane primitives should be added when the product surface or exposed
   authority proves they are needed, and only to the extent they are needed.

4. **Use existing open-source capability before custom layers.**
   Built-ins, official plugins, official skills, official MCP servers, official
   CLIs, and proven OSS building blocks should be evaluated before inventing
   custom architecture or wrappers.

5. **Constrain authority, not ambition.**
   The product should not be made small because future risk exists. The right
   control surface is authority and side effects, not merchant question shapes
   or pre-emptive product narrowing.

## The New Build Order

Old order:

1. define control layers
2. define trust boundaries
3. define architecture primitives
4. carefully expose a limited product surface

New order:

1. define the ideal merchant operator experience
2. define the workflows that make that experience real
3. use native runtime and ecosystem capability aggressively
4. dogfood the surface on real prompts and real operating loops
5. add reliability/security/privacy/approval primitives where the product
   proves they are needed

This is a different way of thinking, not just a different packet.

## What This Means In Practice

### Product and workflow planning

Start from:

- what the merchant should be able to ask
- what the operator should proactively do
- what the assistant should feel like
- what a 10-star version of the workflow looks like
- how repeated merchant behavior could become a durable personalized routine

Do **not** start from:

- currently available wrappers
- current policy model
- current narrow packet shape
- what feels easy to harden first

### Architecture and implementation

The default question becomes:

> "What is the best operator product we can credibly ship with today's
> runtimes and ecosystem?"

Only after that:

> "What do we need to add or harden so this product is safe, reliable, and
> private enough for the authority it actually has?"

### Security, privacy, and reliability

These still matter. They are not downgraded.

But they are now treated as:

- authority-specific hardening
- side-effect-specific hardening
- maturity-specific hardening

Not as:

- reasons to pre-limit the product surface by default

Examples:

- broad read and research capability may need very little custom architecture
- refunds, messaging customers, money movement, or ad spend changes may need
  strong approvals, audit, rollback, and policy
- authenticated browser actions may need domain/session controls
- cross-tenant data access may need stronger isolation than read-only browsing

The hardening follows the real capability and risk, not the other way around.

## Runtime-Native Product Model

Hermes and OpenClaw should be treated as the main product OS surfaces.

That means the repo should bias toward:

- native messaging, memory, browser, delegation, skills, plugins, cron, hooks,
  MCP, and workflow affordances
- official runtime ecosystem integrations
- existing OSS capability layers where they are good enough

Custom code should concentrate on the parts that are actually ours:

- merchant/operator workflow logic
- authority and approval policy
- high-trust domain adapters
- audit/state models where authority exists
- parity between Hermes and OpenClaw

The product should not feel like:

- a custom architecture with a runtime bolted on top

It should feel like:

- a merchant operator built out of strong runtimes plus thin custom trust logic

## Keep, Shrink, Replace

### Keep

- the product vision
- merchant-workflow-first framing
- dual-runtime parity direction
- runtime freshness and changelog discipline
- official capability sourcing
- the principle "agentic at the surface, constrained at the authority boundary"

### Shrink

- speculative architecture work before product pressure exists
- prompt-shaped tool choreography
- pre-emptive control-plane expansion where no exposed authority justifies it
- custom wrappers for problems already solved by runtime-native or official OSS

### Replace

- architecture-first sequencing with vision-first sequencing
- "minimum safe surface" thinking with "maximum compelling product, then harden"
- custom-first integration instincts with runtime/ecosystem-first evaluation

## Implications For Packets

Future packets should now be shaped in this order:

1. merchant workflow or operator loop
2. target product feel
3. native runtime/ecosystem capability to use
4. required custom domain logic
5. required authority hardening
6. evals that prove the product got closer to the vision

Packets should explicitly answer:

- what is the ambitious end-state for this workflow?
- what can Hermes/OpenClaw already do natively here?
- what official plugin/skill/MCP/CLI/OSS option exists?
- what custom code is still actually necessary?
- what authority/risk does this slice create?
- what hardening is justified now, not eventually?

Packets should also avoid a common failure mode:

- turning workflow anchors into hard user-facing lanes

The merchant should still be able to begin anywhere, and the product should
stay open-ended at the surface even when implementation is sequenced through a
few common workflow anchors.

## Immediate Repo-Level Consequence

The current direction should no longer be framed as:

- building more narrow orchestration and control abstractions first

It should be framed as:

- expanding the operator surface toward the real product
- using runtimes and ecosystem capabilities more fully
- introducing thin custom reliability/security/privacy primitives only when the
  exposed workflow requires them

## Closing Principle

The repo should now reason like this:

> dream at the product surface, build with the runtime, and harden only where
> real authority begins
