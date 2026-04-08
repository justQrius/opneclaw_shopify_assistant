# Entrepreneur Capability Substrate Coverage Map

Date: 2026-04-06

Correction note (2026-04-07):
The substrate selection ladder in this document (section "Substrate Selection
Ladder") remains valid. However, the assumption that "custom repo code last"
still means "custom repo code for operator layers" has been corrected by
[51 — Operator Package Architecture And Custom Code
Correction](./51-operator-package-architecture-and-custom-code-correction.md).
The current doctrine is: custom repo code is justified only for the Shopify
Admin plugin, system prompt, trust boundaries, onboarding, tenant lifecycle,
and routine spec format. Everything else should be system prompt instructions
+ official MCP servers + native runtime skills. The "Current Installed Reality"
section below describes the state before the doc-51 correction; the deprecated
tool files it lists (admin-tools, finance-tools, review-tools, memory-tools,
followup-tools, supplier-tools) should be replaced, not strengthened.

## Purpose

This note corrects a planning drift that showed up after `WP-041` through
`WP-044`.

Those packets proved that adding one capability lane at a time works, but they
also exposed a larger structural truth:

- the merchant-life research describes a much broader operator surface than the
  repo currently has installed substrate for
- the repo has already implemented a strong Shopify surface plus a thin Google
  Workspace lane
- many of the merchant/operator jobs described in `43`, `44`, and `46` still do
  not have corresponding installed tools, plugins, skills, or ecosystem
  substrate

An additional correction is necessary:

- the planning frame should not stop at "merchant store operations"
- the real target is the entrepreneur's full operating life:
  - store and business operations
  - administrative work around the business
  - strategic founder work
  - personal operating support where it affects their ability to run the
    business

So before pushing further into additional task slices or broader action loops,
the program should deliberately map:

1. merchant needs and use cases
2. the capability families required to satisfy them
3. the best agent-native substrate for each family
4. what is already installed versus still missing

This note exists to make that map explicit and to reset sequencing around it.

Important correction:

The rule is not "OpenClaw-native first" in all cases.

The rule is:

- best agent-native solution first
- runtime-native only when it is actually the strongest option for that family
- otherwise use the strongest official or proven agent-usable substrate

Read this alongside:

- [39 — Merchant Capability Map: Peace of Mind](./39-merchant-capability-map-peace-of-mind.md)
- [40 — Merchant Capability Implementation Map](./40-merchant-capability-implementation-map.md)
- [41 — Merchant Operator Product Synthesis](./41-merchant-operator-product-synthesis.md)
- [43 — A Day In The Life Of A Shopify Owner: Before AI vs With AI Operator](./43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md)
- [44 — Merchant Operator Workflows And Product Surface](./44-merchant-operator-workflows-and-product-surface.md)
- [45 — Open-Ended Agentic Surface And Emergent Routines](./45-open-ended-agentic-surface-and-emergent-routines.md)
- [46 — Daily Admin Load And Agentic Admin Opportunities](./46-daily-admin-load-and-agentic-admin-opportunities.md)
- [47 — Runtime-Native Admin And Operator Use Cases From The OpenClaw Ecosystem](./47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md)
- [49 — Admin Integration Substrate Strategy For WP-041](./49-admin-integration-substrate-strategy-for-wp-041.md)

Holistic interpretation requirement:

- `39` defines the peace-of-mind, time-savings, and superpowers framing
- `40` maps merchant needs to implementation methods
- `41` and `42` define the current product and doctrine synthesis
- `43` and `44` define lived entrepreneur/operator life and product surface
- `45` prevents the plan from collapsing into fixed workflow UX
- `46` ensures admin life around the business is treated as core

## The Correction

The right question is not:

> "Which next prompt class should we optimize now?"

The right question is:

> "What full merchant/operator capability surface do we want, and which tools,
> plugins, skills, MCP servers, official CLIs, or other agent-usable substrate
> must exist for that surface to actually be possible?"

That means the next planning layer should be:

- capability-family first
- substrate/install map second
- task packets third

Not:

- keep selecting one more narrow task packet
- then discover mid-packet that the needed substrate was never installed

## What The Entrepreneur-Life Research Actually Demands

Across `43`, `44`, and `46`, the owner’s day spans at least these capability
families:

1. store operations
2. inbox and customer communication
3. calendar and meeting prep
4. docs, spreadsheets, and review packets
5. bookkeeping and payout/reconciliation prep
6. reminders, follow-ups, and unfinished-loop tracking
7. supplier communication and supplier review
8. web research and competitor observation
9. morning brief / weekly review / business prioritization
10. memory, preferences, and emergent routines
11. eventually: bounded side-effect actions

That list is still too narrow if we only read it as "store owner."

The entrepreneur view broadens it further:

12. founder/strategy work
13. relationship and network follow-up
14. personal admin that affects business execution
15. travel, scheduling, and life coordination around the business
16. learning, research, and decision support beyond the store

The repo has only partially installed the substrate for these.

## Holistic Capability Taxonomy From `39` Through `46`

The capability families for planning should not be derived from one document in
isolation. They need to be synthesized across the full research set:

- `39` contributes outcome framing:
  - peace of mind
  - time savings
  - superpowers
- `40` contributes implementation realism:
  - what substrate or integration method is likely required
  - what is already available versus missing
- `41` contributes product synthesis:
  - broad read/investigate plane
  - narrow authority plane
  - merchant outcomes first, tool categories second
- `42` contributes doctrine:
  - vision-first
  - runtime-native where strong
  - architecture only where demanded
- `43` contributes lived entrepreneur reality:
  - what the day and week feel like
  - what pressure actually exists
- `44` contributes operator-surface structure:
  - brief
  - investigate
  - prepare
  - approve
  - run
  - plus the core workflow anchors
- `45` contributes open-endedness and emergent routines:
  - arbitrary entry
  - routines as a later consequence of repeated use
- `46` contributes admin-life breadth:
  - inbox
  - follow-up
  - bookkeeping
  - reporting
  - recurring admin burden

From that full set, the planning taxonomy should be:

### Outcome Layer

1. peace of mind
2. time savings
3. superpowers

These are not implementation buckets. They are the value test for every
capability family.

### Surface-Behavior Layer

1. brief
2. investigate
3. prepare
4. approve
5. run

These are not user-facing modes. They are how the operator should behave across
capability families.

### Capability-Family Layer

This is the layer `WP-045` should use for substrate planning:

1. business/store operations
2. customer support and customer communication
3. inbox and general communication
4. calendar, meetings, and scheduling
5. docs, notes, and spreadsheets
6. finance, bookkeeping, and reconciliation
7. inventory, supplier, and purchasing coordination
8. marketing, growth, and ads
9. customer intelligence and CRM context
10. follow-ups, reminders, deadlines, and open loops
11. reporting, weekly review, and business prioritization
12. founder strategy, market research, and decision support
13. personal operating support around the business
14. memory, preferences, and emergent routines
15. later bounded actions across the above

### Trust-Boundary Layer

The product should stay broad at the question/capability layer and narrow at
the authority layer:

- secrets
- authenticated sessions
- writes
- money movement
- customer/supplier contact sends
- destructive changes

That is why capability-family breadth and action authority should remain
separate planning concerns.

## Current Installed Reality

### Strong today

#### Shopify plugin surface

Installed in repo as the main product plugin:

- store state and query surface
- alerts / briefs / status / sync
- Shopify-backed admin prep
- finance-prep lane
- review-packet prep lane
- merchant-specific bookkeeping preference memory

This is the strongest repo-owned substrate today.

#### Google Workspace via `gws`

Installed on the OpenClaw side as thin wrappers plus first-class plugin tools:

- inbox triage
- grounded email read
- calendar agenda
- meeting prep
- Drive artifact search
- Docs read
- Sheets read

This is the only clearly installed non-Shopify admin substrate today.

### Partially present but not yet turned into real owner surface

#### OpenClaw runtime-native capability

Available or potentially available through runtime:

- browser / web fetch / web search
- memory / workspace / hooks / heartbeat / standing orders
- ClawHub / skills / plugin ecosystem

But many of these are not yet mapped into a durable merchant capability plan.

#### Hermes comparison/runtime fallback capability

Known stronger surfaces exist for:

- memory
- sessions
- skills
- Google Workspace skill
- web / research

But the current repo direction has been OpenClaw-first, so these are not the
main installed owner surface right now.

## What Is Missing Or Underinstalled

The following merchant capability families are still underinstalled or only
implicitly available:

### 1. Supplier communication / supplier system substrate

Needed for:

- supplier follow-up
- supplier review prep
- vendor coordination
- purchasing/reorder communication

Current state:

- some prep capability exists through docs/email/calendar
- no dedicated supplier-system or supplier-communication substrate is installed

### 2. Broader reminders / tasks / follow-up system substrate

Needed for:

- "what am I forgetting?"
- recurring follow-up capture
- unresolved loop tracking
- handoff/task persistence

Current state:

- thin workspace-native memory exists
- no explicit task/reminder/follow-up substrate is installed as a first-class
  operator lane

### 3. Broader finance/accounting substrate

Needed for:

- payout reconciliation
- accounting-ledger context
- disputes / processor-fee visibility
- bookkeeping packet completeness

Current state:

- Shopify order-financial prep exists
- no external accounting or payout-system substrate is installed

### 4. Broader business review / reporting substrate

Needed for:

- weekly business review
- richer reporting packets
- trend + ops + finance + workspace synthesis

Current state:

- partial prep exists via Shopify + docs/sheets
- no deliberate review/report substrate plan exists yet

### 5. Founder strategy / research substrate

Needed for:

- market and competitor research
- strategic planning
- founder decision support
- synthesis across internal and external signals

Current state:

- some web/browse substrate exists
- no deliberate broad strategy/research substrate plan exists yet

### 6. Broader reminders / life coordination substrate

Needed for:

- personal and business reminders together
- travel or day-planning support
- "what should I do today?" across business and personal commitments
- deadline and follow-up coordination that is not only store-bound

Current state:

- calendar exists
- explicit reminders/task/life-coordination substrate is still underinstalled

### 7. Broader communication-action substrate

Needed later for:

- actually sending prepared email/customer/supplier replies
- creating follow-up events or reminders
- turning prepared work into completed work

Current state:

- preparation substrate exists
- action substrate is intentionally not yet installed

## Substrate Selection Ladder

For each capability family, the repo should choose substrate in this order:

1. best runtime-native capability when it is genuinely strongest
2. official plugins and official skills
3. official MCP servers
4. official CLIs
5. proven OSS agent-native building blocks or gateways
6. custom repo code last

This matches the engineering doctrine, but this note adds a planning rule:

> do not begin proving a merchant workflow family until its minimum substrate
> map is explicit

## Capability Map By Entrepreneur Capability Family

### A. Store Operations

Merchant jobs:

- what changed
- anything weird
- store status
- sales/order/inventory exceptions

Current best substrate:

- repo-owned Shopify plugin

Status:

- installed and strong

### B. Inbox And Customer Communication Prep

Merchant jobs:

- draft customer replies
- triage unread Gmail
- read the specific message that matters

Current best substrate:

- OpenClaw + `gws` Gmail wrappers
- Hermes Google Workspace skill as comparison/fallback

Status:

- installed and real

### C. Calendar And Meeting Prep

Merchant jobs:

- what is on my calendar
- prepare my supplier call
- prep this meeting

Current best substrate:

- OpenClaw + `gws` Calendar/workflow wrappers
- Hermes Google Workspace skill as comparison/fallback

Status:

- installed and real

### D. Docs / Sheets / Review-Packet Prep

Merchant jobs:

- what should I have in front of me
- assemble the review packet
- pull the right docs and sheets

Primary substrate:

- OpenClaw + `gws` Drive/Docs/Sheets wrappers

Status:

- installed and real

### E. Bookkeeping / Payout / Reconciliation Prep

Merchant jobs:

- get ready for bookkeeping review
- what finance follow-ups matter
- what happened around refunds / payment exceptions

Primary substrate:

- repo-owned Shopify finance-prep tools
- review-packet tools

Secondary future substrate:

- Shopify Payments payout/dispute surfaces
- external accounting later if truly required

Status:

- partially installed and real enough for prep

### F. Follow-Ups / Reminders / Open Loops

Merchant jobs:

- what am I forgetting
- what still needs follow-up
- what should I care about today

Primary substrate candidates:

- runtime-native memory/workspace/hook/heartbeat surfaces
- later explicit task/reminder substrate

Status:

- underinstalled
- current proof is still too thin and partly depends on degraded generic memory

### G. Supplier Coordination

Merchant jobs:

- prepare supplier review
- remember supplier follow-ups
- eventually send or log supplier communication

Primary substrate candidates:

- Gmail + Calendar + Docs/Sheets already help
- likely need a more explicit supplier/follow-up layer before this feels broad

Status:

- partially covered for prep, underinstalled for full operator use

### H. Morning Brief / Weekly Review / Business Prioritization

Merchant jobs:

- what should I care about today
- what changed this week
- what matters now

Primary substrate needed:

- store state
- inbox
- calendar
- docs/sheets
- follow-up memory
- maybe finance prep

Status:

- substrate is fragmented and not yet assembled into one deliberate lane

This is a major reason broad “operator” prompts still feel thinner than the
vision.

### I. Founder Strategy / Research

Entrepreneur jobs:

- what should I pay attention to in the market
- what are competitors doing
- what strategic risks or opportunities matter now
- help me think through this decision

Current best substrate is not yet settled. Candidates include:

- runtime-native browser / web / research surfaces
- stronger external research substrate
- future knowledge/research memory layers

Status:

- underinstalled as a deliberate capability family

### J. Personal Operating Support Around The Business

Entrepreneur jobs:

- what should I handle today across business and life
- what am I forgetting outside the store too
- help me coordinate my day, meetings, follow-ups, and commitments

Current best substrate is not yet settled. Candidates include:

- calendar
- tasks/reminders substrate
- communication substrate
- memory/routine substrate

Status:

- underinstalled

## Strategic Conclusion

The repo should not keep sequencing purely by isolated prompt family now.

It should first produce a deliberate capability coverage plan for the full
entrepreneur/operator surface:

1. list the merchant-life capability families
2. map each family to the best available substrate
3. mark what is already installed vs missing
4. install the minimum missing tools/plugins/skills/CLIs/MCPs needed for broad
   owner coverage
5. only then resume narrower task packets on top of that broader substrate base

## Initial Priority Matrix

This is the current recommended default priority order for underinstalled
families, subject to owner override:

1. broader reminders / tasks / follow-up substrate
2. founder strategy / research substrate
3. supplier coordination substrate
4. business review / reporting substrate
5. broader finance / accounting substrate
6. personal operating support around the business

Reasoning:

- `P1` follow-up/task substrate unlocks a large share of broad operator prompts
  across the entrepreneur surface and directly addresses an already-observed
  weakness in cross-session/operator continuity
- `P2` strategy/research substrate is likely a relatively fast unlock because
  web/browse substrate already exists, but it has not been turned into a
  deliberate entrepreneur capability family
- `P3` supplier coordination is already partially supported by Gmail/Calendar/
  Docs, so a more explicit substrate layer may broaden the surface quickly
- `P4` business review/reporting matters, but may depend on the first three
  families to feel broad rather than fragmented
- `P5` broader accounting integrations are valuable, but likely heavier
- `P6` personal operating support matters to the entrepreneur view, but should
  probably follow once the business-facing breadth is stronger

## Quick Wins vs Investment Installs

The next install wave should distinguish:

### Quick wins

- substrate that can be installed and verified quickly
- substrate that unlocks multiple future capability families
- substrate that does not require a heavy external system integration first

Current likely quick wins:

- follow-up/task substrate
- founder strategy / research substrate
- supplier memory / coordination substrate

### Investment installs

- substrate that is worthwhile but materially heavier to integrate or validate
- substrate that should not hijack the first install wave

Current likely investment installs:

- broader accounting / ledger substrate
- fuller business review / reporting stack
- broader personal life-coordination substrate

## Recommended Next Packet Shape

The next packet should not be “first authority-gated actions” yet.

It should be:

> capability substrate coverage and tooling map for the merchant operator

That packet should:

- audit all major merchant capability families from the research
- map them to installed and missing substrates
- choose the next required tools/plugins/skills/CLIs/MCPs
- install the minimum missing substrate set on the leading runtime
- leave quality and polish for later unless a gap is truly blocking

## Practical Planning Rule

Going forward, each new capability-family packet should start with:

- merchant job family
- required substrate family
- current installed status
- chosen substrate source:
  - built-in
  - plugin
  - skill
  - MCP
  - CLI
  - OSS
  - custom

This avoids two bad failure modes:

1. building another narrow feature slice on top of missing substrate
2. installing random tools without tying them back to merchant value

## Closing

The owner is right to force this correction.

The product should be planned from entrepreneur life, then mapped to substrate.

Right now the repo has:

- a strong Shopify substrate
- one real Google Workspace substrate
- broad entrepreneur-life ambition beyond those two

The next mainline task is to close that gap deliberately.
