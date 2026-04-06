# Current Work Packet

## Header

- Packet ID: `WP-041`
- Title: Broader Business And Admin Operator Capability Expansion
- Status: done
- Gate: Phase C — broaden the merchant operator surface across daily business/admin life after dual-runtime baseline proof
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: runtime-native admin capability sourcing, integration surface research, cross-runtime parity critique on the broader owner/admin surface
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `48`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-05T20:05:00Z`
- Updated: `2026-04-06T01:43:29Z`

## Problem

`WP-039` and `WP-040` proved something important on both runtimes:

- the operator surface should be open-ended, not workflow-shaped
- runtime-native capability is already strong enough to matter
- both Hermes and OpenClaw can support a credible owner surface

But the live parity evidence also exposed the main remaining product gap:

- the product is still too Shopify-centric
- admin prompts are still weak
- the operator does not yet cover enough of the owner's real daily business life

So the next product step is not more local routing optimization, more bootstrap
work, or routine formation yet. It is broader business/admin capability
expansion.

## User / Job To Be Done

The owner should be able to bring daily business/admin work to the operator,
not just store-state questions.

That includes prompts like:

- `What admin stuff should I handle today?`
- `Prepare my supplier call.`
- `Draft the customer replies I should send this morning.`
- `Help me get ready for bookkeeping and payout review.`
- `What follow-ups am I probably forgetting right now?`

The owner should not need to think in terms of workflows or tool categories.
The surface should stay open-ended while becoming useful across more of the
owner's actual day.

## Vision Link

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/48-mixed-source-synthesis-typed-evidence-and-evolving-shopify-surface.md`
- `.handoff/DECISIONS.md`
- `.handoff/wp-040-parity-gap-map.md`

## Hypothesis

If we expand the operator across the first high-value business/admin capability
families using runtime-native and official ecosystem options first, then the
product will feel much closer to the actual merchant-operator vision:

- broader than Shopify-only help
- closer to the owner's real daily life
- more valuable on both Hermes and OpenClaw

## User Outcome / UX Constraint

- The owner should still be able to begin anywhere naturally.
- The surface should stay open-ended and agentic, not turn into a workflow UI.
- Capability expansion should improve real daily operator usefulness, not just
  add more visible tools.
- The packet should prove value on business/admin prompts in addition to store
  prompts.
- Both runtimes should remain in view, even if Hermes leads the first live
  proof for the chosen capability slice.
- "Both runtimes in view" means the chosen capability family must be portable
  to OpenClaw without requiring a separate rethink of the product shape.

## Root Constraint / Invariant

- Prefer runtime-native and official ecosystem capability before custom layers.
- Expand read/investigate/prepare breadth first.
- Do not add broad unsafe authority by default.
- Do not let non-blocking quality or local optimization issues hijack the
  packet; defer them to `.handoff/QUALITY.md`.
- Keep the surface broad and product-first; do not collapse it into fixed
  workflows or mode-first UX.

## Assumptions To Test

1. The next real product unlock is broader business/admin capability, not
   routines or more local runtime polish.
2. Hermes and OpenClaw already have enough native or official ecosystem support
   to cover the first useful admin/business capability families.
3. Admin/operator prompts will improve product feel more than another round of
   Shopify-only surface refinement.
4. The first useful admin/business slice can stay mostly read/investigate/prepare
   without needing broad new side-effect authority.

## Smallest Learning Slice

Choose the first small set of business/admin capability families worth proving,
expose the narrowest useful slice across the live operator surface, and dogfood
them against real owner/admin prompts on the current runtimes.

## Thin-Slice Scope

### M0 — Capability-Family Choice And Eval Extension

- Decide which business/admin capability families are worth proving first.
- Start from `research/46` and the `WP-040` parity-gap map.
- Leading candidates at packet draft time are:
  - inbox / customer reply drafting
  - calendar / meeting prep
- These are the leading candidates because `research/46` identifies them as
  recurring merchant pain and `research/47` shows strong runtime-native /
  ecosystem precedent for both.
- Use the explicit admin/business eval subset already present in
  `.handoff/wp-039-eval-prompts.md`, with these prompts treated as the default
  starting bar for this packet:
  - `Draft the customer replies I should send this morning.`
  - `Prepare my supplier call for today.`
  - `Help me get ready for my bookkeeping and payout review.`
- Define what counts as success for this packet:
  - broader daily-life usefulness
  - open-ended prompt handling
  - runtime-native or official ecosystem leverage
  - no broad unsafe authority expansion

Prove:
- the packet is targeting the most meaningful next business/admin slice rather
  than random integration breadth.

### M1 — Runtime-Native And Official Capability Sourcing

- Audit Hermes and OpenClaw against the chosen capability families.
- Hermes audit should explicitly check the current owner-surface substrate that
  can support admin work, including as relevant:
  - memory / session context
  - web
  - browser
  - skills
  - MCP / official ecosystem integrations
- OpenClaw audit should explicitly check the current owner-surface substrate
  that can support admin work, including as relevant:
  - browser
  - web_search / web_fetch
  - hooks
  - cron / heartbeat
  - Task Flow / Lobster
  - ClawHub / official ecosystem integrations
- Classify what is:
  - runtime-native
  - official ecosystem
  - still custom-only
- Prefer the narrowest reusable substrate that helps both runtimes where
  feasible.

Prove:
- we know what can be exposed now without inventing unnecessary infrastructure.

### M2 — First Business/Admin Capability Slice

- Implement the narrowest useful slice for the chosen families.
- Favor broad operator usefulness over integration count.
- For this packet, the first substrate choice is now explicit:
  - OpenClaw-first proof
  - `googleworkspace/cli` (`gws`) as the primary admin substrate
- Use `gws` through a narrow repo-owned read/prepare wrapper lane on OpenClaw,
  not as raw broad CLI authority.
- The first implementation lane is:
  - inbox / customer reply drafting
  - calendar / meeting prep
- bookkeeping / payout-review prep stays in the eval bar as a pressure test,
  not the guaranteed first supported lane
- Hermes remains the comparison/fallback runtime if the OpenClaw-first `gws`
  path is blocked or materially weaker than expected

Prove:
- the operator can materially help with a broader class of owner/admin prompts.

### M3 — Live Dogfood On Business/Admin Prompts

- Dogfood the new surface on real owner/admin prompts.
- Capture where the product now feels broader and where it still feels thin.
- Run the primary live proof on OpenClaw for the chosen `gws`-based slice.
- Keep Hermes in view as a comparison/fallback runtime, not the primary live
  path for this packet.

Prove:
- broader business/admin capability changes the felt value of the operator.

### M4 — Next-Step Decision From Real Surface Evidence

- Record what changed in the operator feel and where the next bottleneck is.
- Decide whether the next packet should be:
  - merchant-specific memory and emergent routines
  - first authority-gated operator actions
  - a targeted follow-up on the newly exposed admin/business slice

Prove:
- the next sequence step is grounded in live product evidence, not theory.

## Out Of Scope

- Full merchant-specific routine engine
- First broad authority-gated action loop
- Dedicated quality/hardening pass
- Large custom control-plane expansion
- Re-optimizing every weak prompt in the current surface
- Full multi-system business coverage in one packet

## Affected Areas

- Files:
  - `runtime/hermes/`
  - `runtime/openclaw/`
  - `extensions/shopify-assistant/`
  - `ops/`
  - `research/` notes if new capability learnings need to be recorded
  - `.handoff/CURRENT.md`
- Systems:
  - Hermes owner surface
  - OpenClaw owner surface
  - Shopify plugin/adaptor surface where it intersects daily admin work
  - any newly exposed official/runtime-native capability lane
- Trust boundaries:
  - broaden read/investigate/prepare coverage
  - side-effect authority remains selectively gated

## References

### Internal

- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/48-mixed-source-synthesis-typed-evidence-and-evolving-shopify-surface.md`
- `.handoff/wp-039-eval-prompts.md`
- `.handoff/wp-040-capability-sourcing.md`
- `.handoff/wp-040-parity-gap-map.md`
- `.handoff/QUALITY.md`
- `.handoff/wp-041-substrate-choice.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`

### External

- Official docs:
  - official Hermes docs for any chosen capability family
  - official OpenClaw docs / plugin / ClawHub / skills docs for any chosen capability family
  - official docs for any adopted ecosystem integration
- Reference implementations / repos / examples:
  - use only if a specific runtime-native or official ecosystem pattern is adopted
- Other supporting sources:
  - none yet

## Acceptance Criteria

- [x] The packet identifies the first business/admin capability families worth proving.
- [x] Runtime-native and official ecosystem sourcing is documented for the chosen slice.
- [x] The new slice materially improves at least one real business/admin prompt class.
- [x] The operator surface remains open-ended rather than workflow-shaped.
- [x] No new broad unsafe authority is introduced by default.
- [x] Both runtimes remain part of the product reasoning, even if one leads the live proof.
- [x] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - only where specific runtime/plugin/adapter behavior is changed
  - regression tests for any existing broker/plugin path that is affected
- Evals or scenarios to add or run:
  - existing open-ended prompt set from `.handoff/wp-039-eval-prompts.md`
  - the default `WP-041` admin/business starting prompts:
    - `Draft the customer replies I should send this morning.`
    - `Prepare my supplier call for today.`
    - `Help me get ready for my bookkeeping and payout review.`
  - selected additional business/admin prompts from `research/46`
  - a small live dogfood set that includes vague and preparation-oriented prompts
- Integration or boundary checks:
  - no unintended unsafe authority expansion
  - any new capability exposure matches the intended trust boundary
- Manual smoke checks:
  - live owner-surface prompts on the chosen business/admin slice
  - cross-runtime spot checks where feasible

## Deployment Impact

- Runtime or infrastructure impact:
  - likely tenant/runtime config changes on one or both runtimes
  - possible plugin or ecosystem exposure updates
- Config or secret impact:
  - only if the chosen business/admin slice requires new integration config
- Observability impact:
  - record which new capability families changed operator feel and where gaps remain

## Rollback Plan

- Revert any newly exposed capability/config/integration changes from this packet.
- Disable any newly exposed lane if it regresses trust boundaries or surface quality.
- Return to the prior Hermes/OpenClaw surface if the broader slice performs poorly.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking quality issues surfaced by the
  broader business/admin slice.
- Do not let local optimization or hardening work hijack the packet unless it
  becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-05T20:05:00Z` Approved `WP-040` close-out and directed the repo to move ahead from parity catch-up into the next mainline packet.`
- `[Codex] 2026-04-05T20:05:00Z` Drafted `WP-041` directly from `.handoff/wp-040-parity-gap-map.md`. The mainline gap is now broader business/admin capability breadth, not more local parity tweaking, not routines yet, and not another quality-focused slice. The design intent is to stay vision-first and open-ended while expanding the operator across more of the owner's real day.`
- `[Codex] 2026-04-05T20:30:00Z` Tightened the draft after review. `M0` now names the leading initial capability-family candidates explicitly: inbox/customer reply drafting and calendar/meeting prep. The packet also now reuses a concrete admin eval subset already present in `.handoff/wp-039-eval-prompts.md` instead of leaving the admin bar implicit. `M1` now enumerates the runtime-native/admin substrate that must be audited on Hermes and OpenClaw, and `M3` clarifies the posture: primary live proof on Hermes unless `M1` says otherwise, with OpenClaw kept in view through portability and spot verification rather than turning this packet into another parity-only catch-up slice.`
- `[Owner] 2026-04-05T20:40:00Z` Approved `WP-041` and authorized moving ahead.`
- `[Codex] 2026-04-05T20:40:00Z` Activated `WP-041` and closed `M0`. The packet already contains the concrete initial capability-family choice needed for this milestone: inbox/customer reply drafting and calendar/meeting prep are now the first proving targets, with bookkeeping-prep kept in the eval subset as a pressure test rather than as a guaranteed first implementation lane. The explicit starting admin/business prompt bar remains prompts 14, 15, and 18 from `.handoff/wp-039-eval-prompts.md`. Next step is `M1`: audit Hermes and OpenClaw runtime-native plus official ecosystem support against those chosen admin/business families before implementation.`
- `[Codex] 2026-04-05T21:20:00Z` Closed `M1` and recorded the sourcing output in `.handoff/wp-041-capability-sourcing.md`. The result is clear: Hermes has the cleanest first-proof path for inbox/customer reply drafting and calendar/meeting prep because the official surface already includes the built-in `google-workspace` skill plus the broader native memory/web/browser/MCP substrate. OpenClaw is still viable and should stay in view, but its official docs point more to browser/web/heartbeat/ClawHub/skills discovery than to a single documented turnkey inbox/calendar integration. Bookkeeping/payout-review prep should stay in the eval bar as a pressure test, not the first implementation lane. Packet implication: `M2` should prove inbox drafting plus meeting prep on Hermes first while keeping the slice portable to OpenClaw without a second product rethink.`
- `[Owner] 2026-04-05T22:05:00Z` Directed `WP-041` to focus OpenClaw first and use `googleworkspace/cli` as the first substrate for the business/admin slice.`
- `[Codex] 2026-04-05T22:05:00Z` Updated the packet to reflect the owner decision and the combined Codex + Claude research. The earlier Hermes-first bias from `M1` remains true as an ease-of-implementation observation, but it is no longer the packet's leading path. The chosen packet direction is now: OpenClaw first, Google Workspace first, `gws` first. I recorded the combined substrate decision in `.handoff/wp-041-substrate-choice.md` and the broader durable research in `research/49-admin-integration-substrate-strategy-for-wp-041.md`. Important caveat kept explicit in both documents: `gws` is Google-authored but not an officially supported Google product, so we should use it as a strong proving substrate without overclaiming its stability or vendor status.`
- `[Codex] 2026-04-05T23:35:00Z` Implemented the repo-side `M2` substrate on the OpenClaw tenant path without opening broad mail/calendar mutation authority. The tenant image now installs `@googleworkspace/cli`, but the live operator surface does not expose raw `gws` directly. Instead, the repo now ships four explicit read/prepare wrapper binaries (`oc-gws-inbox-triage`, `oc-gws-email-read`, `oc-gws-calendar-agenda`, `oc-gws-meeting-prep`) plus matching OpenClaw skills. Hosted tenant provisioning and update now accept an optional `--google-workspace-credentials-file`, stage it into `/srv/tenant/.config/gws/credentials.json`, enable a narrow `exec` allowlist only when Google Workspace is turned on, and seed `exec-approvals.json` with explicit allowlist entries for only those wrapper binaries. This keeps the first OpenClaw admin slice aligned with the packet constraint: inbox drafting and meeting prep can expand through `gws`, but broad Gmail/Calendar mutation is still not opened by default. Remaining step before live `M3` dogfood: stage owner Google Workspace credentials/auth on the OpenClaw owner tenant and run the admin prompt subset on the live owner surface.`
- `[Codex] 2026-04-06T01:50:00Z` Google Workspace auth and API enablement are now live on `proof-owner`, and the wrapper binaries themselves are working end-to-end on the hardened host: `oc-gws-inbox-triage`, `oc-gws-calendar-agenda`, and `oc-gws-meeting-prep` all return real Gmail/Calendar data from the owner tenant. While validating `M3`, I found two concrete OpenClaw-side config bugs in the hosted tenant update path and fixed both: (1) `ops/rerender-existing-tenant-config.py` was not propagating `GWS_ENABLED` / Workspace env into the re-render step, so tenant updates silently rebuilt `proof-owner` with `exec` still denied; (2) the rerender merge path preserved stale `tools.exec` keys from older config, which kept an invalid `askFallback` field alive even after the renderer was corrected. After patching both, the rendered tenant config now exposes `exec` with a narrow gateway allowlist for only the repo-managed `oc-gws-*` wrappers. The remaining packet reality is narrower and should be treated as the current `M3` product gap, not another substrate/bootstrap blocker: even on fresh OpenClaw sessions where the new `oc-gws-*` skills are injected into the system prompt, broad owner prompts like `Draft the customer replies I should send this morning.`, `Prepare my supplier call for today.`, `What unread Gmail should I handle this morning?`, and `What is on my calendar today?` still do not naturally select the new Google Workspace lane. The agent either falls back to Shopify-centric reasoning or incorrectly claims browser/calendar limitations. So `WP-041` has now crossed the infrastructure/auth threshold; the active issue is discoverability and selection of the new admin capability lane on the open-ended owner surface.`
- `[Codex] 2026-04-05T23:03:22Z` Closed the OpenClaw-side discoverability gap by moving the Google Workspace lane into first-class plugin tools instead of relying on `exec` plus skill prose. The active plugin now registers `operator.inboxTriage`, `operator.emailRead`, `operator.calendarAgenda`, and `operator.meetingPrep`, each backed by the existing repo-managed `oc-gws-*` read/prepare wrappers. Deployed `proof-owner` with `ops/provision.ps1 -Action update -Tenant proof-owner`, then live-tested the `WP-041` admin prompt set directly against the OpenClaw owner tenant. The results materially improved in the intended way: `What unread Gmail should I handle this morning?` now grounds on real inbox triage; `What is on my calendar today?` now grounds on the live calendar agenda; `Prepare my supplier call for today.` now uses the meeting/calendar lane and responds honestly when no supplier call exists; `Draft the customer replies I should send this morning.` now uses inbox data instead of pretending the lane is unavailable. The remaining thinness is where expected, not where blocked before: `Help me get ready for my bookkeeping and payout review.` is still mostly Shopify-centric because we have not yet exposed a real finance/bookkeeping capability family. Packet implication: `M2` and `M3` are now effectively proven for the first admin slice on OpenClaw, and `M4` should treat finance/bookkeeping breadth as the next likely business/admin expansion if we continue this packet family rather than moving to routines or authority-gated action.`
- `[Codex] 2026-04-06T00:52:53Z` Closed `M4` and moved `WP-041` to `review-requested`. The live evidence is now sufficient to judge the packet without continuing ad hoc expansion. What changed in operator feel is clear: OpenClaw now has a real first-class admin lane for inbox triage, grounded email reading, calendar agenda review, and meeting prep, and broad owner prompts can reach that lane naturally through the active plugin surface. The packet did not solve every admin/business prompt class, but it proved the right product move: broadening the business/admin surface produces materially more owner value than more Shopify-only refinement. The next bottleneck is also clear from the same evidence: finance/bookkeeping and payout-review prep remain thin because they still lack a real capability family. That should be treated as the next likely admin/business expansion candidate if the mainline continues along this packet family.`
- `[Codex] 2026-04-06T01:05:00Z` Addressed the only non-blocking follow-up from the implementation review before owner close-out. `extensions/shopify-assistant/src/admin-tools.test.ts` now includes explicit wrapper-path resolution coverage for both cases the review called out implicitly: the default `/opt/openclaw_assistant_business/runtime/openclaw/bin` fallback when `OPENCLAW_GWS_BIN_DIR` is unset, and the env override path when it is present. I also recorded the durable review outcome in `.handoff/REVIEWS.md` as `R046`. This leaves `WP-041` in a clean `review-requested` state with no open reviewer concerns; the only remaining gate is owner close-out.`
- `[Owner] 2026-04-06T01:43:29Z` Approved `WP-041` close-out and directed the repo to move forward from the first Gmail/Calendar admin slice into the next broader business/admin capability gap.`
