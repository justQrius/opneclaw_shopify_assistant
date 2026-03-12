# Beta Funnel and Design-Partner Application

Date: 2026-03-11

## Purpose

This document defines how prospects should move from interest to qualified beta
merchant, and what the design-partner application should capture.

It covers:

- funnel shape
- traffic and source strategy
- application structure
- qualification logic
- operator review cadence
- early beta metrics

It does not cover:

- landing page copy in detail
- implementation-specific frontend code
- CRM internals or billing implementation details

## Funnel Principle

The goal is not to maximize signups.

The goal is to convert the right Shopify merchants into a high-signal beta
cohort that can validate the value loop in
[12](./12-execution-gates-beta-learning-ai-agents.md).

That means the funnel should optimize for:

- fit
- clarity
- trust
- speed to first value
- operator visibility

## Recommended Funnel Shape

### Stage 1: Interest

Prospects arrive from:

- founder-led outreach
- warm introductions
- agency or consultant referrals
- selective community participation
- later, broader launch surfaces such as Product Hunt

### Stage 2: Qualification

The prospect either:

- applies for beta
- books a walkthrough

These are complementary, not competing, paths.

### Stage 3: Review

The operator team reviews the application and decides:

- accept
- hold for later
- reject as poor fit

### Stage 4: Structured onboarding

Accepted merchants move into:

- onboarding
- first-value activation
- 4-week design-partner pilot

### Stage 5: Closeout decision

At the end of the pilot:

- continue
- convert to paid pilot
- extend for one bounded iteration
- offboard

## Primary Funnel Motion

Recommended public motion:

- primary: `Apply for beta`
- secondary: `Book a walkthrough`

Why:

- the application captures fit and expectations
- the walkthrough supports high-intent merchants who want a human conversation
- together they reduce both low-quality signups and unnecessary friction

## Traffic Strategy For The First Cohort

### Highest-priority channels

1. warm intros
2. founder/operator outbound
3. partner and agency referrals
4. selective participation in Shopify-adjacent communities

### Lower-priority channels at first

- broad paid acquisition
- high-volume social promotion
- Product Hunt as the main source of first design partners

Inference:

The first cohort should be recruited, not merely "captured."

That is more aligned with a trust-heavy vertical product than volume-first
growth tactics.

## Founder-Led Outreach Strategy

### The first 25 prospects

Build an initial target list of roughly 25 merchants.

Bias toward:

- warm intros first
- merchants with visible operational complexity
- merchants likely to care about proactive business monitoring
- merchants who can actually give feedback

### Outreach posture

Lead with:

- a specific owner problem
- one or two proof assets
- a short explanation of the beta shape

Do not lead with:

- generic AI excitement
- long product explanations
- cold feature inventories

### Suggested outreach sequence

1. Short initial message with the core offer and fit.
2. Follow-up with a sample brief or alert.
3. Follow-up with the pilot structure and what participation means.
4. Final close-the-loop message.

## Design-Partner Application Goals

The application should do three things:

1. measure fit
2. set expectations
3. capture onboarding-relevant context early

It should be short enough to complete in a few minutes, but structured enough to
screen out weak fits.

## Recommended Application Fields

### Merchant and store basics

- name
- email
- store URL
- store category
- store team size

### Operational fit

- approximate order volume band
- approximate monthly revenue band
- top 3 operational pain points
- how they currently monitor store performance
- whether they currently receive proactive alerts anywhere

### Product-fit signals

- what they would most want help with first:
  - daily brief
  - proactive alerts
  - inventory risk
  - sales anomaly detection
  - store Q&A
  - approval-ready recommendations
- preferred delivery channel
- comfort level with read-only first
- comfort level with approval-gated actions later

### Beta-program fit

- willingness to participate in a 4-week pilot
- willingness to give feedback
- willingness to attend kickoff and midpoint sessions
- desired start timing

### Optional qualification notes

- agency or consultant partner involvement
- current tools in use
- special operational constraints

## Example Application Questions

Useful example wording:

- "What are the top 3 things you wish someone was watching for you every day?"
- "How do you currently notice when something important changes in your store?"
- "Which would be most valuable first: daily brief, proactive alerts, store Q&A, or approval-ready recommendations?"
- "Are you open to starting with read-only insights and adding approval-gated actions later?"

These questions are better than generic "tell us about your business" prompts
because they map directly to product fit.

## Qualification Rubric

### Accept now

Strong fit:

- clear operational pain
- enough store activity for signal
- strong beta engagement willingness
- aligned with current product promise
- no obvious mismatch with the trust boundary

### Hold

Possible fit later:

- interesting store but poor timing
- weak immediate pain but strong long-term relevance
- store is promising but onboarding load is too high for the current cohort

### Reject

Poor fit:

- hobby-level store with too little signal
- buyer expects unsupported autonomy or support-bot-first functionality
- low willingness to engage in feedback or structured pilot cadence

## Operator Review Cadence

Applications should not disappear into an inbox.

Recommended review process:

- review on a defined cadence, at least twice weekly
- make decisions quickly
- respond with:
  - accepted
  - not now
  - need short fit call

The application process should itself demonstrate operational competence.

## Walkthrough Path

The walkthrough path is for:

- high-intent prospects
- referrals
- merchants who want to understand trust and workflow before applying

The walkthrough should not become a mandatory bottleneck for everyone.

It is a secondary path, not the primary funnel.

## Onboarding Handoff Into The Product

Once accepted, the merchant should move into a clean onboarding sequence:

1. confirm fit and pilot scope
2. complete store connection
3. activate tenant
4. verify first-value delivery
5. start the 4-week pilot clock

The funnel is only successful if it hands off into a measurable first-value flow.

## Early Funnel Tooling

Recommended near-term tool layers:

- landing page + app shell: Next.js
- analytics and funnel instrumentation: PostHog
- application form: Tally
- scheduling: Cal.com
- lifecycle email: Loops
- CRM / deal tracking: Attio

These are recommendations, not permanent commitments.

The stack should optimize for:

- speed
- instrumentation
- low operator overhead
- later convergence with the product app

## Funnel Metrics That Matter

### Top-of-funnel

- unique qualified visitors
- application conversion rate
- walkthrough booking rate

### Mid-funnel

- application acceptance rate
- onboarding start rate
- onboarding completion rate
- time-to-first-value

### Beta quality

- weekly active stores
- daily brief engagement
- useful alert rate
- action approval rate
- merchant-reported time saved

### Business signal

- pilot continuation rate
- paid-pilot conversion rate
- reasons for rejection or drop-off

These metrics matter more than vanity counts such as raw email captures.

## Beta Operations Rules

1. Keep the funnel honest about the current product state.
2. Do not treat every applicant as a likely customer.
3. Preserve the approval boundary in both copy and workflow.
4. Capture enough context early so onboarding is not blind.
5. Instrument the funnel from day one.

## Recommended Immediate Outputs

The first implementation slice should produce:

- one public beta application form
- one walkthrough booking path
- one operator-visible application queue or CRM pipeline
- one acceptance/rejection workflow
- one basic funnel instrumentation layer

## Related Documents

- [30 — Beta Vision and Offer](./30-beta-vision-and-offer.md)
- [31 — Landing Page Messaging and Structure](./31-landing-page-messaging-and-structure.md)
- [12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md)
- [28 — Execution Roadmap and Program Plan](./28-execution-roadmap-and-program-plan.md)
- [29 — Hosted Beta Rollout Sequence and Bridge Host Access Model](./29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md)
