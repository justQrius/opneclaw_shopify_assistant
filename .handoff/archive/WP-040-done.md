# Current Work Packet

## Header

- Packet ID: `WP-040`
- Title: OpenClaw Operator Surface Catch-Up
- Status: done
- Gate: Phase C — dual-runtime operator surface catch-up after Hermes-first proof
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: OpenClaw runtime-native capability sourcing, OpenClaw surface config, parity critique against the Hermes proof surface
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `48`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-05T01:20:00Z`
- Updated: `2026-04-05T20:05:00Z`

## Parity Classification

- Layer: runtime-neutral merchant/operator surface target with OpenClaw-first implementation catch-up
- OpenClaw role in this packet: primary live proof surface
- Hermes role in this packet: prior proof baseline and comparison input
- This packet is: parity-closing runtime-adapter work using the already-proven Hermes surface as the current target bar

## Problem

The repo now has strong Hermes-side signal, but dual-runtime parity is still too
theoretical.

`WP-039` proved useful things on Hermes:

- broader open-ended operator feel matters
- runtime-native capability matters
- the Shopify surface must evolve with the product
- non-blocking quality issues should be logged, not allowed to hijack the roadmap

But if we keep extending only Hermes, then `D020` drifts into aspiration instead
of product reality.

The next move is therefore not to replay old packets mechanically or keep
optimizing Hermes. It is to catch OpenClaw up to the current merchant/operator
surface baseline using the same eval bar, the same merchant-life doctrine, and
the same open-ended product contract.

## User / Job To Be Done

The owner should be able to use OpenClaw as a real merchant operator surface,
not as a fallback runtime or legacy comparison point.

The owner should be able to bring broad business and admin prompts to the
OpenClaw runtime and have it:

- investigate naturally
- use runtime-native capability well
- feel open-ended rather than workflow-shaped
- stay aligned with the current merchant/operator product direction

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

## Hypothesis

If we use the same broad merchant/operator eval bar on OpenClaw and deliberately
catch the OpenClaw surface up to the current Hermes proof baseline, then the
repo will gain real dual-runtime product signal instead of continuing to build
runtime parity in theory only.

## User Outcome / UX Constraint

- The owner should be able to begin anywhere naturally on the OpenClaw surface.
- The surface should remain open-ended and agentic, not workflow-shaped.
- OpenClaw should feel like a current merchant operator surface, not a rollback
  environment.
- The packet should reuse the `WP-039` eval set and merchant-life standard
  rather than inventing a different bar for OpenClaw.
- The packet should identify where OpenClaw is genuinely behind Hermes and where
  the gap is only config / tool exposure / adapter shaping.

## Root Constraint / Invariant

- Prefer OpenClaw-native and official ecosystem capability before custom layers.
- Do not add broad new unsafe authority by default.
- Do not widen this packet into generalized quality optimization or hardening.
- Keep non-blocking quality issues in `.handoff/QUALITY.md`.
- Treat the Shopify plugin/adaptor surface as a living dependency if it limits
  the OpenClaw operator surface too.

## Assumptions To Test

1. OpenClaw can support roughly the same current merchant/operator surface with
   more adapter/config work than net-new architecture.
2. The current `WP-039` eval set is a valid parity bar for OpenClaw.
3. Some of the apparent runtime gap is due to OpenClaw surface exposure and
   integration configuration, not a fundamental runtime limitation.
4. Catching OpenClaw up now will produce better product direction than doing
   several more Hermes-only packets first.

## Smallest Learning Slice

Stand up the current merchant/operator surface on OpenClaw using the `WP-039`
eval set, dogfood it on broad merchant/admin prompts, and record the real parity
gaps honestly.

## Thin-Slice Scope

### M0 — OpenClaw Parity Target And Eval Reuse

- Adopt the `WP-039` eval set in `.handoff/wp-039-eval-prompts.md` as the
  default parity bar.
- Define what "caught up enough" means for this packet:
  - open-ended operator feel
  - broad store/admin prompt handling
  - runtime-native capability usage
  - honest parity-gap reporting
- Verify the current OpenClaw stable version assumption from official sources.

Prove:
- OpenClaw is being judged against the same merchant/operator standard as Hermes.

### M1 — OpenClaw Runtime-Native Capability Audit

- Audit the current OpenClaw runtime, official plugins, skills, ClawHub, MCP,
  browser/web, hooks, cron, heartbeat, Task Flow, and Lobster options relevant
  to the current operator surface.
- Classify what is:
  - runtime-native
  - official ecosystem
  - still custom-only
- Compare the OpenClaw capability picture directly against the current Hermes
  proof surface requirements from `WP-039`.

Prove:
- we know what OpenClaw already gives us and what still truly needs custom work.

### M2 — OpenClaw Surface Catch-Up Slice

- Implement the narrowest OpenClaw-side changes needed to support the same broad
  operator surface baseline already proven on Hermes:
  - open-ended store/admin prompts
  - current Shopify/operator capability exposure
  - current surface tone/behavior where runtime shaping is required
- Prefer config, native runtime features, and official ecosystem support before
  new custom orchestration.

Prove:
- OpenClaw can handle the same broad merchant/operator prompt class without
  feeling like a much narrower surface.

### M3 — Real OpenClaw Dogfood

- Dogfood the OpenClaw surface on the `WP-039` baseline prompts plus selected
  admin-extension prompts.
- Capture where OpenClaw is:
  - already at parity
  - close but poorly exposed
  - genuinely behind Hermes
  - differently strong in useful ways

Prove:
- the repo has real parity signal from live OpenClaw use, not just a capability matrix.

### M4 — Parity Gap Map And Next-Step Decision

- Record the real parity gaps and what category they belong to:
  - adapter/config gap
  - plugin/adaptor surface gap
  - missing official ecosystem capability
  - runtime-native product difference
- Decide what the next packet should be after this:
  - broader capability expansion
  - merchant-specific routines
  - first authority-gated actions
  - or a narrower OpenClaw parity follow-up if the gap is still too large

Prove:
- the next program step is based on real dual-runtime product evidence.

## Out Of Scope

- Full Hermes/OpenClaw feature parity on every dimension
- Broad new write authority by default
- First authority-gated action loop
- Full merchant-specific routine engine
- Large custom control-plane expansion
- Broad quality/hardening passes that belong in `.handoff/QUALITY.md`

## Affected Areas

- Files:
  - `runtime/openclaw/`
  - `extensions/shopify-assistant/`
  - `research/` notes if parity learnings need to be recorded
  - `.handoff/CURRENT.md`
  - `.handoff/BACKLOG.md`
- Systems:
  - OpenClaw runtime surface
  - Shopify plugin/adaptor surface
  - Hermes proof runtime as comparison baseline
- Trust boundaries:
  - read/investigate breadth may expand on OpenClaw
  - action authority remains selectively gated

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
- `.handoff/wp-039-capability-sourcing.md`
- `.handoff/wp-040-parity-gap-map.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - Official OpenClaw docs and changelogs
  - Official OpenClaw plugin / skill / ClawHub / MCP / CLI docs used in-scope
- Reference implementations / repos / examples:
  - Hermes proof references only where needed to compare the target bar
- Other supporting sources:
  - none yet; add only if the packet adopts a specific external implementation reference

## Acceptance Criteria

- [x] `WP-040` reuses the `WP-039` eval set as the OpenClaw parity bar.
- [x] OpenClaw runtime-native and official ecosystem capability sourcing is documented.
- [x] The OpenClaw surface can handle broad merchant/operator prompts without forcing named workflows or modes.
- [x] The packet identifies which parity gaps are config/adapter/plugin issues versus real runtime differences.
- [x] The packet produces real OpenClaw dogfood evidence on the merchant/operator prompt set.
- [x] No new broad unsafe authority is introduced by default.
- [x] Non-blocking quality gaps are logged in `.handoff/QUALITY.md` rather than silently widening the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - OpenClaw adapter/plugin tests only where runtime behavior or tool exposure is changed
  - regression tests for existing Shopify plugin paths affected by the OpenClaw slice
- Evals or scenarios to add or run:
  - the `WP-039` baseline prompt set
  - selected admin-extension prompts
  - prompts that begin with links, issues, or incomplete intent
- Integration or boundary checks:
  - no unintended write-authority expansion
  - OpenClaw tool exposure remains consistent with current trust boundaries
- Manual smoke checks:
  - live OpenClaw dogfood on broad merchant/operator prompts
  - side-by-side comparison on a small subset of Hermes-versus-OpenClaw prompts

## Deployment Impact

- Runtime or infrastructure impact:
  - likely OpenClaw runtime/config updates
  - possible plugin/config re-exposure on the OpenClaw side
- Config or secret impact:
  - only if current OpenClaw capability exposure requires config changes
- Observability impact:
  - record parity outcomes and real runtime differences for the next packet sequence

## Rollback Plan

- Revert OpenClaw-side runtime/config/plugin changes from this packet.
- Disable any newly exposed OpenClaw-native capability if it performs poorly.
- Return to the prior OpenClaw surface if the catch-up slice regresses stability or trust boundaries.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking OpenClaw quality gaps found during this packet.
- Do not widen `WP-040` into a general hardening pass unless the issue becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-05T01:20:00Z` Switch the next live runtime focus to OpenClaw. We have worked on Hermes for many packets already, and if we are doing one after another then OpenClaw should catch up next rather than leaving parity behind.`
- `[Codex] 2026-04-05T01:20:00Z` Drafted `WP-040` as an OpenClaw catch-up packet rather than trying to replay every earlier packet mechanically. The target is the current merchant/operator surface baseline already proven on Hermes, using the same eval set and doctrine rather than inventing a separate OpenClaw standard. The intended flow is: close `WP-039` as the Hermes-first proof slice, then use `WP-040` to get real dual-runtime product signal on OpenClaw.`
- `[Owner] 2026-04-05T02:30:13Z` Approved `WP-040` as the next active packet.`
- `[Codex] 2026-04-05T02:31:00Z` Began execution on `WP-040` and closed `M0`. The parity target is now explicit: reuse `.handoff/wp-039-eval-prompts.md` unchanged as the default OpenClaw bar, including the merchant/admin prompt mix rather than inventing a separate OpenClaw-specific standard. I also verified the current OpenClaw stable baseline from official sources: `v2026.4.2` remains the latest release, published on 2026-04-02. As part of the repo alignment, `runtime/openclaw/README.md` was updated so OpenClaw is no longer documented as rollback-only; it now reflects the active parity/catch-up role required by `D020`. Next step is `M1`: audit the current OpenClaw runtime-native and official ecosystem capability picture against the `WP-039` surface bar.`
- `[Codex] 2026-04-05T02:36:11Z` Closed `M1` and recorded the sourcing output in `.handoff/wp-040-capability-sourcing.md`. The main conclusion is that OpenClaw already has enough native/operator substrate for the current merchant/operator bar: browser, web tools, cron, heartbeat, hooks, Task Flow, Lobster, and ClawHub all map well to the `WP-039` eval shape. The repo-side gap is mostly not missing architecture. It is stale runtime exposure, OpenClaw-side config/shaping, and lingering rollback-era assumptions. That means `M2` should focus on the narrowest OpenClaw catch-up slice using native/runtime and official ecosystem features first, not on inventing new infrastructure.`
- `[Codex] 2026-04-05T03:02:00Z` Closed the first `M2` catch-up slice on the repo side. `ops/render-tenant-config.py` now generates an OpenClaw tenant baseline that matches the current operator doctrine much better: plugin tools remain allowed, native public research/browser/memory lanes are now exposed (`web_search`, `web_fetch`, `browser`, `memory_search`, `memory_get`), and runtime/filesystem/exec/edit authority remains denied by default. I also updated the hosted OpenClaw runbooks in `docs/operations/tenant-template.md` and `docs/operations/deploy.md` so the documented tenant baseline no longer lags behind the generated one. This keeps `WP-040` honest: the first OpenClaw catch-up move is runtime/config exposure and surface shaping, not new architecture. Next step is to validate the rendered config shape and then move into live OpenClaw-side dogfood for `M3`.` 
- `[Codex] 2026-04-05T03:28:00Z` Live proof-owner deployment exposed two concrete OpenClaw baseline gaps. First, the tenant image was still pinned to `openclaw@2026.3.2`, which violated the packet's own latest-stable assumption and `D021`; I corrected `ops/containers/openclaw-tenant/Dockerfile` to target `2026.4.2` for the next rebuild. Second, the new `memory_search` / `memory_get` allowlist entries were not actually exposed by the current tenant baseline and produced runtime warnings (`tools.allow allowlist contains unknown entries`). I removed those entries from the generated config and the hosted runbook baseline so the OpenClaw surface stays truthful about what is actually enabled today. Practical packet implication: `WP-040 M2` still stands as a repo-side OpenClaw catch-up slice, but current live parity should be judged on plugin + web + browser breadth first, with memory remaining a real OpenClaw-side follow-up rather than a pretend enabled capability.` 
- `[Codex] 2026-04-05T03:40:00Z` Rebuilt and redeployed the hardened-host `proof-owner` tenant onto `OpenClaw 2026.4.2`, then re-ran the tenant smoke path successfully. The live tenant now has the intended baseline config: `group:plugins`, `web_search`, `web_fetch`, and `browser` are exposed; runtime/fs/exec/edit authority stays denied; browser is enabled; and the tenant image/runtime version now matches the current stable release used in `M1`. Early `M3` findings are real and should stay in this packet, not be hand-waved away: (1) the latest-stable OpenClaw channel/account model does not auto-materialize Telegram from the old tenant config shape anymore, so `proof-owner` currently reports no active channels even though the tenant env still has a Telegram bot token; (2) direct live agent invocation through `openclaw agent --to ... --message ... --json` now reaches the runtime, but the configured `ollama/gpt-oss:20b` provider path is returning `HTTP 401: unauthorized`, which blocks meaningful OpenClaw-side prompt dogfood until the model/provider config is corrected or switched. This means `WP-040` has moved past theory into concrete runtime-catch-up work: the remaining parity blockers are now OpenClaw 2026.4.2 channel registration and model-provider auth on the hardened host, not missing product doctrine or missing architecture.` 
- `[Codex] 2026-04-05T13:35:00Z` Cleared the OpenClaw model/provider blocker with a repeatable repo-side fix. First, I switched the tenant defaults and the live `proof-owner` tenant from the stale `gpt-oss:20b` path to `glm-5:cloud`, verified the Ollama Cloud key directly against both `https://ollama.com/api/chat` and `https://ollama.com/v1/chat/completions`, and then traced the remaining 401s to the native OpenClaw Ollama provider path rather than the model itself. The packet now uses the narrowest pragmatic unblock: hosted OpenClaw tenants render `glm-5:cloud` through Ollama Cloud's OpenAI-compatible `/v1` surface (`openai/glm-5:cloud` with `OPENAI_API_KEY`, while legacy Ollama env aliases stay in sync), and tenant create/update now also seed `agents/main/agent/auth-profiles.json` from env-backed keys so provider auth is repeatable on the hardened host. Live proof is now real: `docker exec proof-owner openclaw agent --to 8370336410 --message 'Reply with exactly OK.' --json` returned `OK` with provider `openai` / model `glm-5:cloud` after redeploy. This closes the model-auth blocker for `WP-040`. The remaining live gap is narrower and should stay in this packet: `openclaw status --json` still reports no active channel summary for the tenant, so the next real step is channel/Telegram registration catch-up plus owner-surface dogfood on the approved eval prompts.`
- `[Codex] 2026-04-05T14:15:00Z` Closed the main OpenClaw Telegram/channel registration seam. The repo-side fix was narrower than another runtime redesign: tenant config rendering now writes a Telegram token file path for channel-backed tenants, tenant create/update sync that file into `/srv/tenant/.openclaw/telegram-bot-token.txt`, and the renderer now adds the bundled `telegram` plugin to `plugins.allow` whenever Telegram delivery is configured. Live proof on the hardened host is now concrete: `openclaw plugins inspect telegram --json` reports the plugin loaded and activated with channel id `telegram`; `openclaw status --json` shows `Telegram: configured` plus a reachable gateway; and `openclaw message send --channel telegram --target 8370336410 ... --json` succeeded after redeploy. A second real runtime lesson also surfaced and was resolved operationally: OpenClaw long-polling on `@Clawownerbot` cannot coexist with the Hermes proof host on the same token. I stopped the Hermes proof-host services so OpenClaw becomes the sole active poller for this packet, after which the `409 getUpdates conflict` loop stopped on the next retry cycle. This means `WP-040` can now move into real owner-surface dogfood on the approved eval prompts instead of staying trapped in channel/bootstrap work.`
- `[Codex] 2026-04-05T18:55:00Z` First live `M3` dogfood signal is now real. OpenClaw is no longer blocked on channel/model seams; the owner prompts reached the live hardened-host tenant over Telegram and produced grounded replies. The current parity picture is mixed but useful: (1) `What should I care about today?` is on the right path, using `memory_search`, `shopify.status`, `shopify.evaluatealerts`, and `shopify.dailybrief` in a coherent operator-style sequence before replying. (2) `Anything weird going on in the store right now?` is materially weaker and more tool-shaped: it fell back into repeated `shopify.query` calls plus `shopify.syncnow` and `shopify.testconnection`, which suggests OpenClaw is still relying too heavily on the monolithic Shopify plugin surface instead of a cleaner operator-layer routing pattern. (3) `What admin stuff should I handle today?` mostly collapsed to "nothing stored in memory yet" with little real admin leverage, which is honest but confirms that admin/operator parity is still behind Hermes and behind the broader product doctrine because the current OpenClaw surface lacks broader inbox/calendar/docs/finance capability and durable merchant memory. (4) `Handle this: I feel like we're missing something important.` was grounded and useful in tone, but still slow and somewhat repetitive; it used `memory_search` then multiple `shopify.query` calls and took roughly 110 seconds end-to-end. Current packet implication: OpenClaw is now a real owner surface, not rollback-only, and the remaining gaps are no longer bootstrap gaps. They are product-surface gaps across routing feel, latency, repeated-plugin dependence, and missing admin/operator capability breadth. That is enough signal to move toward `M4` parity-gap recording rather than pretending OpenClaw is still blocked on basic runtime viability.`
- `[Codex] 2026-04-05T19:10:00Z` Closed `M4` with `.handoff/wp-040-parity-gap-map.md`. The decision is now explicit: `WP-040` produced enough real parity evidence to stop on the catch-up slice and move the mainline forward. The key result is that OpenClaw is now a viable owner runtime, but the largest remaining gap is broader business/admin capability breadth, not more bootstrap work and not yet merchant-specific routines. Based on that evidence, the next packet should expand the operator surface across inbox/calendar/docs/finance/follow-up capability families before routines or additional local optimization. Packet status is therefore moved to `review-requested` with the parity-gap map as the primary output for reviewer/owner close-out.` 
- `[Codex] 2026-04-05T19:25:00Z` Addressed the final review concerns before owner close-out. Harness verification was rerun on the current `WP-040` state with `python scripts/audit_repo.py .` and `python scripts/check_packet_scope.py .`, both passing cleanly. The acceptance checklist is now marked complete based on the packet outputs already in place: `.handoff/wp-040-capability-sourcing.md`, `.handoff/wp-040-parity-gap-map.md`, the live OpenClaw dogfood evidence above, and the non-blocking deferrals recorded in `.handoff/QUALITY.md`. The remaining procedural requirement is the durable review entry in `.handoff/REVIEWS.md`, after which `WP-040` is ready for owner close-out.` 
- `[Owner] 2026-04-05T20:05:00Z` Close-out approved. OpenClaw is now accepted as a real owner runtime, and the next packet should move on to broader business/admin capability rather than more local parity tweaking.`
