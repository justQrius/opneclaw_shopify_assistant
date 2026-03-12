# Beta Vision and Offer

Date: 2026-03-11

## Purpose

This document defines what the OpenClaw Shopify assistant beta should actually
be in market terms.

It is not:

- a generic startup launch memo
- a feature backlog
- a replacement for execution gates or trust requirements

It is the product and go-to-market interpretation layer between:

- the product vision in [05](./05-full-product-vision.md)
- the beta gate system in [12](./12-execution-gates-beta-learning-ai-agents.md)
- the roadmap in [28](./28-execution-roadmap-and-program-plan.md)
- the hosted beta rollout model in [29](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
- the direct-install Shopify path in [10](./10-shopify-app-requirements.md)

## Core Decision

The beta should launch as a **managed design-partner program** for Shopify
owner-operators.

It should not launch as:

- a passive waitlist
- a mass-market self-serve product
- a generic "AI agents for ecommerce" offer
- a support-bot-first product

The design rule is:

> Launch as a high-trust, proof-heavy, founder-led beta with real operational
> value and explicit control boundaries.

## Why This Is The Right Beta Shape

This follows directly from the repo canon.

- [05](./05-full-product-vision.md) says the product is a personal AI business
  partner for store owners, not another dashboard.
- [12](./12-execution-gates-beta-learning-ai-agents.md) says fast delivery is
  allowed, blind delivery is not, and that G0/G1 gates outrank expansion.
- [28](./28-execution-roadmap-and-program-plan.md) says the project is now in
  production learning, not pure infrastructure building.
- [29](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
  defines managed beta as the first truly customer-facing hosted stage.
- [10](./10-shopify-app-requirements.md) commits to direct-install SaaS and to
  targeted acquisition rather than App Store browsing.

Inference:

The correct launch motion is not "ship less." The correct launch motion is:

- make the product legible fast
- make trust legible fast
- keep the approval boundary explicit
- learn from a small, high-signal cohort

## Beta Positioning

### Primary framing

OpenClaw should be positioned as:

> **A private AI operator for Shopify owners**

This is stronger than "assistant" alone because it implies ongoing operational
work, and safer than broad "autonomous agent" language because it does not imply
unbounded authority.

### Translation into concrete value

The positioning must be translated immediately into visible outcomes:

- daily brief
- proactive alerts
- ask-anything store intelligence
- approval-ready actions

The product should not be described primarily through:

- model names
- agent architecture
- MCP or workflow terminology
- "build your own agents" framing

## Who The Beta Is For

### Best-fit initial merchant profile

The first beta cohort should bias toward:

- Shopify owner-operators or very small store teams
- stores with enough activity to generate meaningful briefs and alerts
- merchants who feel real operational overload
- merchants willing to engage in a structured 4-week pilot
- merchants who value privacy, explicit control, and proactive help

### Poor-fit early cohort segments

Avoid over-indexing on:

- tiny hobby stores with too little signal
- very large or highly complex merchants who will immediately demand
  enterprise controls, deep integrations, and SLA posture the product does not
  yet support
- buyers looking primarily for a customer-support automation bot

## The Beta Offer

### Included in Beta 1

The beta promise should stay strong but narrow.

Included:

- daily owner brief
- proactive anomaly and operational alerts
- ask-anything store intelligence in the delivery channel
- approval-ready recommendations where action is appropriate
- private hosted tenant per merchant
- founder/operator-assisted onboarding
- direct feedback loop during the pilot

### Explicitly excluded or constrained

The beta should explicitly avoid overpromising.

Out of scope or tightly controlled:

- broad autonomous write actions
- general-purpose agent builder functionality
- broad customer-support automation as the headline promise
- open self-serve installation
- App Store distribution

### Product truth rule

Everything on the page and in outreach must describe what the current product
can do with confidence in the current bridge-stage architecture.

If a capability is:

- planned but not reliable
- gated by operator approval
- limited to selected pilot stores

then that limitation should be stated plainly.

## Beta Program Shape

### Recommended format

Run the beta as a **4-week design-partner pilot**.

Suggested structure:

- Week 0: kickoff and setup
- Week 1-2: value loop observation and issue triage
- Week 3: iteration and deeper workflow fit review
- Week 4: closeout, decision, and paid-pilot or continuation discussion

### Support cadence

Minimum touchpoints:

- kickoff call or walkthrough
- midpoint review
- closeout review

Optional:

- lightweight async check-ins if the merchant prefers channel-first interaction

### Merchant expectations

Each beta merchant should understand:

- this is a controlled beta
- they will get direct support
- they are expected to provide usage and feedback signal
- the product is designed to help run the store, not merely answer ad hoc
  questions

## Cohort Design

### Beta 1 size

Recommended cohort size:

- 8 to 12 stores

That is large enough to generate pattern diversity and small enough to keep the
feedback loop sharp.

### Selection criteria

Prioritize merchants by:

1. operational pain intensity
2. signal volume in the store
3. responsiveness and willingness to engage
4. fit with the current product promise
5. trust sensitivity that makes private hosted deployment a real advantage

### Segment diversity

The cohort should not be random.

Aim for modest diversity across:

- category
- SKU complexity
- order volume

without making the cohort so diverse that each merchant becomes a different
product.

## Offer Structure And Pricing Posture

### Recommended near-term posture

Do not lead with a general public pricing table yet.

The near-term beta offer should be framed as:

- design-partner beta
- limited cohort
- founder/operator-supported
- shaped collaboratively with participating stores

### Charging stance

Default recommendation:

- beta can start as free or discounted if the trust surface and merchant-facing
  dashboard elements are still being hardened
- once the loop is reliable, move to a paid pilot rather than a vague "free beta forever"

Inference:

A paid pilot is healthier than indefinite free access once the team can
confidently deliver repeated value. It improves engagement quality and forces
clarity on outcomes.

## Required Trust Surface For Public Beta Motion

Public beta outreach should not outrun trust fundamentals.

Before broad traffic push, these must exist in some merchant-facing form:

- privacy policy
- terms
- clear disconnect / offboarding path
- basic merchant-facing status/settings surface
- clear explanation of what the assistant can and cannot do
- reliable operator visibility when onboarding or provisioning fails

This is not bureaucratic overhead. It is exactly what G0 in
[12](./12-execution-gates-beta-learning-ai-agents.md) is trying to prevent:
avoidable trust failures during beta.

## Success Standard For Beta

The beta should not be judged primarily by:

- waitlist size
- page traffic
- social impressions

The real beta scorecard should be:

- qualified applications
- onboarding completion rate
- median time-to-first-value
- daily brief engagement
- alert usefulness
- weekly active stores
- evidence of `brief -> alert -> approved action -> measurable outcome`

This is the commercial expression of G1 and G2 from
[12](./12-execution-gates-beta-learning-ai-agents.md).

## What The Landing Page And Outreach Must Communicate

Every external surface should reinforce the same message:

- this product helps owners run their store
- it is proactive, not just reactive
- it is private and controlled
- it is already useful today
- beta access is limited because the team is optimizing for quality and learning,
  not vanity signup volume

## Recommended Operating Principles For Beta

1. Lead with proof, not abstraction.
2. Keep the beta promise narrower than the long-term vision.
3. Translate "AI operator" into briefs, alerts, answers, and approval-ready work.
4. Treat founder-led onboarding as a feature, not as an apology.
5. Avoid fake scarcity; if cohort limits are stated, they should be real.
6. Use the beta to validate one repeatable owner loop, not to please every edge case.

## What This Implies For Next Execution Work

The beta-launch surface naturally breaks into three execution slices:

1. trust surface
2. landing page and funnel
3. beta instrumentation and loop measurement

Those should be implemented as separate thin packets rather than one large
"launch beta" batch.

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [10 — Shopify Integration Requirements](./10-shopify-app-requirements.md)
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)
- [28 — Execution Roadmap and Program Plan](./28-execution-roadmap-and-program-plan.md)
- [29 — Hosted Beta Rollout Sequence and Bridge Host Access Model](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
- [31 — Landing Page Messaging and Structure](./31-landing-page-messaging-and-structure.md)
- [32 — Beta Funnel and Design-Partner Application](./32-beta-funnel-and-design-partner-application.md)
