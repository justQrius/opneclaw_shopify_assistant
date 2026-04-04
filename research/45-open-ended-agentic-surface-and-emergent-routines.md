# Open-Ended Agentic Surface And Emergent Routines

Date: 2026-04-04

## Purpose

This note records an important correction to how the product surface should be
designed.

The merchant operator should not be modeled as:

- a fixed menu of workflows
- a fixed set of user-facing modes
- a structured assistant that expects the merchant to enter through predefined
  lanes

It should be modeled as:

> a broad agentic surface that can accept arbitrary business input, use broad
> capabilities dynamically, and gradually turn repeated merchant behavior into
> personalized durable routines

This note exists so future packets do not accidentally collapse the product
surface into a workflow wizard.

Read this alongside:

- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md)
- [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md)
- [43 — A Day In The Life Of A Shopify Owner: Before AI vs With AI Operator](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md)
- [44 — Merchant Operator Workflows And Product Surface](./44-merchant-operator-workflows-and-product-surface.md)

## Core Thesis

The best merchant operator product is:

- open-ended at the surface
- broad in capability
- personalized through use
- structured beneath the surface
- authority-gated where side effects begin

That means:

- the owner should be able to start anywhere
- the system should decide how to investigate and prepare
- common workflows should help us design and sequence the product
- but those workflows should not become the only valid UX paths

## Arbitrary Entry Is The Default

The merchant might begin with:

- a direct question
- a concern
- an idea
- a pasted link
- a screenshot
- an order number
- a complaint
- a strategy thought
- "handle this"

The surface should accept all of these naturally.

The system should not depend on the merchant first identifying:

- the right workflow
- the right tool family
- the right mode
- the right product area

That is exactly where an agentic product should outperform traditional software.

## Workflows Still Matter, But As Scaffolding

Workflows are still useful because:

- they reveal repeated merchant value loops
- they help prioritize implementation
- they help us evaluate whether the product is becoming more useful

But they are scaffolding for:

- design
- sequencing
- packet selection
- evaluation

They are not the primary UX contract.

The primary UX contract is:

> bring the operator anything about the business, and it should know how to
> help

## The Real Product Opportunity: Emergent Routines

Agentic AI creates a much better opportunity than fixed workflow software:

- repeated behavior can be learned
- merchant preferences can be remembered
- approvals can become patterned
- routines can be suggested and later made durable

This is how the product moves from:

- generic operator

to:

- this merchant's operator

## What The System Should Learn Over Time

The operator should gradually learn:

- the merchant's tone
- escalation preferences
- refund thresholds
- supplier habits
- meeting rhythms
- weekly review habits
- campaign preferences
- what counts as urgent
- what should be auto-handled versus surfaced

Examples:

- "You usually approve refund drafts under $50 immediately."
- "You prefer replacement over refund for VIP shipping issues."
- "You ask for a weekly review every Friday morning."
- "You typically want competitor launches compared against our best sellers."
- "You want inventory issues escalated before ad issues."

This is not just memory. It is operational personalization.

## Routine Lifecycle

Durable routines should emerge through a clear lifecycle:

### 1. Observation

The operator notices repeated behavior:

- same question pattern
- same approval pattern
- same sequence of steps
- same timing or trigger

### 2. Suggestion

The operator proposes a reusable routine:

- "You do this often. Want me to treat this as a standard operating routine?"

### 3. Confirmation

The merchant approves the routine shape:

- thresholds
- triggers
- tone
- escalation rules
- approval requirements

### 4. Durable Execution

The routine becomes reusable:

- manually invoked
- triggered by a schedule
- triggered by an event
- triggered by a condition

### 5. Evolution

The routine is not frozen forever.

It should be:

- inspectable
- editable
- resumable
- refinable
- revocable

## Product Surface Implications

If this is the right model, the surface should optimize for:

### 1. General conversation first

The merchant should talk to it naturally.

### 2. Broad capability underneath

The operator should have broad read/investigate capability across:

- store
- workspace/docs
- web
- browser
- later payments, support, CRM, ads, suppliers, shipping

### 3. Memory with merchant specificity

The system should remember more than facts.

It should remember:

- patterns
- preferences
- routines
- open loops
- unfinished decisions

### 4. Routine suggestion as a feature

The product should proactively say:

- "This looks like a reusable routine."

That is a major surface feature, not just an internal optimization.

### 5. Authority beneath the surface

The merchant should feel broad freedom.

The true restrictions should be:

- write authority
- money movement
- customer contact
- authenticated operations
- destructive changes

Those should be governed by approval and policy, not by shrinking the question
surface.

## Runtime Implications

This framing fits the repo's runtime-native doctrine well.

Hermes and OpenClaw are strong fits because they already support:

- open-ended conversation
- tool composition
- memory
- skills/plugins/MCP
- browser and web work
- scheduling and automation
- background behavior

That means the product should use them as broad operator surfaces first, then
add custom layers where needed for:

- merchant-specific routines
- authority control
- audit and approval
- durable routine/state models

## Packet Implications

Future packets should avoid being framed like:

- "add workflow X as the new UX lane"
- "add mode Y as the primary interaction contract"

Better framing:

- strengthen the open-ended operator surface
- expand capability breadth
- improve personalization and merchant-specific memory
- add routine observation and suggestion
- add bounded execution beneath the surface

## Good And Bad Signs

### Good signs

- merchants can ask arbitrary things naturally
- the operator responds with coherent business help
- repeated behaviors start becoming reusable routines
- the product feels more like a real operator over time

### Bad signs

- the merchant has to learn the product map first
- the operator feels like a set of mini-apps
- the UX starts sounding like "go to this workflow"
- repeated merchant behavior never compounds into better assistance

## Closing

The right product direction is:

> open-ended at the surface, personalized through use, durable through routine,
> and constrained only where real authority begins

That is a better north star than either:

- narrow workflow UX
- or generic agent sprawl with no memory and no durable routines
