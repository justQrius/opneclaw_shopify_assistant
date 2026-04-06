# Current Work Packet

## Header

- Packet ID: `WP-043`
- Title: Documents, Spreadsheets, And Review-Packet Prep Capability Expansion
- Status: done
- Gate: Phase C — broaden the merchant operator surface across review-packet preparation after the first admin and finance lanes
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: document/spreadsheet substrate research, runtime-native integration critique, product-surface review for review-packet prep
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `49`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-06T03:05:00Z`
- Updated: `2026-04-06T06:05:00Z`

## Problem

`WP-041` and `WP-042` proved two important business/admin lanes on the live
OpenClaw owner surface:

- inbox / customer reply drafting
- calendar / meeting prep
- bookkeeping / payout-review prep
- finance-related follow-up identification

Those packets broadened the operator in the right direction, but they also made
the next mainline gap clear:

- the operator still struggles to assemble a real review packet for the owner
- prompts that depend on documents, spreadsheets, payout artifacts, or
  bookkeeper-facing preparation remain thin or generic
- the surface can answer from Shopify, Gmail, and Calendar, but it still lacks
  enough workspace context to help the owner prepare for real review work

So the next move is not routines yet and not more prompt-local tuning of the
finance lane. It is broader document, spreadsheet, and review-packet prep
capability.

## User / Job To Be Done

The owner should be able to bring review-prep questions to the operator the
same way they can now bring inbox, meeting, and finance-prep questions.

That includes prompts like:

- `What should I have in front of me before I talk to my bookkeeper?`
- `Pull together what I need for payout and bookkeeping review.`
- `Prepare the docs and notes I need for my supplier review.`
- `Help me get ready for this week’s business review.`

The owner should not need to switch into a document mode or file browser. The
surface should stay open-ended while becoming materially better at preparation
work that depends on shared docs, spreadsheets, and review artifacts.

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
- `.handoff/wp-042-gap-map.md`
- `.handoff/DECISIONS.md`

## Hypothesis

If we expose a narrow but real review-packet preparation lane using
runtime-native and official ecosystem document/spreadsheet capability first,
then the operator will become materially better at owner review prep without
collapsing into a document UI or requiring broad file mutation authority.

## User Outcome / UX Constraint

- The owner should still be able to start with broad natural prompts.
- The operator should help assemble review-packet context, not just give
  generic advice about what documents usually matter.
- The surface should stay open-ended and agentic, not become a document wizard
  or spreadsheet UI.
- The new lane should materially improve at least one real review-prep prompt
  class.
- Both runtimes should remain in product view even if OpenClaw leads the first
  live proof again.

## Root Constraint / Invariant

- Prefer runtime-native and official ecosystem capability before custom layers.
- Expand read/investigate/prepare breadth first.
- Do not add broad unsafe file or document mutation authority by default.
- Do not let non-blocking quality or optimization work hijack the packet;
  defer it to `.handoff/QUALITY.md`.
- Keep the product broad and owner-facing, not mode-first or dashboard-first.

## Assumptions To Test

1. The next mainline capability unlock after finance-prep is review-packet
   context around docs, spreadsheets, and shared artifacts, not routines yet.
2. OpenClaw and Hermes already have enough substrate to support a narrow but
   real document/spreadsheet prep lane.
3. Review-packet prep requires broader context assembly more than it requires
   new side-effect authority.
4. A useful first slice can stay in the read/investigate/prepare boundary.

## Smallest Learning Slice

Choose the first review-packet prompts worth proving, expose the narrowest
useful document/spreadsheet capability lane for them, and dogfood it on the
live owner surface before expanding into broader workspace operations.

## Thin-Slice Scope

### M0 — Review-Packet Slice Choice And Eval Bar

- Decide which review-packet prompts are worth proving first.
- Start from `WP-042` live evidence, especially `.handoff/wp-042-gap-map.md`,
  plus `research/46`.
- Leading candidates at packet draft time are:
  - bookkeeping / payout review packet prep
  - supplier / vendor review prep
  - weekly business review prep using docs and spreadsheets
- Define a small explicit eval subset for this packet, including:
  - `What should I have in front of me before I talk to my bookkeeper?`
  - `Pull together what I need for payout and bookkeeping review.`
  - `Prepare the docs and notes I need for my supplier review.`
- Define what counts as success:
  - materially broader usefulness on review-packet prompts
  - open-ended handling
  - runtime-native or official ecosystem leverage
  - no broad unsafe file authority

Prove:
- the packet is targeting a real owner prep burden, not integration novelty.

### M1 — Runtime-Native And Official Capability Sourcing

- Audit OpenClaw first against the chosen review-packet slice.
- Explicitly check, as relevant:
  - the active plugin surface
  - current Google Workspace lane (`gws` wrappers / tools)
  - docs / sheets / drive related substrate
  - browser / web_search / web_fetch
  - ClawHub / official ecosystem options
  - any official or near-official workspace/doc integration options that fit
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

### M2 — First Documents / Spreadsheets / Review-Packet Capability Slice

- Implement the narrowest useful prep lane for the chosen review-packet prompts.
- Favor operator usefulness over integration count.
- Keep OpenClaw as the primary live proof runtime unless `M1` says the chosen
  slice is materially blocked there.
- Reuse the current Google Workspace/admin lane where it genuinely helps, but
  do not force the slice to depend on mutation authority if a thinner read-only
  path is better.
- Keep the slice in the read/investigate/prepare boundary.

Prove:
- the operator can materially help with real review-packet preparation work.

### M3 — Live Dogfood On Review-Prep Prompts

- Dogfood the new lane on the live owner surface.
- Capture where the operator now feels broader and where review-packet prep
  still feels thin.
- Keep Hermes in view through spot checks or portability review if needed, not
  as a parity-only packet.

Prove:
- the new lane changes the felt value of review-prep prompts.

### M4 — Next-Step Decision From Real Surface Evidence

- Record what changed in operator feel and where the next bottleneck is.
- Decide whether the next packet should be:
  - merchant-specific memory and emergent routines
  - first authority-gated operator actions
  - another business/admin capability family

Prove:
- the next sequence step is grounded in live product evidence, not the stale
  pre-`WP-042` queue order.

## Out Of Scope

- Broad file/document mutation authority
- Routines or merchant-specific memory engine
- First authority-gated action loop
- Large custom control-plane expansion
- Full workspace coverage in one packet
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
  - plugin/adaptor surface where it intersects docs/spreadsheets/review prep
  - any newly exposed official/runtime-native workspace lane
- Trust boundaries:
  - broaden read/investigate/prepare coverage
  - no broad unsafe file or document authority by default

## References

### Internal

- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/archive/WP-042-done.md`
- `.handoff/wp-039-eval-prompts.md`
- `.handoff/wp-042-gap-map.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - official OpenClaw docs for any chosen docs/spreadsheets/admin substrate
  - official Hermes docs for any comparison/fallback substrate
  - official docs for any adopted workspace/document integration
- Reference implementations / repos / examples:
  - use only if a specific runtime-native or official ecosystem pattern is adopted
- Other supporting sources:
  - none yet

## Acceptance Criteria

- [x] The packet identifies the first review-packet prep prompts worth proving.
- [x] Runtime-native and official ecosystem sourcing is documented for the chosen slice.
- [x] The new slice materially improves at least one real review-packet prompt class.
- [x] The operator surface remains open-ended rather than workflow-shaped.
- [x] No new broad unsafe file/document authority is introduced by default.
- [x] Both runtimes remain part of the product reasoning, even if one leads the live proof.
- [x] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - only where specific runtime/plugin/adapter behavior is changed
  - regression tests for any existing business/admin path that is affected
- Evals or scenarios to add or run:
  - `What should I have in front of me before I talk to my bookkeeper?`
  - `Pull together what I need for payout and bookkeeping review.`
  - `Prepare the docs and notes I need for my supplier review.`
  - selected additional review-prep prompts shaped by `research/46`
- Integration or boundary checks:
  - no unintended unsafe file/document authority expansion
  - any new capability exposure matches the intended trust boundary
- Manual smoke checks:
  - live owner-surface prompts on the chosen review-packet slice
  - cross-runtime spot checks where feasible

## Deployment Impact

- Runtime or infrastructure impact:
  - likely tenant/runtime config changes on one or both runtimes
  - possible plugin or ecosystem exposure updates
- Config or secret impact:
  - only if the chosen review-packet slice requires new integration config
- Observability impact:
  - record which new review-prep capabilities changed operator feel and where
    gaps remain

## Rollback Plan

- Revert any newly exposed capability/config/integration changes from this packet.
- Disable any newly exposed review-prep lane if it regresses trust boundaries
  or surface quality.
- Return to the prior OpenClaw/Hermes surface if the broader slice performs poorly.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking quality issues surfaced by the
  documents/spreadsheets slice.
- Do not let local optimization or hardening work hijack the packet unless it
  becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-06T03:02:42Z` Approved `WP-042` close-out and directed the repo to keep moving forward after the finance-prep slice landed.`
- `[Codex] 2026-04-06T03:05:00Z` Drafted `WP-043` directly from the live evidence in `.handoff/wp-042-gap-map.md` instead of defaulting back to routines. `WP-042` proved the finance lane is real and discoverable, but it also exposed the next product-shaped gap: the operator still lacks enough document, spreadsheet, and review-packet context to help the owner prepare for real bookkeeping, supplier, and business-review conversations. This draft keeps the same doctrine: broad open-ended surface, runtime-native and official ecosystem first, no unsafe authority expansion, and non-blocking quality work deferred to `.handoff/QUALITY.md`.`
- `[Owner] 2026-04-06T03:28:33Z` Approved `WP-043` and directed the repo to move ahead on the documents/spreadsheets/review-packet capability slice.`
- `[Codex] 2026-04-06T03:28:33Z` Activated `WP-043` and closed `M0`. The first proving target is now explicit: bookkeeper-review packet prep is the primary slice, supplier-review packet prep is the secondary slice, and broader weekly business-review prep stays in the eval bar rather than becoming a separate integration lane at the start. The exact first eval prompts are: `What should I have in front of me before I talk to my bookkeeper?`, `Pull together what I need for payout and bookkeeping review.`, and `Prepare the docs and notes I need for my supplier review.` The next step is `M1`: audit OpenClaw first, then Hermes, against this review-packet bar and classify what is runtime-native, official ecosystem, or still thin custom-only.`
- `[Codex] 2026-04-06T03:33:34Z` Closed `M1` and recorded the sourcing note in `.handoff/wp-043-capability-sourcing.md`. The main decision is to stay OpenClaw-first and extend the already proven repo-owned `gws` lane instead of widening into MCP servers, gateways, or a broad custom integration. Hermes remains the comparison/fallback runtime because its bundled Google Workspace skill already covers Drive / Docs / Sheets, but the recommended `M2` path is narrower: add first-class OpenClaw review-prep tools backed by thin read-only Drive / Docs / Sheets wrappers so broad owner prompts can naturally assemble a bookkeeper or supplier review packet without turning the product into a file browser.`
- `[Codex] 2026-04-06T04:18:00Z` Closed `M2`. The active OpenClaw plugin now exposes the first review-prep lane through `operator.reviewArtifactSearch`, `operator.reviewDocumentRead`, `operator.reviewSheetRead`, and `operator.reviewPacketPrep`. The implementation stays inside the read/investigate/prepare boundary and composes Google Workspace artifact search with the existing finance-prep lane. Live proof on `proof-owner` now succeeds end-to-end for direct tool invocation after widening Google API enablement and refreshing the tenant-local `gws` token cache. The current connected workspace content is real but generic, so the next step is `M3`: dogfood the owner prompts and measure whether the lane feels materially better for real bookkeeping and supplier review preparation rather than only passing direct tool checks.`
- `[Codex] 2026-04-06T05:05:00Z` Closed `M3` and `M4` and moved `WP-043` to `review-requested`. Live owner-surface proof showed the new review-packet lane is real and naturally discoverable from broad prompts: bookkeeper-review asks now route through `operator.reviewPacketPrep` and the finance lane, payout/bookkeeping review prep can assemble a grounded packet from workspace artifacts plus Shopify finance context, and supplier-review prep also reaches the right lane instead of collapsing to generic Shopify-only reasoning. The remaining weakness is no longer missing Drive / Docs / Sheets capability. It is review-packet quality: the connected workspace content is still generic, and some turns remain verbose, repetitive, or add extra prep/tool churn after finding the right lane. I recorded that in `.handoff/wp-043-gap-map.md` and deferred the non-blocking quality piece to `.handoff/QUALITY.md`. The main sequence decision is now clear: the next likely product unlock is merchant-specific memory and emergent routines (`WP-044`) so the operator can become more relevant and less generic across the now-broader capability surface, not another substrate packet for documents/spreadsheets.`
- `[Codex] 2026-04-06T05:45:00Z` Addressed the `WP-043` implementation review follow-up by recording the durable review outcome in `.handoff/REVIEWS.md` as `R050` and rerunning the targeted plugin suite. The current packet now has explicit verification for the changed surface: `npx vitest run extensions/shopify-assistant/index.test.ts extensions/shopify-assistant/src/admin-tools.test.ts extensions/shopify-assistant/src/finance-tools.test.ts extensions/shopify-assistant/src/review-tools.test.ts` -> `65 passed`. `WP-043` is clean for owner close-out.`
- `[Owner] 2026-04-06T06:05:00Z` Approved `WP-043` close-out. The review-packet preparation lane is now accepted as part of the live OpenClaw owner surface, and the next packet should move into merchant-specific memory and emergent routines rather than another substrate-only expansion.`
