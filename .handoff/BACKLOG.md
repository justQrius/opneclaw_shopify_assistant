# Work Packet Backlog

Prioritized queue of work packets. Ordered by gate dependency (G0 before G1, etc.).
Only the top item moves to CURRENT.md when consensus is reached.

---

## Queue

WP-008 is completed and archived (`.handoff/archive/WP-008-done.md`).
WP-009 is completed and archived (`.handoff/archive/WP-009-done.md`).
WP-010 is completed and archived (`.handoff/archive/WP-010-done.md`) on 2026-03-05T15:35:00Z.

### WP-011 — Production Baseline Slice

**Status: completed and archived (`.handoff/archive/WP-011-done.md`) on 2026-03-07T17:15:00Z.**

### WP-012 — Deployment Docs Boundary Cleanup

**Status: completed and archived (`.handoff/archive/WP-012-done.md`) on 2026-03-07T18:50:00Z.**

### WP-013 — First Cloud OpenClaw Bridge Host

**Status: completed on 2026-03-08T04:33:43Z.** Validated on the DigitalOcean
learning host; see `docs/operations/remote-host.md`, `docs/operations/deploy.md`,
and commits `2609507` and `9e37b3f`.

### WP-014 — Telegram Channel Access On Learning Host

**Status: completed and archived (`.handoff/archive/WP-014-done.md`) on 2026-03-08T14:10:38Z.**

### WP-015 — Tenant-Isolated Hosted Deployment Template

**Status: completed and archived (`.handoff/archive/WP-015-done.md`) on 2026-03-08T16:20:00Z.**

### WP-016 — Host-Level Tenant Isolation Hardening

**Status: completed and archived (`.handoff/archive/WP-016-done.md`) on 2026-03-09T02:44:35Z.**

### WP-017 — Hardened Tenant Provisioning MVP

**Status: completed and archived (`.handoff/archive/WP-017-done.md`) on 2026-03-09T06:20:00Z.**

### WP-018 — Operator Onboarding / Provisioning Flow MVP

**Status: completed and archived (`.handoff/archive/WP-018-done.md`) on 2026-03-09T09:05:00Z.**

### WP-019 — Customer Onboarding / Store Connection MVP

**Status: completed and archived (`.handoff/archive/WP-019-done.md`) on 2026-03-10T04:10:00Z.**

### WP-020 — Hardened Host Origin And Control UI Hardening

**Status: completed and archived (`.handoff/archive/WP-020-done.md`) on 2026-03-10T13:24:29Z.**

### WP-021 — Owner Tenant Migration To Hardened Host

**Status: completed and archived (`.handoff/archive/WP-021-done.md`) on 2026-03-10T18:30:00Z.**

### WP-022 — Post-Migration Stabilization And Standby Exit Criteria

**Status: completed and archived (`.handoff/archive/WP-022-done.md`) on 2026-03-10T21:15:00Z.**

### WP-023 — Approved Provisioning From Pending Onboarding Requests

**Status: completed and archived (`.handoff/archive/WP-023-done.md`) on 2026-03-10T20:17:43Z.**

### WP-024 — Engineering Harness Retrofit And Enforcement Baseline

**Status: completed and archived (`.handoff/archive/WP-024-done.md`) on 2026-03-25T16:58:41Z.**

### WP-025 — NemoClaw Secure Bridge Runtime Evaluation

**Status: completed and archived (`.handoff/archive/WP-025-done.md`) on 2026-03-25T23:59:27Z.**

### WP-026 — Learning Host Decommission Decision Memo

**Status: superseded by owner infrastructure reassignment on 2026-04-01.**

The original learning host (`178.128.225.131`, `openclaw-bridge-wp013`) is no
longer reserved for this repo. It has been released for another project after
the composite-runtime cutover proved two retained hosts were sufficient for this
repo's active needs:

- Hermes proof host: `142.93.157.121`
- Hardened OpenClaw rollback host: `143.110.219.117`

As a result, the earlier decommission-decision packet is no longer the right
work shape. Any future work related to the former learning host belongs to the
other project that now owns that droplet, not this repository.

### WP-027 — Closed Beta End-to-End Merchant Experience

**Status: completed and archived (`.handoff/archive/WP-027-done.md`) on 2026-03-26T01:57:19Z.**

Closed after repo implementation, review approval (`R017`), and owner close-out
(`R018`). Remaining operational follow-up moved out of packet scope: hardened-host
redeploy, Telegram `/start` chat-id handler, and owner-tenant persona dogfood.

### WP-028 — Onboarding Runtime Hardening — Post-Dogfood Fix Slice

**Status: completed and archived (`.handoff/archive/WP-028-done.md`) on 2026-03-26T16:10:51Z.**

Closed after merchant-zero proof on `cleveruseful.myshopify.com`, durable review
approval (`R019`), sequencing continuity (`R020`), and owner close-out (`R021`).
The remaining external-store onboarding blocker is Shopify app distribution scope,
which is now the focus of WP-029.

### WP-029 — Shopify Public App Review Readiness And Submission

**Status: paused by D014 on 2026-03-30.**

Reframed from the earlier technical cutover concept. This packet closes on:

- explicit distribution decision
- public-app review readiness
- Shopify review submission

WP-031 closed the post-install UX gap: `/onboard` now consumes Shopify-signed
launch context correctly, the constrained custom-distribution proof succeeded on
`agentpi.myshopify.com`, and onboarding was rolled back cleanly to the original
app identity after proof. The actual credential rotation and non-owner
production-store proof still move to WP-030 after review approval.

Per `D014`, this packet is now paused until the composite runtime architecture
is proven end to end as the primary owner-facing product. Distribution work is
not discarded, but it is no longer the active mainline.

### WP-031 — Install-Aware Onboarding Continuation For Developer-Owned Apps

**Status: completed and archived (`.handoff/archive/WP-031-done.md`) on 2026-03-27T04:30:00Z.**

### WP-030 — Shopify Public App Cutover And External-Store Proof

**Status: draft (not approved). Paused behind composite-runtime proof and queued after WP-029 if distribution work resumes.**

#### Header

- Packet ID: `WP-030`
- Title: Shopify Public App Cutover And External-Store Proof
- Gate: Phase B — post-review implementation proof for unrelated-merchant beta
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Parallel scope: review-approved app install evidence and runbook validation

#### Problem

The repo and host already have a proven onboarding app-credential rotation
mechanism, but that mechanism cannot unlock unrelated-merchant installs until a
review-approved public Shopify app identity exists.

#### User / Job To Be Done

The operator should be able to rotate the hardened host to the new review-approved
public app identity, onboard a non-owner production store end to end, and prove
webhook trust under that new app identity without breaking the owner tenant.

#### Hypothesis

Once Shopify review is green, the existing rotation script and dual-app
coexistence model will allow a non-owner production store to complete install,
OAuth, provisioning, status, and webhook proof with no new architectural work.

#### Thin-Slice Scope

1. Rotate hardened-host onboarding credentials to the new public app identity.
2. Keep the owner tenant on the legacy app identity during this packet.
3. Run one non-owner production-store proof:
   OAuth → Telegram connect → provisioning → status page.
4. Prove webhook registration and signed delivery under the new app identity.
5. Verify rollback to the legacy app credentials if any step fails.

#### Out Of Scope

- owner-tenant migration to the new app identity
- Stripe billing and paid beta packaging
- broader App Store/listing optimization work

#### Affected Areas

- `ops/onboarding/rotate-shopify-app.sh`
- `docs/operations/remote-host.md`
- hardened-host onboarding env + webhook secret
- non-owner production-store beta proof path

#### Acceptance Criteria

- [ ] Hardened-host onboarding runtime uses the new review-approved app credentials.
- [ ] Owner tenant continuity remains intact on the legacy app identity during this packet.
- [ ] A non-owner production store completes install + onboarding to `status: provisioned`.
- [ ] Authenticated `/status?shop=<external-store>` renders live tenant details.
- [ ] Webhook registration and signed delivery are proven under the new app identity.
- [ ] Rollback to legacy app credentials is documented and tested.

#### Sequence Note

Stripe billing remains deferred until public-app distribution and external-store
proof are both green.

### WP-032 — Hermes Composite Runtime Foundation And First Owner Durable Flow

**Status: completed and archived (`.handoff/archive/WP-032-done.md`) on 2026-03-31T19:34:39Z.**

Closed after live proof of all six milestones (`M0`-`M5`), full packet review
approval (`R030`), and owner close-out (`R031`). The composite runtime model is
now a proven owner product on the cloud host rather than a research-only
architecture.

### WP-033 — Hermes Native Brokered Shopify Integration

**Status: completed and archived (`.handoff/archive/WP-033-done.md`) on 2026-04-01T00:36:47Z.**

Closed after native Hermes registration of `shopify_status` and `shopify_sync`,
Temporal daily schedule installation, reviewer approval (`R032`), and owner
close-out (`R033`). The owner-facing Hermes runtime now uses brokered Shopify
tools during normal Telegram conversation instead of relying on manual SSH-side
Python scripts.

### WP-034 — Brokered Shopify Read Expansion — Products And Orders

**Status: completed and archived (`.handoff/archive/WP-034-done.md`) on 2026-04-01T14:17:23Z.**

Closed after adding native Hermes brokered reads for `shopify_products` and
`shopify_orders`, live Telegram proof on the Hermes host, reviewer approval
(`R034`), and owner close-out (`R035`). The owner-facing Hermes runtime can now
answer basic catalog and recent-order questions directly in chat.

### WP-035 — Owner Agentic Surface Upgrade — Attention, Investigation, And Read Expansion

**Status: completed and archived (`.handoff/archive/WP-035-done.md`) on 2026-04-02T02:02:48Z.**

Closed after adding the first operator-style issue queue and brief upgrade,
live brokered `shopify_attention`, richer order drill-down, inventory lookup,
and broad `shopify_search`, plus the final fresh-read SOUL guardrails for
catalog-opinion prompts. Reviewer approval was recorded in `R036` and owner
close-out in `R037`. The owner-facing Hermes runtime now has a proven
capability-family foundation for the operator product phase.

## Next Packet — Operator Product Program (D017)

`WP-029` and `WP-030` remain paused by `D014`. `WP-026` is superseded.
Stripe billing stays behind any future return to distribution. The active
program is the operator product sequence defined in `D017`.

### WP-036 — Operator Voice, Proactive Brief, And Cross-Session Continuity

**Status: completed and archived (`.handoff/archive/WP-036-done.md`) on 2026-04-02T13:04:30Z.**

#### Header

- Packet ID: `WP-036`
- Title: Operator Voice, Proactive Brief, And Cross-Session Continuity
- Gate: Phase C — operator product quality on the proven composite runtime
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: SOUL prompt iteration, brief eval scenarios, Hermes memory/session research
- Research/design support: `D016`, `D017`, `R035`, owner community intelligence (2026-03-30)
- Created: `2026-04-01T23:30:00Z`
- Updated: `2026-04-01T23:30:00Z`

#### Problem

After WP-035, the brokered read surface is broad enough for common owner
questions (attention, orders, products, inventory, search). But the product
still does not feel like a business partner. Three specific gaps:

1. **No personality.** The SOUL template is ~20 negative constraints and ~4
   lines of response structure. There is no affirmative guidance for how
   Ownerbot opens a conversation, handles uncertainty, volunteers follow-ups,
   or presents its own voice. A well-constrained bot that sounds like a
   neutral API wrapper is not a partner.

2. **No continuity.** Ownerbot cannot reference what it told the owner
   yesterday. The SOUL rule "do not use memory or prior chat as current store
   evidence" is correct for store facts, but it also prevents the assistant
   from saying "Yesterday I flagged 3 aging orders — one shipped, two are
   still open." The partner feeling depends on this more than on covering more
   Shopify endpoints.

3. **The brief is a report, not an investigation.** The daily brief is the one
   proactive touchpoint — the place where Ownerbot does not wait to be asked.
   But it still reads like a formatted KPI dump. It should read like "I
   already checked everything, here's what you need to know, and here's what
   changed since yesterday."

These are not infrastructure gaps. They are product-surface gaps that can be
closed without new trust boundaries, new Shopify scopes, or new backend
services.

#### User / Job To Be Done

The owner wants to open Telegram and feel like the assistant is already working:

- the brief reads like a colleague's morning check-in, not a dashboard export
- the brief references what it told the owner yesterday and what changed
- follow-up questions in chat feel continuous, not like a fresh cold start
- the assistant's voice is direct, competent, and recognizable — like a good
  COO, not a customer service chatbot
- when the assistant hits a capability gap, it says what it *can* do, not just
  what it can't
- the assistant volunteers the next useful follow-up instead of waiting for
  the owner to discover the next question

#### Vision Link

- [research/05-full-product-vision.md](research/05-full-product-vision.md) —
  "The product is a personal AI that works for the store owner the way a great
  business partner would"
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](research/35-composite-runtime-architecture-hermes-plus-infrastructure.md) —
  surface capability model update
- `D016` — capability families and tiered runtime power
- `D017` — program shape and sequencing

#### Hypothesis

If we give Ownerbot an affirmative operator voice, make the daily brief a
proactive investigation output with continuity, and enable cross-session
references to prior findings (while keeping store facts grounded in fresh
brokered reads), the owner will interact with Ownerbot as a daily operating
partner instead of a careful query interface. We can prove this without new
backend services, new trust boundaries, or new Shopify scopes.

#### User Outcome / UX Constraint

- The morning brief should read like an operator colleague's check-in, not a
  template filled with numbers.
- The brief must include at least one reference to prior state ("yesterday I
  flagged X, here's the update") when relevant prior findings exist.
- Chat follow-ups after the brief should feel continuous — the assistant
  should know what it already told the owner without re-investigating from
  scratch.
- Ownerbot's voice should be recognizable: direct, competent, brief by
  default, explanatory when asked.
- When Ownerbot hits a capability gap, it should say what it can check instead
  of just "that capability is not wired yet."
- The assistant should volunteer the next useful follow-up at least once per
  multi-tool answer.
- Responses must still separate findings from recommendations and include
  evidence lines.

#### Root Constraint / Invariant

- No new trust boundaries.
- No new Shopify scopes or mutations.
- No new backend services or Temporal workflows.
- Store facts in responses must still come from fresh brokered reads, not from
  memory or prior chat alone. The SOUL rule changes from "never use memory"
  to "use memory for context and continuity, use brokered reads for current
  store facts."
- Existing brokered tools must continue to work unchanged.
- The brief still runs through the existing Temporal refresh-and-brief
  workflow.

#### Assumptions To Test

1. The Hermes memory/session system is sufficient for storing prior-brief
   findings in a way the assistant can reference in the next brief and in
   follow-up chat.
2. A SOUL template with affirmative personality guidance produces a
   recognizably better voice without weakening the safety constraints.
3. Brief continuity ("yesterday I flagged X") can be implemented by stashing
   the prior brief's issue queue in Hermes session state and referencing it
   during the next brief render.
4. A graceful capability-gap pattern ("I can't check that, but here's what I
   can tell you") makes the surface feel broader without adding new tools.
5. Volunteering follow-ups requires only SOUL guidance changes, not new tool
   registrations.
6. The brief-to-chat handoff can be improved by making the most recent brief's
   findings available in the chat session context.

#### Smallest Learning Slice

Rewrite the SOUL template with affirmative operator personality, add prior-brief
stashing so the next brief and follow-up chat can reference yesterday's
findings, and improve the capability-gap pattern. If the owner says "this
feels like talking to a person who already knows my store," the packet
succeeds.

#### Thin-Slice Scope

##### M0 — Operator Voice And SOUL Personality

- Rewrite the SOUL template to add affirmative personality guidance:
  - how Ownerbot opens a conversation (direct, not greeting-heavy)
  - how Ownerbot handles uncertainty (redirect to what it can check)
  - how Ownerbot volunteers follow-ups
  - what Ownerbot's tone is (direct COO, not customer service)
  - how Ownerbot presents recommendations vs findings
- Keep all existing safety constraints intact.
- Add at least 3 "personality examples" to the SOUL showing target voice.

Prove:
- live Telegram responses sound recognizably different from the current
  neutral/safe pattern.
- the safety constraints (evidence lines, findings vs recommendations, no
  invented data) still hold.

##### M1 — Graceful Capability-Gap Redirects

- Update the SOUL and/or broker error-surface pattern so that when the owner
  asks for something not yet wired, Ownerbot says what it *can* check instead
  of stopping at "that capability is not wired yet."
- Example: "I can't check customer details yet. But from order #1001, I can see
  the customer name is Jane Doe and the total was $142. Want me to look at the
  full order?"

Prove:
- at least 2 common capability-gap prompts (customers, analytics) produce a
  redirect instead of a dead end.

##### M2 — Brief As Proactive Investigation Output

- Upgrade the brief rendering so it reads like the output of an investigation
  the assistant already ran, not a formatted data dump.
- The brief should:
  - open with a 1-line operator framing ("Quiet night. One thing to watch.")
  - present issues as investigated findings, not raw flags
  - end with a prepared next step, not just a list of numbers
  - include the evidence/freshness lines already added in WP-035 M1

Prove:
- the brief reads like a colleague's check-in when received in Telegram.
- the brief still contains accurate, evidence-backed content.

##### M3 — Prior-Brief Stashing And Continuity References

- Implement a mechanism to stash the most recent brief's key findings (issue
  queue summary, top items surfaced) in a place the next brief and follow-up
  chat can reference. Candidates:
  - Hermes session/memory store
  - a small state file updated by the brief workflow
  - a lightweight broker-side last-brief summary
- Update the brief rendering to include at least one continuity reference when
  prior findings exist: "Yesterday I flagged X. Here's what changed."
- Update the SOUL to allow referencing prior findings for context/continuity
  while requiring fresh brokered reads for current store facts.

Prove:
- two consecutive briefs where the second references findings from the first.
- the continuity reference is factually accurate (matches the prior brief's
  actual findings, not hallucinated).

##### M4 — Brief-To-Chat Handoff

- Make the most recent brief's findings available in the Ownerbot chat session
  so the owner can ask follow-ups without the assistant re-investigating from
  scratch.
- When the owner says "tell me more about that stock issue" after receiving a
  brief, Ownerbot should know which stock issue was flagged and drill into it
  directly.

Prove:
- an owner asks a follow-up on a brief-surfaced issue and gets a relevant
  drill-down without needing to restate the issue.

##### M5 — Interaction Scenario Eval

- Define and run the 7 target interaction scenarios for this packet:
  1. Morning brief reads like a colleague check-in, not a KPI dump
  2. Brief references yesterday's findings when relevant
  3. Owner asks follow-up on a brief-surfaced issue — gets direct answer
  4. Owner asks about something not wired yet — gets redirect, not dead end
  5. Owner asks "how's the store doing?" — gets operator voice with evidence
  6. Multi-tool answer includes a volunteered next follow-up
  7. Two consecutive sessions feel continuous, not like cold starts
- Document results and any gaps that become follow-on work.

Prove:
- at least 5 of 7 scenarios pass on live Telegram.

#### Out Of Scope

- New brokered capability families (metrics, changes, get) — those are WP-037
- Tiered runtime power (workspace/web research) — that is WP-038
- Approval-gated write actions — that is WP-039
- New Shopify scopes or mutations
- New backend services or Temporal workflows
- End-of-day second brief schedule
- Full conversation history UI or analytics

#### Affected Areas

- Files:
  - `runtime/hermes/SOUL.owner-template.md` (primary target)
  - `extensions/shopify-assistant/src/brief.ts` (brief rendering upgrades)
  - `runtime/hermes/plugins/shopify_broker/broker_tools.py` (error surface)
  - Hermes session/memory config if stashing requires config changes
  - `ops/hosts/hermes-proof/configure-owner-runtime.ps1` if SOUL render
    changes
- Systems:
  - Hermes proof host
  - existing Temporal brief workflow
  - Hermes memory/session store
- Trust boundaries:
  - no new trust boundary
  - SOUL memory constraint relaxed from "never use memory" to "memory for
    context, brokered reads for current facts"

#### References

##### Internal

- `runtime/hermes/SOUL.owner-template.md`
- `extensions/shopify-assistant/src/brief.ts`
- `runtime/hermes/plugins/shopify_broker/broker_tools.py`
- `research/05-full-product-vision.md`
- `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
- `.handoff/DECISIONS.md` — D016, D017

##### External

- Hermes Agent documentation for memory/session APIs
- Hermes Agent documentation for persona/SOUL configuration

#### Acceptance Criteria

- [ ] The SOUL template includes affirmative personality guidance (tone, voice,
      conversation opening, uncertainty handling, follow-up volunteering).
- [ ] The SOUL template still enforces all existing safety constraints.
- [ ] Live Telegram responses sound recognizably different from the prior
      neutral pattern.
- [ ] At least 2 capability-gap prompts produce a graceful redirect instead of
      a dead end.
- [ ] The daily brief reads like an operator colleague's investigation
      check-in, not a formatted data dump.
- [ ] The daily brief includes at least one continuity reference to prior
      findings when relevant.
- [ ] The prior brief's key findings are stashed in a retrievable location for
      the next brief and for follow-up chat.
- [ ] An owner can ask a follow-up on a brief-surfaced issue and get a relevant
      answer without restating the issue.
- [ ] At least 5 of 7 defined interaction scenarios pass on live Telegram.
- [ ] Store facts in responses still come from fresh brokered reads, not from
      memory alone.
- [ ] No new trust boundaries, Shopify scopes, or backend services are
      introduced.
- [ ] Existing brokered tools keep working unchanged.

#### Tests And Evals

- Tests to add or update:
  - brief rendering tests for the upgraded investigation-style output
  - brief continuity tests (mock prior-brief state, verify reference appears)
  - SOUL template linting or structural checks if applicable
- Evals or scenarios to add or run:
  - the 7 interaction scenarios defined in M5
  - regression check: existing operator prompts still produce evidence-backed
    answers
  - capability-gap prompts: customers, analytics, discount codes
- Integration or boundary checks:
  - existing brokered tools still route correctly
  - Temporal daily brief still delivers correctly
  - memory/session stashing does not leak store secrets
- Manual smoke checks:
  - receive investigation-style brief in Telegram
  - ask follow-ups on brief-surfaced issues
  - check voice/tone in at least 5 natural conversation turns

#### Deployment Impact

- Runtime or infrastructure impact:
  - Hermes restart for SOUL/persona changes
  - possible Hermes memory/session config update
  - no new services or hosts
- Config or secret impact:
  - no new secrets
  - possible owner-runtime config re-render for SOUL changes
- Observability impact:
  - brief stashing should be visible in Hermes logs
  - no new audit surface needed

#### Rollback Plan

- Restore the prior SOUL template version.
- Remove brief-stashing mechanism if introduced.
- Restart Hermes with prior config.
- Because this packet changes voice and continuity, not data paths, rollback
  should not disrupt the existing brokered read surface from WP-035.

#### Notes / Discussion

- `[Claude Code] 2026-04-01T23:30:00Z` Drafted packet based on the direction discussion between Owner and Claude Code. The core thesis is that continuity and voice deliver more "alive" feeling than additional read families. The packet intentionally does not add new brokered capability families — that is WP-037. The risk is that Hermes' memory/session system may not be straightforward to use for brief stashing; M3 should research this early and propose the simplest mechanism.`

Closed after operator-voice upgrades, proactive brief rendering, persisted
`brief-latest.json` continuity, and the brokered `shopify.briefContext`
follow-up seam were proven on the Hermes proof host. Reviewer approval was
recorded in `R038` and owner close-out in `R039`. `WP-037` is now the next
candidate in the operator-product sequence.

### WP-037 — Broad Read-Surface Expansion And Tool Routing Eval

**Status: completed and archived (`.handoff/archive/WP-037-done.md`) on 2026-04-02T16:05:17Z.**

Closed after the Hermes owner surface proved `shopify.metrics`,
`shopify.changes`, and `shopify.get` through the existing broker/domain
boundary, with the initial routing gate passing at `11/12 = 91.7%`. Reviewer
approval was recorded in `R040` and owner close-out in `R041`. `WP-038` is now
the next candidate in the operator-product sequence.

### WP-038 — Tiered Runtime Power With Threat Models

**Status: superseded in execution by owner direction on 2026-04-03.**

This packet produced useful prerequisite work around `workspace_research`,
`web_research`, `public_browser_research`, and threat-model documentation, but
the owner explicitly redirected the mainline away from continuing this packet as
the product-defining shape. The next active packet is `WP-039`, which treats
`WP-038` as transitional groundwork rather than the long-term control model.

### WP-039 — Open-Ended Runtime-Native Operator Surface

**Status: Hermes-first proof completed; close-out / review follow-up pending.**

- Focus: prove the broad merchant/operator surface on Hermes first
- Main outcomes already produced:
  - open-ended eval set and merchant/admin prompt bar
  - runtime-native capability sourcing
  - Hermes owner-surface widening
  - richer Shopify comparison-ready evidence
  - deferred non-blocking quality issues moved to `.handoff/QUALITY.md`
- Remaining status note:
  - Hermes-side proof is good enough to stop blocking the roadmap
  - remaining non-blocking quality issues should not keep hijacking the mainline

### WP-040 — OpenClaw Operator Surface Catch-Up

**Status: completed and archived (`.handoff/archive/WP-040-done.md`) on 2026-04-05T20:05:00Z.**

- Focus: catch OpenClaw up to the current merchant/operator surface baseline
  already proven on Hermes
- Primary unlock: "Dual-runtime parity becomes real product evidence instead of
  a future aspiration"
- Key milestones:
  - M0: adopt the `WP-039` eval set as the OpenClaw parity bar
  - M1: audit OpenClaw runtime-native and official ecosystem capabilities
  - M2: implement the narrowest OpenClaw catch-up slice
  - M3: dogfood OpenClaw on broad merchant/admin prompts
  - M4: record the real parity-gap map and next-step decision
- Trust boundary: no new broad unsafe authority by default
- Depends on: `WP-039` Hermes-first proof outputs and `D020` through `D028`

### WP-041 — Broader Business And Admin Operator Capability Expansion

**Status: completed and archived (`.handoff/archive/WP-041-done.md`) on 2026-04-06T01:43:29Z.**

- Focus: broaden the merchant operator surface across the owner's real daily
  business/admin life before routines or more local optimization
- Primary unlock: "The product covers more of the owner's actual day instead of
  staying mostly store-centric"
- Main outcome:
  - OpenClaw now has a real first-class admin lane for inbox triage, grounded
    email reads, calendar agenda review, and meeting prep on the live owner
    surface
- Sequencing note:
  - live evidence says the next mainline gap is finance/bookkeeping prep
    capability breadth, not more Gmail/Calendar substrate work and not a jump
    to routines yet

### WP-042 — Finance And Bookkeeping Operator Capability Expansion

**Status: completed and archived (`.handoff/archive/WP-042-done.md`) on 2026-04-06T03:02:42Z.**

- Focus: broaden the operator across bookkeeping, payout-review, and finance
  prep work before routines or action loops
- Primary unlock: "The operator helps the owner prepare for the cash/review work
  that still sits outside the current surface"
- Key milestones:
  - M0: choose the first finance/bookkeeping prompt family worth proving
  - M1: audit runtime-native, official ecosystem, and thin custom options
  - M2: expose the narrowest useful finance/bookkeeping prep slice
  - M3: dogfood live finance/admin prompts on the active owner surface
  - M4: record what changed in operator feel and what still remains thin
- Trust boundary: broaden read/investigate/prepare breadth first; no broad
  unsafe financial authority by default
- Depends on: `WP-041` live evidence and owner approval

### WP-043 — Documents, Spreadsheets, And Review-Packet Prep Capability Expansion

**Status: completed and archived (`.handoff/archive/WP-043-done.md`) on 2026-04-06T06:05:00Z.**

- Focus: broaden the operator across shared documents, spreadsheets, and
  review-packet preparation after Gmail/Calendar and finance-prep proved the
  first admin/business lanes
- Primary unlock: "The operator can prepare the owner for real review work,
  not just answer from Shopify and inbox/calendar state"
- Key milestones:
  - M0: choose the first document / spreadsheet / review-packet prompts worth
    proving
  - M1: classify Google Workspace / runtime-native / official ecosystem options
    for docs and spreadsheet context
  - M2: expose the narrowest useful review-packet prep slice on the leading
    runtime
  - M3: prove better preparation on finance, supplier, or meeting-review prompts
  - M4: decide whether the next gap is routines, actions, or another business
    capability family
- Trust boundary: broaden read/investigate/prepare breadth first; no broad file
  mutation or unsafe authority by default
- Depends on: `WP-042` live evidence or explicit owner resequencing
- Current outcome:
  - OpenClaw now has a real first-class review-packet lane backed by Google
    Workspace artifact search, document reads, sheet reads, and packet prep
  - the remaining thinness is relevance/quality across generic workspace
    content, not missing document/spreadsheet substrate

### WP-044 — Merchant-Specific Memory And Emergent Routines

**Status: completed and archived (`.handoff/archive/WP-044-done.md`) on 2026-04-06T19:35:00Z.**

- Focus: turn repeated merchant behavior into personalization, reusable
  routines, and durable operator memory
- Primary unlock: "The product stops feeling generic and starts feeling like
  this merchant's operator"
- Key milestones:
  - M0: define the first routine lifecycle worth proving
  - M1: capture merchant-specific preferences, thresholds, and routine signals
  - M2: implement routine suggestion and confirmation
  - M3: prove one durable merchant-specific routine end to end
  - M4: document what state, inspectability, and editability routines require
- Trust boundary: no new broad action authority; routines may prepare work and
  propose execution shapes, but durable action remains approval-gated
- Depends on: `WP-043` live capability expansion or explicit owner resequencing
- Current outcome:
  - OpenClaw now has a real first-class merchant-memory lane for confirmed
    bookkeeping prep preferences and preference-aware review prep
  - the remaining thinness is broader recurring-pattern recall and generic
    runtime memory quality, not missing repo-managed preference memory

### WP-045 — Entrepreneur Capability Substrate Coverage And Tooling Map

**Status: completed and archived (`.handoff/archive/WP-045-done.md`) on 2026-04-07T06:25:00Z.**

- Focus: revisit entrepreneur-life research and map the broader
  owner/operator/founder surface to the best agent-native tools, plugins,
  skills, MCP servers, CLIs, gateways, and runtime substrate needed to make it
  real
- Primary unlock: "The operator's installed capability base catches up to the
  breadth of entrepreneur life before narrower task packets continue"
- Key milestones:
  - M0: define the merchant capability-family map and coverage standard
  - M1: audit best agent-native substrate options rather than forcing
    runtime-native choices
  - M2: choose and install the first missing substrate slice
  - M3: verify that the new substrate is actually reachable on the live owner surface
  - M4: resequence the next program steps from the coverage evidence
- Trust boundary: broaden read/investigate/prepare substrate first; no broad
  unsafe authority by default
- Depends on: `WP-044` close-out and owner correction to revisit the broader
  merchant capability map before further narrow packets

### WP-046 — Broader Dual-Runtime Merchant Workflow Parity

**Status: draft in CURRENT.md on 2026-04-07T06:25:00Z.**

- Focus: prove a broader merchant workflow slice cleanly on both Hermes and
  OpenClaw after both runtimes have broader operator-surface credibility
- Primary unlock: "Dual-runtime parity is durable and measured beyond one
  catch-up slice"
- Key milestones:
  - M0: choose one broader merchant workflow worth proving on both runtimes
  - M1: classify what is runtime-native, official ecosystem, and custom
  - M2: close the next material parity gap
  - M3: record the capability matrix and parity lessons durably
  - M4: decide whether the next expansion is a new merchant slice or broader
    multi-system coverage
- Trust boundary: unchanged in principle; parity itself should not expand
  authority
- Depends on: `WP-045` capability-substrate coverage work and any subsequent
  authority/action resequencing
