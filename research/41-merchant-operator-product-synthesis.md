# Merchant Operator Product Synthesis

Date: 2026-04-03

Update note:
This synthesis remains useful for its merchant-workflow-first framing and the
two-plane model (read/investigate vs action/authority). However, the repo has
since adopted a deeper correction in [51 — Operator Package Architecture And
Custom Code Correction](./51-operator-package-architecture-and-custom-code-correction.md).
Read `51` as the current direction anchor. The key advance: `51` proves that
most custom operator tools should not exist as TypeScript — the agent IS the
synthesis layer when given the right tools and system prompt.

## Purpose

This note consolidates the recent direction work across:

- [37 — Production Agentic Commerce Reality Check](./37-production-agentic-commerce-reality-check.md)
- [38 — Dual-Runtime Strategy and Capability Matrix](./38-dual-runtime-capability-matrix.md)
- [39 — Merchant Capability Map: Peace of Mind](./39-merchant-capability-map-peace-of-mind.md)
- [40 — Merchant Capability Implementation Map](./40-merchant-capability-implementation-map.md)
- `.handoff/DECISIONS.md` (`D014`, `D016`, `D017`, `D018`, `D019`)

Its job is to turn several good but partially overlapping documents into one
working synthesis for product direction, packet planning, and implementation
discipline.

This is not a replacement for the canonical platform doctrine in [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
or the architecture in [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md).
It is the current product-program bridge between the vision and the next packet
sequence.

---

## What Is Now Clear

### 1. The architecture is not the main problem anymore

The project has already proven the hardest foundation:

- runtime surface can be separated from business authority
- durable workflows exist outside the chat runtime
- broker/domain boundaries work
- the owner can already use a real product on the Hermes host

The current limitation is not "can this architecture work?"

It is:

> "The product surface still feels much narrower than the grand vision."

### 2. The product has under-shipped the operator surface

The recent dogfood and research align on the same diagnosis:

- the system is still too query-shaped
- the owner still thinks in missing capabilities too often
- it is still much stronger at reading than at helping the business move
- it still does not feel like a true business partner

### 3. Merchant framing is more useful than tool framing

The most important planning shift from [39](./39-merchant-capability-map-peace-of-mind.md)
and [40](./40-merchant-capability-implementation-map.md) is this:

- plan around merchant outcomes first
- map capabilities and integrations second

The right merchant-facing buckets are:

- **Peace of mind**
- **Time savings**
- **Superpowers**

That is a better planning lens than:

- store tools
- research tools
- browser tools
- runtime feature buckets

That does **not** mean the product surface should become a fixed set of
predefined merchant workflows.

The stronger interpretation is:

- merchant outcomes should guide planning
- broad capability families should support arbitrary entry points
- repeated merchant behavior should be allowed to evolve into personalized
  durable routines over time

### 4. The control model should constrain authority, not question types

This is the most important recent correction and is already aligned with `D019`.

The system should allow broad, dynamic investigation across the business, while
constraining:

- secrets
- authenticated sessions
- writes
- money movement
- publishing/contact actions
- durable side effects

It should not depend on:

- predefined question categories
- fixed source recipes for specific prompts
- one helper tool per scenario

---

## What The Product Should Feel Like

The target product is not:

- a safe Shopify query bot
- a chat dashboard
- a collection of narrow tools with good logs

The target product is:

> a merchant operator that watches the business, investigates broadly,
> tells the owner what matters, prepares next steps, and later executes bounded
> actions with approval

In practical terms, the merchant experience should feel like:

- "What should I care about today?"
- "Why did this happen?"
- "Check what competitors are doing."
- "Compare that to our store."
- "Draft what we should do next."
- "Go ahead after I approve."

That means the product should be:

- **general at the question layer**
- **broad at the read/investigate layer**
- **strict at the authority layer**
- **proactive at the experience layer**
- **continuous across time**
- **personalized through repeated use**

---

## Two-Plane Model

The recent discussions and research converge on a two-plane model.

### Read / Investigate Plane

Broad, dynamic, and agentic.

Examples:

- store reads
- workspace/docs/code reads
- public web search
- public browser inspection
- later analytics, CRM, support, payments, accounting, ads

This plane should optimize for:

- breadth
- dynamic tool choice
- evidence gathering
- source labeling
- stop conditions
- initiative

### Action / Authority Plane

Narrow, explicit, brokered, approval-gated, and durable.

Examples:

- refunds
- order edits
- inventory changes
- campaign changes
- customer contact sends
- supplier communications
- durable external actions

This plane should optimize for:

- approvals
- thresholds
- audit logs
- reversibility
- circuit breakers
- durable execution

The core product mistake to avoid is trying to use action-plane caution as the
main design rule for the read/investigate plane.

---

## Runtime Policy: What Is Settled vs What Is Proposed

### Settled now

Current repo decisions still say:

- [D014](../.handoff/DECISIONS.md) — Hermes is the primary runtime surface
- OpenClaw is the rollback/reference runtime
- runtime-neutral business layers remain the real core

That is the current adopted doctrine.

### Proposed by newer research

[38](./38-dual-runtime-capability-matrix.md) argues for active dual-runtime
parity and ongoing version/freshness tracking for both Hermes and OpenClaw.

That proposal is strategically attractive, but it is **not yet adopted doctrine**
because it partially conflicts with `D014`.

So the correct interpretation right now is:

- runtime parity is a serious proposal
- it should influence future planning
- but it still requires an explicit repo-level decision if adopted

### Practical interim rule

Even before a parity decision, packets should increasingly classify work as:

- runtime-neutral core
- Hermes adapter work
- OpenClaw adapter work
- parity implications

That keeps the repo honest about portability without pretending parity is
already fully agreed doctrine.

---

## Official Capability Sourcing Rule

Recent research also sharpened a useful implementation rule:

For each capability, evaluate in this order:

1. official built-in runtime capability
2. official plugin
3. official skill
4. official MCP server
5. official CLI
6. custom wrapper / custom integration

This does **not** replace engineering judgment. It creates a default sourcing
order so packets and implementations stop reinventing things blindly.

Examples already relevant to this repo:

- `agent-browser` was available as an official CLI and skills ecosystem, which
  made it a good fit for bounded browser research before building a bespoke
  browser subsystem
- Stripe official MCPs should be considered before building Stripe-specific
  custom plumbing from scratch

This rule belongs in future packet drafting and implementation notes even
before it is promoted into doctrine.

---

## What Must Change In Packet Planning

Future packets should start from:

1. **merchant need**
2. **operator workflow**
3. **authority/risk tier**
4. **best-fit implementation method**
5. **runtime adapter implications**

Not from:

1. a runtime feature we want to expose
2. a new narrow tool we could add
3. a prompt class we want to route

This implies three practical planning standards.

### A. Merchant workflow first

Each packet should describe the merchant workflow it changes, for example:

- morning brief with prepared actions
- refund handling with approval
- competitor comparison with store context
- customer support triage and draft response

### B. Capability family second

Packets should talk about:

- `store_read`
- `workspace_read`
- `web_research`
- `browser_research`
- later `payments_read`, `support_read`, `marketing_read`
- and eventually `action_request`

Not one helper per phrasing.

### C. Authority tier explicit

Every capability should state whether it is:

- read-only
- draft-only
- low-risk auto
- threshold-gated
- explicit approval only

That is the real control surface.

---

## Recommended Program Shape From Here

### WP-038

Treat as a transitional packet, not the end-state model.

Its value is:

- proving broader runtime tiers safely
- generating evidence for the next capability-freedom controller

It should not define the final product shape.

### WP-039

Should become the first real **capability-freedom controller** packet.

Its job:

- let the agent use broad read/investigation capabilities more naturally
- reduce tool-shaped UX
- improve dynamic orchestration with budgets/provenance
- prepare the surface for multi-system operator behavior

### WP-040

Should become the first real **approval-gated action plane** packet.

Its job:

- introduce a few high-value, reversible, merchant-visible actions
- likely draft-first and approval-first
- prove the operator loop, not just action plumbing

### After that

The next high-value systems are likely:

1. Stripe
2. customer support
3. Klaviyo/email
4. accounting
5. ads

That ordering matches both merchant pain and implementation leverage.

---

## Concrete Success Standard

We should judge progress less by "how many capabilities exist" and more by
whether the owner can do these things naturally:

1. Ask almost any business question without thinking in tool shapes
2. Get a proactive answer with grounded evidence
3. Ask for comparison across store + external context
4. Receive a draft next step or prepared action
5. Approve or reject that action in a bounded way
6. Trust that broad investigation does not imply broad unsafe authority

If those are true, the product is finally getting close to the grand vision.

---

## What To Treat As Reference Going Forward

### Keep active as strategic references

- [05 — Full Product Vision](./05-full-product-vision.md)
- [35 — Composite Runtime Architecture](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [37 — Production Agentic Commerce Reality Check](./37-production-agentic-commerce-reality-check.md)
- [39 — Merchant Capability Map: Peace of Mind](./39-merchant-capability-map-peace-of-mind.md)
- [40 — Merchant Capability Implementation Map](./40-merchant-capability-implementation-map.md)
- `.handoff/DECISIONS.md` (`D016` through `D019`)

### Treat as proposal/reference, not adopted doctrine yet

- [38 — Dual-Runtime Strategy and Capability Matrix](./38-dual-runtime-capability-matrix.md)

Reason:

- useful policy ideas
- but runtime-parity implications still need explicit reconciliation with
  current adopted runtime doctrine

---

## Final Synthesis

The recent work does **not** say the architecture was wrong.

It says:

- the architecture is now strong enough
- the product surface is still too limited
- merchant-outcome planning is a better guide than tool-first planning
- the right next leap is broad capability freedom plus bounded action
- not more narrow helper surfaces

That is the current product-program reset.
