# Current Work Packet

## Header

- Packet ID: `WP-044`
- Title: Merchant-Specific Memory And Emergent Routines
- Status: draft
- Gate: Phase C — personalize the broader operator surface after admin, finance, and review-prep capability expansion
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: memory/routine product-surface critique, runtime-native memory substrate research, eval design for repeated operator behavior
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `49`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-06T06:05:00Z`
- Updated: `2026-04-06T06:05:00Z`

## Problem

`WP-041`, `WP-042`, and `WP-043` broadened the OpenClaw owner surface in the
right direction:

- inbox triage, grounded email reads, calendar agenda review, and meeting prep
- finance-prep and finance follow-up identification
- document/spreadsheet-backed review-packet preparation

Those packets proved that the operator now covers much more of the owner’s real
day. But the next mainline gap is also clearer now:

- the operator is still too generic across repeated owner work
- answers can stay relevant only to the current prompt instead of this specific
  merchant’s history, preferences, and recurring preparation patterns
- repeated prep asks still require rebuilding context each time instead of
  gradually becoming this owner’s operator

So the next move is not another substrate packet and not action loops yet. It
is merchant-specific memory and emergent routines.

## User / Job To Be Done

The owner should feel that the operator remembers how they run the business and
gets better at recurring work over time.

That includes prompts like:

- `What should I care about this morning?`
- `What do I usually want in front of me before bookkeeping review?`
- `Prepare my supplier review the way I usually like it.`
- `What follow-ups am I probably forgetting again?`

The owner should not need to configure a workflow engine or teach the same
preferences over and over. The surface should stay open-ended while becoming
more personally relevant and more routine-aware.

## Vision Link

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `.handoff/wp-043-gap-map.md`
- `.handoff/DECISIONS.md`

## Hypothesis

If we add a thin merchant-specific memory and routine layer on top of the
broader operator surface, then the product will feel materially less generic
and more like this owner’s operator without requiring broad new action
authority.

## User Outcome / UX Constraint

- The owner should still start from broad natural prompts.
- The operator should become more relevant across repeated work, not merely
  expose more tools.
- The surface should stay open-ended and agentic, not become a routine editor
  or settings-heavy workflow system.
- The first slice should materially improve at least one repeated prep or
  follow-up prompt class.
- Both runtimes should remain in product view even if OpenClaw leads the first
  live proof again.

## Root Constraint / Invariant

- Prefer runtime-native and official ecosystem memory/routine capability before
  custom layers.
- Expand personalization and preparation breadth before broad new side-effect
  authority.
- Do not add broad unsafe action authority by default.
- Do not let non-blocking quality or optimization work hijack the packet;
  defer it to `.handoff/QUALITY.md`.
- Keep the product broad and owner-facing, not workflow-first.

## Assumptions To Test

1. The next mainline unlock after review-packet prep is merchant-specific
   relevance and emergent routines, not another substrate packet.
2. OpenClaw and Hermes already have enough substrate to support a thin but real
   memory/routine layer.
3. A useful first slice can stay inside read/investigate/prepare plus suggested
   routine behavior.
4. Personal relevance matters more right now than introducing broad new action
   authority.

## Smallest Learning Slice

Choose one repeated owner preparation/follow-up pattern, capture the minimum
merchant-specific memory needed for it, and prove that the operator gets more
personally relevant on the live owner surface before expanding into broader
routine behavior.

## Thin-Slice Scope

### M0 — First Routine / Memory Slice Choice And Eval Bar

- Decide which repeated owner pattern is worth proving first.
- Start from `WP-041` through `WP-043` live evidence and `research/45`.
- Leading candidates at packet draft time are:
  - bookkeeping review prep preferences
  - supplier review prep preferences
  - recurring follow-up / “what am I forgetting” patterns
- Define a small explicit eval subset for this packet.

### M1 — Runtime-Native And Official Memory / Routine Capability Sourcing

- Audit OpenClaw first against the chosen slice.
- Audit Hermes second as comparison/fallback substrate.
- Classify what is:
  - runtime-native
  - official ecosystem
  - thin custom-only

### M2 — First Merchant-Specific Memory And Routine Slice

- Implement the narrowest useful memory/routine lane for the chosen repeated
  owner pattern.
- Keep OpenClaw as the primary live proof runtime unless `M1` shows the slice
  is materially blocked there.
- Keep the slice inside the read/investigate/prepare boundary plus suggested
  routines.

### M3 — Live Dogfood On Repeated Owner Prompts

- Dogfood the new memory/routine lane on the live owner surface.
- Capture where the operator now feels more personally relevant and where it
  still feels generic.

### M4 — Next-Step Decision From Real Surface Evidence

- Record what changed in operator feel and where the next bottleneck is.
- Decide whether the next packet should be:
  - more routine breadth
  - first authority-gated operator actions
  - another capability family

## Out Of Scope

- Broad new action authority
- Workflow-editor UX
- Full routine engine or large control-plane expansion
- Dedicated quality/hardening pass

## Affected Areas

- Files:
  - `extensions/shopify-assistant/`
  - `runtime/openclaw/`
  - `runtime/hermes/`
  - `ops/`
  - `.handoff/CURRENT.md`
- Systems:
  - OpenClaw owner surface
  - Hermes comparison/fallback surface
  - any runtime-native memory or routine substrate chosen in `M1`
- Trust boundaries:
  - broaden memory/personalization coverage
  - no broad unsafe action authority by default

## References

### Internal

- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/archive/WP-042-done.md`
- `.handoff/archive/WP-043-done.md`
- `.handoff/wp-043-gap-map.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - official OpenClaw docs for any chosen memory/routine substrate
  - official Hermes docs for any comparison/fallback substrate
- Reference implementations / repos / examples:
  - use only if a specific runtime-native or official ecosystem pattern is adopted
- Other supporting sources:
  - none yet

## Acceptance Criteria

- [ ] The packet identifies the first repeated owner pattern worth proving.
- [ ] Runtime-native and official ecosystem sourcing is documented for the chosen slice.
- [ ] The new slice materially improves at least one repeated owner prompt class.
- [ ] The operator surface remains open-ended rather than workflow-shaped.
- [ ] No new broad unsafe action authority is introduced by default.
- [ ] Both runtimes remain part of the product reasoning, even if one leads the live proof.
- [ ] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [ ] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - only where specific runtime/plugin/adapter behavior is changed
  - regression tests for any existing business/admin path that is affected
- Evals or scenarios to add or run:
  - repeated owner prompts based on the chosen slice
  - at least one “do it the way I usually like it” style prompt if applicable
- Integration or boundary checks:
  - no unintended unsafe action authority expansion
  - any new memory/routine exposure matches the intended trust boundary
- Manual smoke checks:
  - live owner-surface prompts on the chosen repeated-work slice
  - cross-runtime spot checks where feasible

## Deployment Impact

- Runtime or infrastructure impact:
  - likely tenant/runtime config changes on one or both runtimes
  - possible memory/routine substrate exposure updates
- Config or secret impact:
  - only if the chosen slice requires new integration config
- Observability impact:
  - record which new memory/routine behaviors changed operator feel and where
    gaps remain

## Rollback Plan

- Revert any newly exposed memory/routine capability/config/integration changes
  from this packet.
- Disable any newly exposed routine lane if it regresses trust boundaries or
  surface quality.
- Return to the prior OpenClaw/Hermes surface if the broader slice performs
  poorly.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking quality issues surfaced by the
  memory/routine slice.
- Do not let local optimization or hardening work hijack the packet unless it
  becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-06T06:05:00Z` Approved `WP-043` close-out and directed the repo to keep moving forward.`
- `[Codex] 2026-04-06T06:05:00Z` Drafted `WP-044` directly from the live evidence in `.handoff/wp-043-gap-map.md` instead of defaulting to another substrate packet. `WP-043` proved the docs/sheets/review-packet lane is real and discoverable, but the remaining thinness is now merchant-specific relevance across repeated work. This draft keeps the same doctrine: broad open-ended surface first, then merchant-specific memory and emergent routines, with no broad unsafe action authority and non-blocking quality work deferred to `.handoff/QUALITY.md`.`
