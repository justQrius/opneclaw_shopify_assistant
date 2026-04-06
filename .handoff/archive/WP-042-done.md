# Current Work Packet

## Header

- Packet ID: `WP-042`
- Title: Finance And Bookkeeping Operator Capability Expansion
- Status: done
- Gate: Phase C — broaden the merchant operator surface across finance and cash-review prep after the first admin lane proof
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: finance/bookkeeping capability sourcing, runtime-native integration critique, product-surface review for cash-review prep
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `49`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-06T01:43:29Z`
- Updated: `2026-04-06T03:02:42Z`

## Problem

`WP-041` proved the first real non-Shopify admin lane on the live OpenClaw
owner surface:

- inbox triage
- grounded email reading
- calendar agenda review
- meeting prep

That changed operator feel in the right direction, but it also made the next
mainline gap obvious:

- bookkeeping and payout-review prep are still thin
- finance-oriented prompts still collapse back to Shopify-only reasoning
- the operator still does not help enough with the owner's cash-review and
  bookkeeping burden

So the next move is not routines yet, not action loops yet, and not more
Gmail/Calendar polishing. It is the next broader business/admin family:
finance and bookkeeping prep.

## User / Job To Be Done

The owner should be able to bring finance-prep questions to the operator the
same way they can now bring inbox or meeting-prep questions.

That includes prompts like:

- `Help me get ready for my bookkeeping and payout review.`
- `What finance-related follow-ups should I handle today?`
- `Summarize what matters from payouts, refunds, and unresolved money issues.`
- `What would I want in front of me before I talk to my bookkeeper?`

The owner should not need to ask for a report in workflow terms. The surface
should stay open-ended while giving real help on this part of the owner's day.

## Vision Link

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `.handoff/DECISIONS.md`
- `.handoff/archive/WP-041-done.md`

## Hypothesis

If we expose a narrow but real finance/bookkeeping prep lane using
runtime-native and official ecosystem options first, then the operator will
cover a more important part of the owner's real day without collapsing into a
workflow UI or requiring broad unsafe financial authority.

## User Outcome / UX Constraint

- The owner should still be able to start with broad natural prompts.
- The operator should help prepare for bookkeeping and payout review, not just
  restate store metrics.
- The surface should stay open-ended and agentic, not become a finance wizard
  or report builder.
- The new lane should materially improve at least one real finance/bookkeeping
  prompt class.
- Both runtimes should remain in product view even if OpenClaw leads the first
  live proof again.

## Root Constraint / Invariant

- Prefer runtime-native and official ecosystem capability before custom layers.
- Expand read/investigate/prepare breadth first.
- Do not add broad unsafe financial authority by default.
- Do not let non-blocking quality or optimization work hijack the packet;
  defer it to `.handoff/QUALITY.md`.
- Keep the product broad and owner-facing, not mode-first or dashboard-first.

## Assumptions To Test

1. The next mainline capability unlock after Gmail/Calendar is finance and
   bookkeeping prep, not routines yet.
2. OpenClaw and Hermes already have enough substrate to support a narrow but
   real finance-prep lane.
3. Finance/bookkeeping prep requires combining Shopify data with external/admin
   context more than it requires new side-effect authority.
4. A useful first slice can stay in the read/investigate/prepare boundary.

## Smallest Learning Slice

Choose the first finance/bookkeeping prep prompts worth proving, expose the
narrowest useful capability lane for them, and dogfood it on the live owner
surface before expanding into broader finance operations.

## Thin-Slice Scope

### M0 — Finance-Prep Slice Choice And Eval Bar

- Decide which finance/bookkeeping prompts are worth proving first.
- Start from `WP-041` live evidence and `research/46`.
- Leading candidates at packet draft time are:
  - bookkeeping and payout-review prep
  - finance-related follow-up identification
  - document/context preparation for a bookkeeper review
- `M0` decision:
  - the first proving target for `WP-042` is bookkeeping and payout-review prep
  - the second target is finance-related follow-up identification
  - bookkeeper-review context prep stays in the same eval bar and should shape
    the slice, but it is not a separate integration lane by itself
- Define a small explicit eval subset for this packet, including:
  - `Help me get ready for my bookkeeping and payout review.`
  - `What finance-related follow-ups should I handle today?`
  - `What would I want in front of me before I talk to my bookkeeper?`
- The first implementation shape should prepare the owner for a finance review
  by combining:
  - Shopify-side payout/refund/order signals where available
  - finance-relevant follow-up identification
  - any existing admin/context lane that helps assemble the review packet
- Define what counts as success:
  - materially broader usefulness on finance-prep prompts
  - open-ended handling
  - runtime-native or official ecosystem leverage
  - no broad unsafe financial authority

Prove:
- the packet is targeting a real owner pain point, not integration novelty.

### M1 — Runtime-Native And Official Capability Sourcing

- Audit OpenClaw first against the chosen finance/bookkeeping prep slice.
- Explicitly check, as relevant:
  - the active plugin surface
  - current Google Workspace lane (`gws` wrappers / tools)
  - browser / web_search / web_fetch
  - ClawHub / official ecosystem options
  - any official or near-official finance/admin integration options that fit
    the packet boundary
- Audit Hermes second as comparison/fallback substrate.
- Classify what is:
  - runtime-native
  - official ecosystem
  - thin custom-only
- Prefer the narrowest reusable substrate that can support both runtimes later
  without another product rethink.

Prove:
- we know what can be exposed now without inventing unnecessary control layers.

### M2 — First Finance/Bookkeeping Capability Slice

- Implement the narrowest useful prep lane for the chosen finance prompts.
- Favor operator usefulness over integration count.
- Keep OpenClaw as the primary live proof runtime unless `M1` says the chosen
  slice is materially blocked there.
- Reuse the current Google Workspace/admin lane where it genuinely helps, but
  do not force the slice to depend on Gmail/Calendar if a thinner path is
  better.
- Keep the slice in the read/investigate/prepare boundary.

Prove:
- the operator can materially help with real finance/bookkeeping prep work.

### M3 — Live Dogfood On Finance/Admin Prompts

- Dogfood the new lane on the live owner surface.
- Capture where the operator now feels broader and where finance-prep still
  feels thin.
- Keep Hermes in view through spot checks or portability review if needed, not
  as a parity-only packet.

Prove:
- the new lane changes the felt value of finance/bookkeeping prompts.

### M4 — Next-Step Decision From Real Surface Evidence

- Record what changed in operator feel and where the next bottleneck is.
- Decide whether the next packet should be:
  - merchant-specific memory and emergent routines
  - first authority-gated operator actions
  - another business/admin capability family

Prove:
- the next sequence step is grounded in live product evidence, not the stale
  pre-`WP-041` queue order.

## Out Of Scope

- Broad financial write authority or bookkeeping mutations
- Routines or merchant-specific memory engine
- First authority-gated action loop
- Large custom control-plane expansion
- Full accounting-system coverage in one packet
- Dedicated quality/hardening pass

## Affected Areas

- Files:
  - `extensions/shopify-assistant/`
  - `runtime/openclaw/`
  - `runtime/hermes/`
  - `ops/`
  - `research/` notes if new capability learnings need to be recorded
  - `.handoff/CURRENT.md`
- Systems:
  - OpenClaw owner surface
  - Hermes comparison/fallback surface
  - Shopify plugin/adaptor surface where it intersects finance prep
  - any newly exposed official/runtime-native finance/admin lane
- Trust boundaries:
  - broaden read/investigate/prepare coverage
  - no broad unsafe financial authority by default

## References

### Internal

- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/wp-039-eval-prompts.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - official OpenClaw docs for any chosen finance/admin substrate
  - official Hermes docs for any comparison/fallback substrate
  - official docs for any adopted finance/admin integration
- Reference implementations / repos / examples:
  - use only if a specific runtime-native or official ecosystem pattern is adopted
- Other supporting sources:
  - none yet

## Acceptance Criteria

- [x] The packet identifies the first finance/bookkeeping prep prompts worth proving.
- [x] Runtime-native and official ecosystem sourcing is documented for the chosen slice.
- [x] The new slice materially improves at least one real finance/bookkeeping prompt class.
- [x] The operator surface remains open-ended rather than workflow-shaped.
- [x] No new broad unsafe financial authority is introduced by default.
- [x] Both runtimes remain part of the product reasoning, even if one leads the live proof.
- [x] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - only where specific runtime/plugin/adapter behavior is changed
  - regression tests for any existing business/admin path that is affected
- Evals or scenarios to add or run:
  - `Help me get ready for my bookkeeping and payout review.`
  - `What finance-related follow-ups should I handle today?`
  - `What would I want in front of me before I talk to my bookkeeper?`
  - selected additional finance/admin prompts shaped by `research/46`
- Integration or boundary checks:
  - no unintended unsafe financial authority expansion
  - any new capability exposure matches the intended trust boundary
- Manual smoke checks:
  - live owner-surface prompts on the chosen finance-prep slice
  - cross-runtime spot checks where feasible

## Deployment Impact

- Runtime or infrastructure impact:
  - likely tenant/runtime config changes on one or both runtimes
  - possible plugin or ecosystem exposure updates
- Config or secret impact:
  - only if the chosen finance-prep slice requires new integration config
- Observability impact:
  - record which new finance-prep capabilities changed operator feel and where
    gaps remain

## Rollback Plan

- Revert any newly exposed capability/config/integration changes from this packet.
- Disable any newly exposed finance-prep lane if it regresses trust boundaries
  or surface quality.
- Return to the prior OpenClaw/Hermes surface if the broader slice performs poorly.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking quality issues surfaced by the
  finance/bookkeeping slice.
- Do not let local optimization or hardening work hijack the packet unless it
  becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-06T01:43:29Z` Approved `WP-041` close-out and directed the repo to move forward.`
- `[Codex] 2026-04-06T01:43:29Z` Drafted `WP-042` directly from the live evidence in `.handoff/archive/WP-041-done.md` instead of defaulting back to the stale queue order. The mainline product gap is now finance/bookkeeping prep capability breadth. That is a better next slice than jumping to routines immediately, because `WP-041` already proved the broader doctrine point: product value rises when the operator covers more of the owner's actual day. This draft keeps the same discipline: open-ended surface, runtime-native and official ecosystem first, no broad unsafe authority, and non-blocking quality issues deferred to `.handoff/QUALITY.md`.`
- `[Owner] 2026-04-06T01:49:22Z` Approved `WP-042` and directed the repo to move ahead on the finance/bookkeeping prep slice as the next mainline packet.`
- `[Codex] 2026-04-06T01:58:00Z` Activated `WP-042` and closed `M0`. The exact first proving target is now explicit: bookkeeping and payout-review prep is the primary slice, finance-related follow-up identification is the secondary slice, and bookkeeper-context preparation stays in the same eval bar rather than becoming a separate integration lane. This keeps the packet broad enough to matter but narrow enough for a real substrate audit. The next step is `M1`: audit OpenClaw first, then Hermes, against the finance-prep bar and classify what is runtime-native, official ecosystem, or still thin custom-only.`
- `[Codex] 2026-04-06T02:18:00Z` Closed `M1` and recorded the sourcing output in `.handoff/wp-042-capability-sourcing.md`. The main verdict is narrower and better than a generic “add a finance integration”: OpenClaw remains the right live proof runtime, but the strongest first finance-prep substrate is a thin repo-owned extension of the current Shopify/plugin surface using official Shopify data first. Official runtime substrate is already sufficient on both OpenClaw and Hermes, but neither runtime removes the core finance-signal gap by itself. The current repo has no explicit payout/refund/dispute lane, while official Shopify docs show the order and Shopify Payments surfaces contain the right finance signals. So `M2` should start with order-financial enrichment and a finance-prep aggregation lane, and only escalate to Shopify Payments payout/dispute expansion or external finance systems if that thinner slice proves insufficient.`
- `[Codex] 2026-04-06T02:38:29Z` Closed `M2` locally and on the live OpenClaw proof tenant. The active plugin now registers two first-class finance tools: `operator.financePrep` and `operator.financeFollowups`. They use official Shopify order-financial fields first, stay inside the read/investigate/prepare boundary, and expose the finance lane directly through the normal tool surface rather than through prompt prose or browser work. Focused Vitest coverage passes, the tenant was redeployed with `ops/provision.ps1 -Action update -Tenant proof-owner`, and direct gateway tool invocations on `proof-owner` returned successful finance-prep output. The first live proof also clarified the current evidence ceiling: on this owner tenant, no obvious payment-status exceptions or refund activity surfaced in the sampled orders, and snapshot data was missing, so the finance-prep output is honest but still thin. Packet implication: `M3` should now test whether broad natural prompts actually reach this new finance lane cleanly and whether the current store provides enough real signal to make the slice feel materially broader.`
- `[Codex] 2026-04-06T02:51:18Z` Closed `M3` from live OpenClaw owner-surface dogfood on `proof-owner`. The natural bookkeeping prompt now clearly reaches the new finance lane: `Help me get ready for my bookkeeping and payout review.` triggered `operator.financePrep`, `operator.financeFollowups`, and then some extra Shopify follow-up tools, finishing in about `38.9s` with grounded bookkeeping-prep output. `What finance-related follow-ups should I handle today?` routed directly to `operator.financeFollowups` and completed in about `7.2s`, which is the cleanest proof that the new lane is discoverable through broad owner prompts rather than only through direct tool invocation. The remaining thinness is now narrower and more product-shaped: `What would I want in front of me before I talk to my bookkeeper?` answered in about `6.7s` but did not call the finance tools at all, which shows the next missing surface is not another finance-prep wrapper but richer document / payout / ledger context for review-packet assembly.`
- `[Codex] 2026-04-06T02:51:18Z` Closed `M4` and moved `WP-042` to `review-requested`. The packet succeeded on its core bet: OpenClaw now has a real first-class finance-prep lane for bookkeeping and payout-review preparation without adding unsafe financial authority or turning the surface into a workflow UI. The next bottleneck is also clear from live evidence: not routines yet, and not more local tuning of the finance prompt shape, but broader review-packet context around documents, spreadsheets, payout artifacts, and bookkeeper-facing prep. I recorded that recommendation in `.handoff/wp-042-gap-map.md`, logged the non-blocking tool-churn/latency issue in `.handoff/QUALITY.md`, and resequenced the next backlog packet around workspace-document and review-packet capability expansion before merchant-specific routines.`
- `[Codex] 2026-04-06T03:01:02Z` Addressed the only non-blocking concern from the implementation review by widening `extensions/shopify-assistant/src/finance-tools.test.ts`. The finance-tool coverage now explicitly exercises empty-order/missing-snapshot fallback behavior, out-of-range boundary fallback for follow-up limits, and the safe error path when Shopify access fails. Focused Vitest plus the repo harness both pass again, so the packet is cleanly ready for owner close-out rather than needing another implementation pass.`
- `[Owner] 2026-04-06T03:02:42Z` Approved `WP-042` close-out and directed the repo to archive the packet and push the resulting changes.`
