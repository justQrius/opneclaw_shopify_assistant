# Merchant Operator Workflows And Product Surface

Date: 2026-04-03

## Purpose

This note turns the recent merchant-perspective research into a concrete product
surface and workflow design.

It answers:

- what the operator should do in the owner's daily and weekly life
- what the interface should feel like
- which workflows matter most
- what capabilities and integrations those workflows require
- where bounded action actually becomes necessary

This is the bridge from:

- merchant reality
- vision and UX doctrine
- broad capability thinking

to:

- future packet design
- feature sequencing
- implementation priorities

Important framing:

- the workflows below are design scaffolding, not hard UX lanes
- the surface should stay open-ended and agentic
- merchants should be able to begin anywhere
- repeated merchant behavior should evolve into personalized durable routines

Read this alongside:

- [39 — Merchant Capability Map: Peace of Mind](./39-merchant-capability-map-peace-of-mind.md)
- [40 — Merchant Capability Implementation Map](./40-merchant-capability-implementation-map.md)
- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md)
- [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md)
- [43 — A Day In The Life Of A Shopify Owner: Before AI vs With AI Operator](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md)

## The Product Surface Standard

The product should not feel like:

- a dashboard in chat
- a query bot with better access
- a bundle of tools the merchant has to orchestrate
- a workflow wizard that expects the merchant to start in the correct lane

It should feel like:

> a live operator that watches the business, organizes attention, investigates
> broadly, prepares next moves, and takes bounded action when allowed

The merchant should feel:

- informed without hunting
- in control without doing everything manually
- protected from noise
- supported in decision-making
- able to move fast without losing trust

## Open-Ended Entry, Not Preset UX Lanes

The merchant should be able to begin from anywhere:

- a direct question
- a vague concern
- a pasted link or screenshot
- an order problem
- a customer issue
- a strategic idea
- "handle this"

The product should not assume the merchant is consciously entering:

- a mode
- a workflow
- a tool path

Those are implementation and design aids for us.

The lived UX contract should be:

> bring me anything about my business, and act like an operator

## Workflows Should Emerge, Not Just Be Predefined

The common workflows in this doc are useful because they represent repeated
merchant value loops.

But the strongest product will not stop at generic workflows.

It should also:

- observe repeated merchant behavior
- notice recurring sequences and approval patterns
- learn merchant preferences, thresholds, and tone
- suggest reusable routines
- gradually convert repeated work into merchant-specific durable workflows

Examples:

- "You usually approve restock notices under this threshold immediately."
- "Every Friday you ask for a weekly review and next-week priorities."
- "When a VIP has a delayed order, you prefer replacement first, refund second."
- "You normally compare competitor launches against our top 5 products."

That is a major product opportunity in the agentic era:

- personalization
- memory
- routine formation
- durable operator behavior

## Surface Building Blocks, Not Fixed Modes

The surface still needs recognizable operating behaviors, but they should be
treated as building blocks, not rigid user-facing modes.

The merchant does not need to think:

- "I am now in Brief mode"
- "I am now in Investigate mode"

The agent should move fluidly between these behaviors as needed.

### Brief

The operator proactively tells the owner:

- what changed
- what matters now
- what is risky
- what is newly urgent
- what is already prepared

This is the "answers find you" mode.

### Investigate

The owner asks anything naturally:

- "Why are sales down?"
- "Anything weird?"
- "Compare us to this competitor."
- "What changed since yesterday?"

The operator investigates across relevant systems and returns:

- findings
- evidence
- uncertainty
- next decisions

### Prepare

The operator drafts work before action:

- customer replies
- refund recommendations
- reorder drafts
- supplier communication
- campaign adjustments
- strategy memos

This is where the product starts feeling like leverage.

### Approve

The operator asks for approval only where judgment or risk matters.

This is not friction by default. It is a trust boundary.

Examples:

- refund over threshold
- inventory change
- customer-contact send
- paid campaign change
- supplier order submission

### Run

The operator executes what it is trusted to execute:

- automatically where policy allows
- after approval where necessary

This is where the product stops being assistive only and starts becoming truly
operational.

## The 7 Core Merchant Workflow Anchors

These are the most important workflow anchors for product design and sequencing.

They are not the only valid merchant journeys, and they should not become hard
entry points that constrain the surface.

### Workflow 1: Morning Operating Brief

#### Merchant job

"Tell me what I should care about today."

#### Product behavior

The operator should arrive with:

- overnight sales and trend context
- urgent exceptions
- risks and opportunities
- what changed
- prepared actions

#### What it should feel like

One coherent message that reduces uncertainty immediately.

#### Capabilities needed

- `store_read`
- `metrics_read`
- `changes_read`
- `attention_queue`
- later `payments_read`, `support_read`, `marketing_read`

#### When action becomes necessary

- low-risk auto actions
- prepared drafts for higher-risk actions

### Workflow 2: Exception Triage

#### Merchant job

"What is broken or urgent right now?"

#### Product behavior

The operator should:

- identify the issue
- determine impact
- group affected customers/orders/products
- prepare the right response path

#### Typical exception classes

- unfulfilled orders
- stockout risk
- delayed shipments
- failed payments
- bad reviews
- return spikes
- fraud/dispute anomalies

#### Capabilities needed

- `store_read`
- later `payments_read`
- later `support_read`
- `workspace_read` for policies/runbooks

#### When action becomes necessary

- refund draft
- replacement shipment approval
- customer message draft/send
- inventory or ad adjustment

### Workflow 3: Catalog And Merchandising Copilot

#### Merchant job

"How healthy is our catalog, and what should we improve?"

#### Product behavior

The operator should:

- inspect product readiness
- flag weak or incomplete pages
- identify winners that are out of stock or under-promoted
- compare with competitor pages and offers
- suggest merchandising improvements

#### Capabilities needed

- `store_read`
- `browser_research`
- `web_research`
- later `marketing_read`

#### When action becomes necessary

- draft product-page changes
- prepare launch or promotion recommendations
- propose inventory or pricing actions

### Workflow 4: Customer And Support Copilot

#### Merchant job

"Who needs attention, and what should we say or do?"

#### Product behavior

The operator should:

- triage inbox/support demand
- distinguish routine from high-touch cases
- identify VIP or at-risk customers
- draft responses in the owner's tone
- recommend refunds, replacements, or escalations

#### Capabilities needed

- `store_read`
- later `support_read`
- later `customer_memory`
- `workspace_read` for policies and tone

#### When action becomes necessary

- send reply
- issue refund
- open support/escalation case
- trigger win-back or save action

### Workflow 5: Inventory And Supplier Copilot

#### Merchant job

"What do I need to reorder, fix, or renegotiate?"

#### Product behavior

The operator should:

- forecast stock risk
- identify late or risky inbound supply
- estimate impact on upcoming demand
- prepare supplier communication or PO drafts
- tie supply issues to customer and campaign consequences

#### Capabilities needed

- `store_read`
- later `supplier_read`
- later `shipping_read`
- `workspace_read` for supplier terms and past notes

#### When action becomes necessary

- send PO
- update inventory
- notify customers
- adjust promotions or content

### Workflow 6: Growth And Competitive Intelligence

#### Merchant job

"What should we do to grow, and what is changing around us?"

#### Product behavior

The operator should:

- monitor competitors and category changes
- relate market moves to the owner's current store
- spot underexploited demand or attention
- help draft campaigns, offers, and strategy

#### Capabilities needed

- `web_research`
- `browser_research`
- `store_read`
- later `marketing_read`
- later `payments_read`

#### When action becomes necessary

- campaign drafts
- pricing/promo recommendations
- budget shifts
- launch plans

### Workflow 7: Weekly Business Review And Next-Week Plan

#### Merchant job

"What happened this week, what did we learn, and what should happen next?"

#### Product behavior

The operator should:

- summarize the week
- explain wins, misses, and trends
- connect actions to outcomes
- list unresolved issues
- draft next-week priorities

#### Capabilities needed

- `store_read`
- `metrics_read`
- `changes_read`
- `workspace_read`
- later multi-system reads across payments, support, marketing

#### When action becomes necessary

- create plans
- queue initiatives
- schedule follow-ups
- open next-step work

## The Ideal Telegram Surface

The first owner-facing surface can still be Telegram, but it should feel less
like a chat utility and more like an operator thread.

### What it should sound like

Not:

- "I found 3 orders."
- "I cannot do that."
- "Use this tool / ask this differently."

Instead:

- "I checked the store, support, and the public web. Two things matter."
- "The main issue is stock pressure on your best seller."
- "I drafted the customer update and reorder path."
- "You only need to decide whether we move now or wait until tomorrow."

### What it should show repeatedly

- what it checked
- what matters
- what is proposed
- what needs approval
- what is still being tracked
- what it has learned about how this merchant prefers to operate

### What it should avoid

- making the owner think in tool shapes
- exposing routing mechanics
- acting timid when it already has enough evidence
- presenting raw data without operational meaning
- forcing the merchant into narrow canned workflows
- resetting context instead of building merchant-specific continuity

## Capability Families The Product Actually Needs

The right way to think about capability is not one tool per use case.

The operator needs broad families it can draw from dynamically.

### Read / Investigate Plane

- `store_read`
- `metrics_read`
- `changes_read`
- `workspace_read`
- `web_research`
- `browser_research`
- later `payments_read`
- later `support_read`
- later `marketing_read`
- later `supplier_read`
- later `shipping_read`

### Prepare Plane

- `draft_response`
- `draft_refund`
- `draft_reorder`
- `draft_supplier_note`
- `draft_campaign_change`
- `draft_strategy_memo`

### Action Plane

- `refund_action`
- `inventory_action`
- `message_send`
- `campaign_action`
- `supplier_action`

These should be controlled by approval and policy, not by question restriction.

### Personalization And Routine Plane

The operator also needs merchant-specific adaptive capability, for example:

- preference memory
- threshold memory
- tone memory
- recurring task detection
- routine suggestion
- durable routine execution after confirmation

This is how the product grows from:

- broad generic agent

to:

- this merchant's operator

## Integration Implications

To make the surface real, the product cannot remain Shopify-only.

### Shopify remains the base layer

Needed for:

- products
- inventory
- orders
- customers
- store metrics
- basic changes and attention

### First high-value adjacent systems

#### Stripe

Why first:

- real money visibility
- disputes and refunds
- payment failures
- fee truth

#### Support system

Why early:

- huge time sink
- direct customer pain
- strong visible leverage

#### Email / CRM

Why early:

- retention and recovery
- segments and campaigns
- customer communication continuity

#### Ads / marketing systems

Why after that:

- useful, but less core than ops/cash/support for the first operator loop

## Approval Model From The Merchant's Perspective

Approvals should feel like leverage, not bureaucracy.

### Tier 0: Fully read and investigate

No approval required.

Examples:

- checking the store
- reading docs
- browsing public competitor pages
- comparing internal and external evidence

### Tier 1: Draft and prepare

No approval required to prepare.

Examples:

- refund recommendation
- customer reply draft
- reorder draft
- campaign adjustment proposal

### Tier 2: Low-risk bounded execution

Auto or pre-approved within clear policy.

Examples:

- pausing a clearly failing ad under a low-risk budget rule
- sending routine restock notifications

### Tier 3: Explicit approval required

Examples:

- refund or credit
- customer-contact send for sensitive cases
- inventory mutation
- supplier order submission
- budget or pricing changes

## What "Magical" Actually Means Here

For this product, magical does not mean:

- hiding all decisions
- pretending the agent is infallible
- doing everything automatically from day one

It means:

- broad freedom at the surface
- high initiative
- low cognitive overhead
- the feeling that the operator already did the work
- the owner only touching the decisions that matter
- the product adapting to this merchant over time instead of staying generic

## What To Build First

If we design from merchant life instead of architecture convenience, the first
major product sequence should be:

1. Morning operator brief that already prepares actions
2. Exception triage with draft response/recovery flows
3. Customer/support copilot
4. Inventory/supplier copilot
5. Weekly business review and plan
6. Then broader growth/competitive/operator strategy loops

This sequence is better than starting with abstract controller layers or narrow
research helpers because the merchant will feel the difference immediately.

But even while sequencing this way, we should preserve an open-ended surface.

The right interpretation is:

- build strong workflow anchors first
- keep the conversational/operator surface general
- let merchant-specific routines emerge from use

## Closing

The right question for every next packet is:

> "Which merchant workflow becomes dramatically more alive, peaceful, and
> high-leverage if we ship this?"

If a proposed capability does not clearly improve one of the workflows above,
it is probably not close enough to the real product surface yet.

At the same time, no packet should accidentally harden those workflows into the
only ways the product can be used.
