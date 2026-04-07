# Current Work Packet

## Header

- Packet ID: `WP-046`
- Title: Broader Dual-Runtime Merchant Workflow Parity
- Status: draft
- Gate: Phase C — prove a broader merchant workflow slice cleanly on both runtimes after capability-surface expansion
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: dual-runtime workflow selection, parity-gap critique, runtime-specific substrate comparison, eval evidence review
- Research support: `39`, `40`, `41`, `42`, `43`, `44`, `45`, `46`, `50`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-07T06:25:00Z`
- Updated: `2026-04-07T06:25:00Z`

## Problem

`WP-040` through `WP-045` materially broadened the OpenClaw owner surface:

- admin/business lane via Gmail and Calendar
- finance/bookkeeping prep
- review-packet prep via Docs and Sheets
- merchant-specific preference memory
- durable follow-ups / open loops
- supplier coordination
- a deliberate founder-research lane

That work corrected the earlier mistake of building product slices on a too-thin
substrate base. But the repo is now in a different position:

- OpenClaw has the broader actively installed owner surface
- Hermes remains a real product runtime with proven merchant/operator value
- some capability families are now mature enough that parity should be judged at
  the workflow level rather than one tool or one prompt at a time

So the next move is not another substrate-install packet. It is to choose one
broader merchant workflow that matters across the entrepreneur/operator surface
and measure whether both runtimes can support it credibly without forcing fake
parity or reopening settled capability work.

## User / Job To Be Done

The owner should be able to rely on both runtimes for at least one meaningful
broader merchant workflow, not just isolated capability slices.

That means the repo should know:

- which workflow is worth using as the next dual-runtime bar
- what each runtime can already do for that workflow
- where the next real parity gap is
- whether the next packet should close that gap or continue capability expansion

## Vision Link

- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `.handoff/archive/WP-040-done.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/archive/WP-042-done.md`
- `.handoff/archive/WP-043-done.md`
- `.handoff/archive/WP-044-done.md`
- `.handoff/archive/WP-045-done.md`

## Hypothesis

If we choose one broader merchant workflow and evaluate it directly across
OpenClaw and Hermes, then we can make the next program move from real product
evidence instead of assuming parity from piecemeal capability wins.

## User Outcome / UX Constraint

- The parity bar should be a real merchant/operator workflow, not a synthetic
  tool checklist.
- The product should stay open-ended and owner-facing rather than becoming a
  parity spreadsheet.
- We should only close parity gaps that materially improve the owner surface.

## Root Constraint / Invariant

- Do not force parity when one runtime is clearly stronger for a family.
- Prefer runtime-native and already-installed substrate before new custom layers.
- Do not broaden unsafe authority by default.
- Keep non-blocking quality issues in `.handoff/QUALITY.md`.

## Assumptions To Test

1. The repo is now broad enough to evaluate parity at the workflow level.
2. One broader merchant workflow can expose the next real dual-runtime gap more
   clearly than another single-family packet.
3. The right next parity target can be closed without reopening the whole
   capability-install program.

## Smallest Learning Slice

Choose one broader merchant workflow, evaluate it on both runtimes against the
current capability base, and record the next real parity decision.

## Thin-Slice Scope

### M0 — Choose The Broader Workflow Parity Bar

- Select one broader merchant workflow worth proving on both runtimes.
- Candidate shapes include:
  - morning operator review
  - business/admin prep flow
  - weekly review and prioritization
  - supplier follow-up and review flow

### M1 — Dual-Runtime Workflow Capability Audit

- Audit OpenClaw and Hermes against the chosen workflow.
- Classify what is already live, what is thin but closeable, and what is a real
  product/runtime difference.

### M2 — Close The Next Material Parity Gap

- Implement only the next material gap required for the chosen workflow.
- Keep the slice narrow enough to remain attributable to the workflow bar.

### M3 — Live Workflow Proof On Both Runtimes

- Dogfood the chosen workflow on both runtimes.
- Record what feels equivalent, what feels weaker, and what remains absent.

### M4 — Program Decision From Parity Evidence

- Decide whether the next packet should:
  - continue parity work
  - return to broader capability expansion
  - or move into a new product-surface family

## Out Of Scope

- Reopening the whole capability-install program from `WP-045`
- Broad new authority/action work
- Synthetic parity for capabilities that do not matter to owner experience

## Affected Areas

- Files:
  - `.handoff/`
  - `extensions/shopify-assistant/`
  - `runtime/openclaw/`
  - `runtime/hermes/`
- Systems:
  - OpenClaw owner runtime
  - Hermes owner runtime
- Trust boundaries:
  - no broad unsafe authority expansion by default

## References

### Internal

- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `.handoff/archive/WP-040-done.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/archive/WP-042-done.md`
- `.handoff/archive/WP-043-done.md`
- `.handoff/archive/WP-044-done.md`
- `.handoff/archive/WP-045-done.md`

### External

- Official docs:
  - `https://docs.openclaw.ai/`
  - `https://hermes-agent.nousresearch.com/docs/`
- Reference implementations / repos / examples:
  - none yet

## Acceptance Criteria

- [ ] One broader merchant workflow parity bar is chosen explicitly.
- [ ] Both runtimes are audited against that workflow.
- [ ] The next real parity gap is classified clearly.
- [ ] Any parity implementation stays inside existing trust boundaries by default.
- [ ] Live proof is gathered on both runtimes.
- [ ] The next program move is chosen from the parity evidence.

## Tests And Evals

- Tests to add or update:
  - only where the chosen parity slice changes runtime/plugin behavior
- Evals or scenarios to add or run:
  - live workflow prompts on both runtimes once `M0` chooses the parity bar
- Integration or boundary checks:
  - ensure no unintended authority expansion
- Manual smoke checks:
  - prove the chosen workflow on both owner runtimes

## Deployment Impact

- Runtime or infrastructure impact:
  - depends on the chosen parity slice
- Config or secret impact:
  - likely none unless the chosen workflow exposes a missing integration seam
- Observability impact:
  - parity evidence should be recorded durably in `.handoff/`

## Rollback Plan

- Revert or disable only the parity-specific changes made for the chosen
  workflow slice.
- Keep the broader installed capability base from `WP-045` intact.

## Deferred Quality Follow-Ups

- Existing non-blocking runtime/product seams remain in `.handoff/QUALITY.md`
  unless the chosen workflow makes one of them blocking.

## Notes / Discussion

- `[Owner] 2026-04-07T06:25:00Z` Approved `WP-045` close-out and directed the repo to move forward from the broadened capability base rather than reopening the substrate-coverage packet.`
- `[Codex] 2026-04-07T06:25:00Z` Closed `WP-045`, archived it, and drafted `WP-046` as the next queued packet. The new packet deliberately shifts from capability-install planning back to product evidence: use one broader workflow as the next dual-runtime parity bar, then decide whether parity work or another capability family should come next.`
