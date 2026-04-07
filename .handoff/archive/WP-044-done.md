# Current Work Packet

## Header

- Packet ID: `WP-044`
- Title: Merchant-Specific Memory And Emergent Routines
- Status: done
- Gate: Phase C — personalize the broader operator surface after admin, finance, and review-prep capability expansion
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: memory/routine product-surface critique, runtime-native memory substrate research, eval design for repeated operator behavior
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `49`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-06T06:05:00Z`
- Updated: `2026-04-06T19:35:00Z`

## Problem

`WP-041`, `WP-042`, and `WP-043` broadened the OpenClaw owner surface in the
right direction:

- inbox triage, grounded email reads, calendar agenda review, and meeting prep
- finance-prep and finance follow-up identification
- document/spreadsheet-backed review-packet preparation

Those packets proved that the operator now covers much more of the owner’s real
day. But the next mainline gap was also clear:

- the operator was still too generic across repeated owner work
- answers could stay relevant only to the current prompt instead of this
  specific merchant’s history, preferences, and recurring preparation patterns
- repeated prep asks still required rebuilding context each time instead of
  gradually becoming this owner’s operator

So the packet’s job was to prove the first thin merchant-specific memory and
routine slice without jumping ahead to a workflow editor or broad action
authority.

## User / Job To Be Done

The owner should feel that the operator remembers how they run the business and
gets better at recurring work over time.

That included prompts like:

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
- Both runtimes should remain in product view even if OpenClaw led the first
  live proof.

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
3. The first useful slice should cover both:
   - merchant facts/preferences for repeated prep work
   - interaction patterns that reveal what the owner repeatedly asks for
4. A useful first slice can stay inside read/investigate/prepare plus routine
   suggestion and merchant confirmation, without any autonomous durable
   execution yet.
5. Personal relevance matters more right now than introducing broad new action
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
- Leading candidates at packet draft time were:
  - bookkeeping review prep preferences
  - recurring follow-up / `what am I forgetting` patterns
  - supplier review prep preferences
- M0 decision:
  - primary first slice: bookkeeping review prep preferences
  - secondary first slice: recurring follow-up / `what am I forgetting`
    patterns
  - deferred from the first proof: supplier review prep preferences
- Define a small explicit eval subset for this packet, including cross-session
  personal-relevance prompts:
  - `What should I have in front of me for bookkeeping review this time?`
  - `Prepare my bookkeeping review the way I usually like it.`
  - `What follow-ups am I probably forgetting again?`
  - `What should I care about this morning based on how I usually run things?`
  - `What changed from the way you prepared this for me last time?`

### M1 — Runtime-Native And Official Memory / Routine Capability Sourcing

- Audit OpenClaw first against the chosen slice.
- Explicitly audit:
  - OpenClaw memory/session substrate
  - plugin config/state surfaces already available to the owner runtime
  - runtime-native or official ecosystem support for saved preferences,
    standing instructions, or recurring prep patterns
- Audit Hermes second as comparison/fallback substrate.
- Classify what is:
  - runtime-native
  - official ecosystem
  - thin custom-only
- Outcome:
  - stay OpenClaw-first
  - use workspace-native memory surfaces (`USER.md`, `MEMORY.md`, workspace
    memory/session data)
  - keep Hermes as comparison/fallback

### M2 — First Merchant-Specific Memory And Routine Slice

- Implemented the narrowest useful memory/routine lane for the chosen repeated
  owner pattern.
- Added first-class plugin tools:
  - `operator.preferenceContext`
  - `operator.preferenceConfirm`
- Kept the slice inside read/investigate/prepare plus:
  - observation of repeated owner preferences/patterns
  - suggestion of a possible routine or remembered preference
  - merchant confirmation or rejection of that suggestion
- Explicitly excluded:
  - autonomous durable execution
  - workflow-editor UX
  - broad action authority

### M3 — Live Dogfood On Repeated Owner Prompts

- Deployed to the live OpenClaw owner surface.
- Confirmed a real bookkeeping preference on the tenant:
  - `Always start with outstanding bookkeeping issues first.`
- Proved the two strongest bookkeeping prep prompts materially changed after
  confirmation and now anchored on remembered preference context.

### M4 — Next-Step Decision From Real Surface Evidence

- Recorded that the primary bookkeeping-preference memory slice worked.
- Identified the remaining gap correctly:
  - broader recurring-pattern and morning-priority routine feel is still thin
  - some of that thinness is due to degraded OpenClaw generic `memory_search`
    on the proof host (`Q007`)
- Decided the packet succeeded and should close without letting the runtime
  quality seam hijack the packet.

## Out Of Scope

- Broad new action authority
- Workflow-editor UX
- Full routine engine or large control-plane expansion
- Dedicated quality/hardening pass

## Affected Areas

- Files:
  - `extensions/shopify-assistant/`
  - `ops/`
  - `.handoff/CURRENT.md`
  - `.handoff/QUALITY.md`
  - `.handoff/REVIEWS.md`
- Systems:
  - OpenClaw owner surface
  - Hermes comparison/fallback surface
  - OpenClaw workspace-native memory substrate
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
- `.handoff/wp-044-capability-sourcing.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - https://docs.openclaw.ai/concepts/memory
  - https://docs.openclaw.ai/concepts/agent-workspace
  - https://docs.openclaw.ai/automation/hooks
  - https://docs.openclaw.ai/automation/standing-orders
  - https://docs.openclaw.ai/heartbeat
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/memory/
  - https://hermes-agent.nousresearch.com/docs/user-guide/sessions/
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/skills/
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/honcho/

## Acceptance Criteria

- [x] The packet identifies the first repeated owner pattern worth proving.
- [x] Runtime-native and official ecosystem sourcing is documented for the chosen slice.
- [x] The new slice materially improves at least one repeated owner prompt class.
- [x] The eval bar includes concrete cross-session prompts for "feels like my operator" rather than only capability prompts.
- [x] The operator surface remains open-ended rather than workflow-shaped.
- [x] No new broad unsafe action authority is introduced by default.
- [x] The first slice is explicitly limited to observation, suggestion, and merchant confirmation rather than autonomous durable execution.
- [x] Both runtimes remain part of the product reasoning, even if one leads the live proof.
- [x] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests updated:
  - `extensions/shopify-assistant/index.test.ts`
  - `extensions/shopify-assistant/src/review-tools.test.ts`
  - `extensions/shopify-assistant/src/memory-tools.test.ts`
- Live evals run:
  - `What should I have in front of me for bookkeeping review this time?`
  - `Prepare my bookkeeping review the way I usually like it.`
  - `What follow-ups am I probably forgetting again?`
  - `What should I care about this morning based on how I usually run things?`
  - `What changed from the way you prepared this for me last time?`
- Verification:
  - `68 passed` on targeted plugin tests
  - `python scripts/audit_repo.py .`
  - `python scripts/check_packet_scope.py .`

## Deployment Impact

- Runtime or infrastructure impact:
  - OpenClaw owner surface updated to expose the new preference-memory lane
  - tenant workspace bootstrap updated to seed memory files
- Config or secret impact:
  - none beyond existing runtime/workspace setup
- Observability impact:
  - live dogfood now makes it obvious where repo-managed preference memory works
    and where generic runtime memory remains thin

## Rollback Plan

- Revert any newly exposed memory/routine capability/config/integration changes
  from this packet.
- Disable any newly exposed routine lane if it regresses trust boundaries or
  surface quality.
- Return to the prior OpenClaw/Hermes surface if the broader slice performs
  poorly.

## Deferred Quality Follow-Ups

- `Q007` — OpenClaw generic `memory_search` is degraded on the proof tenant
  because embeddings calls return `404`.
- Keep runtime memory-provider quality separate from the proven repo-managed
  preference slice.

## Notes / Discussion

- `[Owner] 2026-04-06T06:05:00Z` Approved `WP-043` close-out and directed the repo to keep moving forward.`
- `[Codex] 2026-04-06T06:05:00Z` Drafted `WP-044` directly from the live evidence in `.handoff/wp-043-gap-map.md` instead of defaulting to another substrate packet. `WP-043` proved the docs/sheets/review-packet lane is real and discoverable, but the remaining thinness is now merchant-specific relevance across repeated work. This draft keeps the same doctrine: broad open-ended surface first, then merchant-specific memory and emergent routines, with no broad unsafe action authority and non-blocking quality work deferred to `.handoff/QUALITY.md`.`
- `[Codex] 2026-04-06T07:45:00Z` Addressed the `WP-044` draft review concerns in-place. `M0` now names the first proving target more concretely: bookkeeping review prep preferences first, recurring follow-up patterns second. The packet now includes explicit cross-session "feels like my operator" eval prompts instead of only broad capability asks. `M1` now names the concrete substrates to audit on both runtimes: OpenClaw memory/session/plugin config surfaces first, Hermes memory/session APIs second. `M2` is also sharpened: the first slice includes observation, suggestion, and merchant confirmation, but explicitly excludes autonomous durable execution. Memory scope is now clear too: both merchant facts/preferences and repeated interaction patterns are in scope for the first slice, but only where they improve repeated preparation/follow-up work.`
- `[Owner] 2026-04-06T08:05:00Z` Approved `WP-044` after the rereview sharpening. The first implementation slice should proceed with bookkeeping review prep preferences as the primary proving target, recurring follow-up patterns as the secondary target, and conversational confirmation rather than any workflow approval UI.`
- `[Codex] 2026-04-06T08:20:00Z` Activated `WP-044` and closed `M0`. The first proving target is now locked to bookkeeping review prep preferences, with recurring follow-up / \`what am I forgetting\` patterns as the secondary target. The initial eval bar is the five explicit cross-session prompts already in the packet, and supplier-review preferences are deliberately deferred from the first proof because the current live evidence for repeated preference there is weaker. The next step is `M1`: audit the concrete memory/session substrates on OpenClaw first, then Hermes, and decide what is runtime-native, official ecosystem, or still thin custom-only for this first memory/routine slice.`
- `[Codex] 2026-04-06T08:35:00Z` Closed `M1` and recorded the sourcing note in `.handoff/wp-044-capability-sourcing.md`. The main decision is to stay OpenClaw-first and build the first slice on workspace-native memory surfaces rather than introducing a new memory platform. OpenClaw already gives us the right native substrate for this phase through workspace bootstrap files (`MEMORY.md`, `USER.md`, `AGENTS.md`, `HEARTBEAT.md`), automatic memory flush, and the bundled `session-memory` hook. Hermes remains the comparison/fallback runtime because its built-in persistent memory, `session_search`, and procedural memory via skills are stronger than we need for the first slice and help confirm the product direction. The recommended `M2` path is a thin repo-owned layer over OpenClaw workspace-native memory that separates explicit owner facts/preferences from inferred repeated patterns, and only makes inferred patterns durable after conversational merchant confirmation.`
- `[Codex] 2026-04-06T12:35:00Z` Closed `M2` locally. The first thin merchant-memory layer now exists as first-class plugin tools rather than a hidden runtime seam: `operator.preferenceContext` reads confirmed owner preferences plus repeated-pattern suggestions from workspace-native memory, and `operator.preferenceConfirm` records conversational confirmation or rejection back into the managed workspace `USER.md` block. The tenant workspace bootstrap now seeds `USER.md` and `MEMORY.md`, and `operator.reviewPacketPrep` now composes the bookkeeping review-prep lane with remembered preferences/pattern suggestions so broad prep prompts can start feeling more personal without needing a workflow editor. Targeted plugin verification passes: `68 passed` across `index.test.ts`, `admin-tools.test.ts`, `finance-tools.test.ts`, `review-tools.test.ts`, and `memory-tools.test.ts`. The next step is `M3`: deploy this slice to the OpenClaw owner surface and dogfood the repeated cross-session prompts.`
- `[Codex] 2026-04-06T17:20:00Z` `M3` is in progress with useful live signal. The `WP-044` slice deployed cleanly to `proof-owner`, and direct live checks confirmed the new memory lane is real on the owner runtime: `operator.preferenceContext`, `operator.preferenceConfirm`, and the bookkeeping `operator.reviewPacketPrep` composition all work live, and a confirmed bookkeeping preference now feeds back into the prep packet. The broad owner prompts you ran showed mixed but meaningful discovery: bookkeeping/follow-up style prompts did reach `operator.preferenceContext` on the live surface, but some cross-session prompts still fell back to OpenClaw's generic `memory_search` path instead of the repo-managed preference lane. On this host, `memory_search` is currently degraded because embeddings sync is failing with `404 /v1/embeddings not found`, which makes those generic cross-session probes thinner than they should be. So the live state is not "memory layer missing" anymore. It is: repo-managed merchant memory works, but broad prompt routing between the repo-managed preference lane and OpenClaw's generic memory path is still uneven.`
- `[Codex] 2026-04-06T18:45:00Z` Closed `M3` and `M4` from the latest live bookkeeping reruns and moved `WP-044` to `review-requested`. The decisive signal is now clear: once a confirmed bookkeeping preference existed on the tenant, the two strongest primary-slice prompts materially changed on the live OpenClaw owner surface. The latest streamed answers explicitly anchored on the remembered preference, using language like `Based on your confirmed preference to start with outstanding issues` and `Bookkeeping Review Prep — Starting With Outstanding Issues`, rather than rebuilding a generic packet from scratch. That is enough to prove the main packet hypothesis: the operator now feels more like this merchant's operator for at least one repeated prep class. The remaining weakness is narrower and correctly separated from the main slice: broader recurring-pattern prompts are still uneven because some turns fall back to OpenClaw's degraded generic `memory_search` path (`Q007`) instead of the repo-managed preference lane. So the packet outcome is: primary bookkeeping-preference memory worked; broader follow-up / morning-priority routine feel is still the next gap, not missing memory substrate.`
- `[Codex] 2026-04-06T19:20:00Z` Recorded the implementation review approval (`R055`) and confirmed `WP-044` is clean for owner close-out. The review agrees with the live result: the thin workspace-native memory layer is the right product shape, explicit versus inferred memory is separated correctly, the first-class tool surface is discoverable, and the primary packet hypothesis is proven for bookkeeping prep. The only meaningful remaining issue stays deferred in `Q007` as a runtime memory-quality seam, not a blocker on this packet.`
- `[Owner] 2026-04-06T19:35:00Z` Approved `WP-044` close-out after `R055`. The packet should move to archive, with the next work returning to the queued product sequence rather than spending more time on the proof-host memory-quality seam.`
