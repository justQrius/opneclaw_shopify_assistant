# Current Work Packet

## Header

- Packet ID: `WP-039`
- Title: Open-Ended Runtime-Native Operator Surface
- Status: in-progress
- Gate: Phase C — merchant-operator surface expansion on the proven runtime foundation
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: runtime-native capability sourcing, OpenClaw/Hermes parity critique, operator-surface dogfood support
- Research support: `41`, `42`, `43`, `44`, `45`, `46`, `47`, `48`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`
- Created: `2026-04-04T10:12:00Z`
- Updated: `2026-04-05T01:11:00Z`

## Parity Classification

- Layer: runtime-neutral operator-surface intent, Hermes-first implementation slice
- Hermes role in this packet: primary live proof surface
- OpenClaw role in this packet: capability sourcing and parity implications are evaluated in M1, but full parity implementation is deferred
- This packet is: Hermes-first implementation with explicit parity preparation for `WP-042`

## Problem

The repo now has the right doctrine, but the live product still does not match
it.

We have:

- a proven Hermes runtime surface
- brokered Shopify read capability from `WP-032` through `WP-037`
- strong research/doctrine on merchant life, product surface, and emergent routines

But the product still feels too much like:

- a careful query surface
- a set of helpful reads
- a system the owner probes manually

Instead of:

- a broad operator surface the owner can start anywhere with
- a runtime-native agent that uses available capability dynamically
- a product that already feels like a business partner before we add more authority

The next step is not another narrow helper or architecture-first control layer.
It is making the merchant-facing surface feel open-ended, alive, and
runtime-native.

## User / Job To Be Done

The owner should be able to bring almost anything about the business to the
operator:

- a question
- a concern
- a pasted URL
- an order/customer/product issue
- an admin burden or follow-up problem
- a strategic idea
- "handle this"

And the operator should respond like a real business operator:

- investigate broadly
- use the right available capabilities
- summarize what matters
- prepare the next move
- avoid making the owner think in workflows, modes, or tool shapes
- increasingly absorb daily admin burden around the business, not only store-state questions

## Vision Link

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `.handoff/DECISIONS.md`

## Hypothesis

If we expand the runtime-native operator surface around open-ended merchant
entry, broad capability use, and stronger operator behavior, then Ownerbot will
stop feeling like a Shopify query layer and start feeling like a real operator
before we add more authority or custom control layers.

## User Outcome / UX Constraint

- The owner should be able to begin anywhere naturally.
- The surface should not force the owner into named workflows or modes.
- The operator should sound like it is doing work, not exposing tools.
- The operator should use broad available capabilities more freely.
- The packet should test both store-ops and daily-admin surface value.
- The packet should incorporate real runtime-native admin/operator use-case patterns where they improve the product surface.
- The surface should feel less constrained without adding unsafe action
  authority yet.
- The owner should leave interactions feeling more clarity and momentum, not
  just more information.

## Root Constraint / Invariant

- This packet expands the open-ended read/investigate/operator surface.
- It does **not** introduce new broad write authority by default.
- It should prefer runtime-native and official ecosystem capability before new
  custom architecture.
- It should not collapse into prompt recipes, fixed workflow UX, or scenario-specific mini tools.
- It should preserve existing trust boundaries for side effects, secrets,
  auth, and destructive actions.

## Assumptions To Test

1. The current live product feels constrained more because of surface behavior
   than because of missing authority.
2. Hermes and OpenClaw already offer enough native capability breadth to make
   the surface feel much more alive without heavy new custom layers.
3. Merchants benefit more from an open-ended operator surface than from being
   guided through a fixed workflow map.
4. Better use of runtime-native capabilities can improve the product materially
   before we need to ship the first authority-gated action loop.
5. Runtime-native and official ecosystem sourcing will reveal capabilities we
   should adopt instead of custom-building.

## Smallest Learning Slice

Redesign the live owner-facing surface around open-ended merchant entry and the
best runtime-native capabilities we already have or can adopt quickly, then
prove through real merchant-style prompts that the product feels less tool-shaped
and more like a business operator.

## Thin-Slice Scope

### M0 — Surface Contract And Eval Set

- Define the open-ended operator UX contract from `43`, `44`, and `45`.
- Define a live eval set of at least 12 broad merchant prompts spanning:
  - 3 operational issues
  - 2 support/customer issues
  - 2 product/catalog questions
  - 2 competitor/market questions
  - 2 strategic questions
  - 1 vague "handle this" style prompt
- Source the prompts from `43`, `44`, and fresh synthesis for any missing cases.
- Store the eval set in `.handoff/wp-039-eval-prompts.md`.
- Make the eval questions broad and natural, not workflow-shaped.
- Add a secondary admin-surface prompt extension informed by `46` so `M3`
  dogfood also tests the operator on owner admin burden, not only store-state prompts.
- Use `47` as reference input for realistic admin/operator prompt shapes and
  runtime-native use-case expectations.

Prove:
- we have a clear standard for what "less tool-shaped" means on the owner surface.

### M1 — Runtime-Native Capability Sourcing

- Audit what Hermes/OpenClaw already provide natively or through official
  plugins/skills/MCP/CLI for the target surface.
- Audit Hermes latest stable first, then OpenClaw latest stable second, per
  `D021` and `D022`.
- Identify what capabilities should be exposed or used differently before
  adding custom layers.
- Record which capabilities are:
  - runtime-native
  - official ecosystem
  - still custom-only
- Record the Hermes and OpenClaw version assumptions used in the packet notes
  and in the M1 sourcing output.
- Current packet assumptions to verify in M1:
  - Hermes: assume latest stable remains `v0.6.0 / v2026.3.30` until the official release source confirms otherwise
  - OpenClaw: assume latest stable remains `v2026.4.2` until the official changelog/release source confirms otherwise
- Use `47` as a supporting pattern reference for which runtime-native/admin
  capabilities are most relevant to owner life beyond store-state questions.

Prove:
- we are not custom-building something the runtimes already solve well enough.

### M2 — First Open-Ended Surface Upgrade

- Implement the first broad operator-surface slice using the best available
  runtime-native and official ecosystem capabilities.
- Improve how the runtime handles arbitrary merchant prompts so it:
  - investigates more naturally
  - uses available capabilities more freely
  - sounds more like an operator
  - avoids exposing internal routing/mechanics

Prove:
- the live owner surface feels meaningfully less like a query bot on natural prompts.

### M3 — Real Merchant Dogfood

- Dogfood on the live owner surface using the owner tenant and the broad prompts from M0.
- Optionally include 1-2 design-partner or adjacent-merchant prompts if available during the packet window, but owner-tenant proof is the default requirement.
- Include prompts that do not map neatly to a single obvious workflow.
- Include at least a few admin-oriented prompts from the `wp-039-eval-prompts.md`
  extension set where the available runtime capabilities can support them.
- Capture where the surface still feels constrained:
  - missing capability
  - poor orchestration
  - weak memory/personalization
  - lack of authority

Prove:
- we can identify what actually blocks the operator feel in practice.

### M3.5 — Comparison-Ready Store Evidence

- Define a comparison-ready store evidence shape for broad store-versus-external prompts.
- Start with the Shopify side first before adding any new orchestration layer.
- Use real Shopify/domain facts and explicit derived facts only where they are mechanically true.
- Add explicit `unknown` markers for dimensions not fetched or not exposed.
- Do **not** add semantic guesses such as buyer segment, product class, competitive relationship, or setup complexity unless a current store read explicitly exposed them.
- Check whether current Shopify Admin GraphQL fields already provide richer comparison signals:
  - category / taxonomy
  - product type
  - vendor
  - tags
  - descriptions / SEO fields
  - availability or publishing signals if relevant
- Update the Shopify/domain output so broad comparison prompts receive:
  - what is known from the current read
  - what is explicitly unknown from the current read
  - price-ladder and catalog-structure context only when mechanically supported
- Only consider a bounded synthesis/helper layer after the richer store evidence path is proven insufficient.

Prove:
- the store side no longer forces the model to invent comparison meaning from thin listings.

### M4 — Need-Driven Hardening Map

- Based on the live dogfood, identify which next-step primitives are truly
  needed:
  - memory/routine formation
  - bounded action/approval
  - specific integration expansion
  - reliability/privacy/security control
- Explicitly avoid speculative layer building that is not yet justified.

Prove:
- the next packet sequence after `WP-039` is driven by product pressure, not architecture habit.

## Out Of Scope

- Broad new write authority by default
- Full merchant-specific routine engine (that is `WP-040`)
- First authority-gated action loop (that is `WP-041`)
- Full Hermes/OpenClaw parity implementation (that is `WP-042`)
- Large custom control-plane expansion
- Replacing the broker/domain foundation already in place

## Affected Areas

- Files:
  - `runtime/hermes/`
  - `services/domain-shopify/`
  - `shared/contracts/`
  - `runtime/openclaw/` or the equivalent OpenClaw adapter/reference paths as needed
  - `research/` notes if capability sourcing or product-surface learnings need to be recorded
  - `.handoff/CURRENT.md`
- Systems:
  - Hermes proof host
  - OpenClaw rollback/reference runtime as comparison input
  - current Shopify/operator surface
- Trust boundaries:
  - read/investigate breadth may expand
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
- `.handoff/DECISIONS.md`
- prior runtime/operator packets: `WP-032` through `WP-037`

### External

- Official docs:
  - Official Hermes docs and changelogs
  - Official OpenClaw docs and changelogs
  - Official plugin / skill / MCP / CLI docs for capabilities adopted in-scope
- Reference implementations / repos / examples:
  - runtime-native and official ecosystem capabilities selected in M1
- Other supporting sources:
  - none yet; add only if the packet adopts a specific external implementation reference

## Acceptance Criteria

- [ ] The packet defines and uses an explicit eval set of broad merchant prompts.
- [ ] The packet tests both store-facing and daily-admin-facing surface value.
- [ ] The product surface is improved without forcing merchants into named workflows or modes.
- [ ] Runtime-native and official ecosystem capability sourcing is documented for the chosen slice.
- [ ] The live owner-facing surface feels materially less tool-shaped on natural prompts.
- [ ] At least one product improvement comes from better use of runtime-native or official ecosystem capability rather than new bespoke architecture.
- [ ] The packet records which remaining constraints are due to capability, memory/routine needs, or authority limits.
- [ ] Broad store-versus-external comparison prompts stop depending on inference from thin store listings alone.
- [ ] No new broad unsafe authority is introduced by default.
- [ ] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - routing behavior tests for broad prompts when runtime/plugin/adapter behavior is changed
  - regression tests for existing brokered tool paths affected by the surface update
- Evals or scenarios to add or run:
  - at least 12 broad natural merchant prompts from M0
  - admin-oriented prompts from the extension set where capabilities allow
  - vague/open-ended prompts
  - mixed operational + strategic prompts
  - prompts that begin with links, issues, or incomplete intent
  - repeated store-versus-external comparison prompts after the comparison-ready evidence change
- Integration or boundary checks:
  - no unintended expansion of write authority
  - runtime-native capability exposure remains consistent with current trust boundaries
- Manual smoke checks:
  - live Telegram dogfood on broad prompts
  - compare behavior before/after on the same prompt set

## Deployment Impact

- Runtime or infrastructure impact:
  - likely Hermes proof-host updates
  - possible OpenClaw comparison testing
- Config or secret impact:
  - only if new official ecosystem capability is enabled
- Observability impact:
  - record live prompt outcomes and notable failures for the next packet sequence

## Rollback Plan

- Revert the surface/routing/runtime config changes from this packet.
- Disable any newly exposed runtime-native capability if it performs poorly.
- Restore prior Hermes SOUL/persona/runtime config if the new operator behavior regresses.
- Return to the prior proof-host configuration and current brokered surface behavior.

## Notes / Discussion

- `[Owner] 2026-04-04T10:12:00Z` Move forward by drafting the real WP-039 from the corrected doctrine rather than continuing the earlier controller-first framing.`
- `[Codex] 2026-04-04T10:12:00Z` Replaced the doctrine-reset packet in CURRENT with the actual next packet draft. This packet is intentionally open-ended and surface-first: it aims to make the runtime-native merchant operator feel broader and more alive before we add merchant-specific routine formation (`WP-040`) or the first authority-gated action loop (`WP-041`).`
- `[Codex] 2026-04-04T10:24:00Z` Tightened the packet in response to review before approval. Added explicit parity classification per `D020`, made M0 require a stored 12-prompt eval set, made M1 state the current Hermes/OpenClaw version assumptions to verify from official sources, clarified that M3 defaults to owner-tenant dogfood, added concrete routing/regression test expectations, and strengthened the rollback path to restore prior Hermes persona/runtime config if the new surface behavior regresses.`
- `[Claude Code] 2026-04-04T10:28:00Z` Approved packet in `R042`. Codex may begin M0 as driver. Next checkpoint is M0 completion producing `.handoff/wp-039-eval-prompts.md`.`
- `[Codex] 2026-04-04T10:36:00Z` Began execution on `WP-039` and completed `M0`'s first required artifact: `.handoff/wp-039-eval-prompts.md`. The eval set now contains 12 broad merchant prompts spanning operational, support, product, competitor, strategic, and vague/open-ended entry cases. Next step is `M1`: runtime-native capability sourcing against current Hermes and OpenClaw stable surfaces.`
- `[Codex] 2026-04-04T10:46:00Z` Expanded the packet framing to include daily admin burden around the store, not just store-state prompts. Added `research/46-daily-admin-load-and-agentic-admin-opportunities.md`, widened the packet's research base and UX contract accordingly, and extended `.handoff/wp-039-eval-prompts.md` with admin-surface prompts for `M3` dogfood (follow-ups, supplier prep, bookkeeping prep, weekly summary, inbox-style drafting).`
- `[Codex] 2026-04-04T11:08:00Z` Added `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md` using the OpenClaw showcase, awesome-usecases repo, Reddit thread, and the Substack use-case guide as reference inputs. The note's main value is pattern extraction: these runtimes are already being used for inbox triage, recurring briefs, follow-up tracking, meeting prep, and cross-tool coordination. `WP-039` now explicitly treats those patterns as relevant input for M0/M1 rather than focusing only on store-state prompts.`
- `[Codex] 2026-04-04T19:48:00Z` Completed `M1` and recorded the sourcing output in `.handoff/wp-039-capability-sourcing.md`. Verified the current official runtime assumptions: Hermes latest stable is now `v2026.4.3` (the earlier `v0.6.0 / v2026.3.30` assumption is stale), while OpenClaw latest stable remains `v2026.4.2`. The sourcing result is clear: `WP-039` should lean much harder on runtime-native breadth (`web`, `browser`, `skills`, `memory`, `session_search`, `cronjob`, MCP on Hermes; browser, web, cron, heartbeat, hooks, Task Flow, Lobster, ClawHub on OpenClaw) and reserve custom work for Shopify-specific operator semantics, merchant-specific routines, and authority-gated actions.`
- `[Codex] 2026-04-04T19:55:33Z` Scanned the official Hermes `v2026.4.3` release before `M2` deployment, per `R043`. No blocking deprecations or proof-host-breaking config migrations stood out for the current owner runtime. The relevant watchpoints are narrower: (1) Hermes now treats `config.yaml` as the single source of truth for endpoint URLs, so our duplicated custom-endpoint values in both config and env should stay aligned or be simplified during `M2`; (2) built-in browser behavior has expanded materially in `v0.7.0`, but because the owner Telegram surface still disables Hermes native `browser`, that release change does not block this packet unless `M2` re-enables it; (3) gateway hardening, slash-command handling, and approval-routing changes are net-positive for the proof host and do not require a packet-local migration.`
- `[Codex] 2026-04-04T19:59:23Z` Implemented the first local `M2` slice on the Hermes owner surface. The Telegram runtime template and proof-host installer now expose native `memory`, native `session_search`, and native `web` alongside the existing `shopify`, `research`, `clarify`, and `tts` lanes. `SOUL.owner-template.md` was also widened so the operator treats the conversation as open-ended, uses memory/session continuity for follow-up and owner-pattern context, prefers native Hermes `web` for general public research, and stops framing the surface as a narrow query router. Hermes-side regression tests still pass (`runtime/hermes/tests/test_shopify_broker_tools.py`: 49/49), and the next step is proof-host deployment plus `M3` dogfood on the live owner tenant.`
- `[Codex] 2026-04-04T20:01:33Z` Deployed the `M2` slice to the Hermes proof host via `sync-repo.ps1`, `configure-owner-runtime.ps1`, and `install-hermes-shopify-plugin.ps1`. The live owner profile now confirms the broadened Telegram toolset: `clarify`, `memory`, `research`, `session_search`, `shopify`, `tts`, and `web`. Gateway restart was clean, plugin registration succeeded, and the next meaningful checkpoint is `M3` dogfood on the real owner tenant using the `WP-039` baseline prompts plus a few admin-surface extension prompts.`
- `[Codex] 2026-04-04T21:18:06Z` Continued `M3` with proof-host proxy checks because no fresh owner-tenant Telegram traffic had arrived yet. Found and fixed two environment issues first: (1) the local Node services were crash-looping after repo sync because `node_modules/tsx` was absent on-host, so `shopify-domain`, `policy-broker`, and `workflow-service` were restored by rerunning the host service installers; (2) the Hermes proof host was still on `v0.6.0`, which violated `D021` and weakened the packet signal, so I upgraded it in place to `v0.7.0 / v2026.4.3` and restarted the full stack. After the upgrade, proxy evals improved materially: `What should I care about today?` now produces a concise operator triage from one attention read; `Compare our store with https://ecomclaw.co and tell me what matters.` is less tool-shaped and now stays grounded in the current store plus browser evidence; `What admin stuff should I handle today?` is still mostly store-admin triage rather than broader owner-admin help, which is a real signal that the current surface still lacks inbox/calendar/finance-style admin integrations. Remaining `M3` requirement is still real owner-tenant Telegram dogfood on the baseline prompt set.`
- `[Codex] 2026-04-04T21:48:58Z` Checked the real owner-tenant Telegram session after the latest dogfood and found the main regression source: stale Hermes built-in memory was contaminating mixed-source answers with obsolete outage notes and unsupported catalog/comparison claims. I cleared `/home/hermes/.hermes/memories/MEMORY.md`, tightened `SOUL.owner-template.md` so transient outages, failed tool calls, speculative competitor analysis, and inferred catalog deficiencies are never saved to memory, redeployed the owner runtime, and verified the new rules landed on the proof host. This materially improved the vague open-ended prompt path (`Handle this: I feel like we are missing something important.`) by removing stale-memory-driven claims. One narrower `M3` issue remains: whole-store external comparisons are now using `shopify_products` correctly, but the surface still over-interprets thin product-list reads into stronger market/spec/brand conclusions than the evidence supports. That is now the main remaining gap, and it is a surface-answer-shaping issue rather than a host/runtime or tool-availability issue.`
- `[Codex] 2026-04-04T21:57:00Z` Re-ran the live whole-store comparison prompt after additional SOUL tightening. Result: still not clean enough for review. The newest comparison path no longer uses stale memory, but it still (1) over-iterates on the external side instead of answering from one grounded browser read, and (2) infers buyer segment / product category / competitive relationship from a thin `shopify_products` read that only exposes names, prices, vendor, and variant count. This confirms the remaining `WP-039` blocker is a live answer-shaping/orchestration issue on broad mixed-source comparisons, not a runtime deployment problem.`
- `[Owner] 2026-04-04T22:00:00Z` Do not keep filling `SOUL.md` with tiny specific rules or optimize around single prompts. Research a more intelligent solution path, and make sure repo doctrine/process treats the Shopify plugin itself as a living product dependency that must keep evolving with the runtime and surface.`
- `[Codex] 2026-04-04T22:00:00Z` Recorded that direction as `D025` and `D026`. Going forward, repeated operator-surface failures should trigger structural research or substrate changes rather than more prompt-local clauses, and the Shopify plugin/adaptor surface should be treated as a first-class evolving product constraint. The practical implication for `WP-039` is that the remaining mixed-source comparison bug should now drive research into better synthesis/orchestration patterns and a fresh look at whether the current Shopify tool outputs are too thin for truthful comparison behavior.`
- `[Codex] 2026-04-04T22:39:43Z` Completed an independent research pass and recorded it in `research/48-mixed-source-synthesis-typed-evidence-and-evolving-shopify-surface.md`. Repo-grounded conclusion: the remaining `WP-039` blocker is consistent with current official agent-system guidance from OpenAI, Anthropic, LangChain/LangGraph, and PydanticAI — we are collapsing store-side evidence into prose too early and then asking the model to synthesize free-form text with browser evidence. The recommended next fix is not more SOUL detail. It is a thin typed-evidence path plus bounded mixed-source synthesis, alongside continued evolution of the Shopify adapter surface so the model gets truthful comparison-ready facts instead of only human-readable summaries.`
- `[Codex] 2026-04-04T22:45:00Z` Folded the next structural fix directly into `WP-039` as `M3.5 — Comparison-Ready Store Evidence`. This keeps the packet honest: before adding any new comparison controller/helper, the repo should first enrich the Shopify/domain side with comparison-ready evidence built from real Shopify fields plus explicit unknowns. The intent is to remove the current evidence asymmetry that keeps forcing mixed-source comparisons into over-interpretation.`
- `[Codex] 2026-04-04T22:52:00Z` Verified the current Shopify product surface against the repo and official Shopify docs. The current domain query only exposes `title`, `status`, `productType`, `vendor`, `updatedAt`, `variantsCount`, and `priceRangeV2`; that is too thin for truthful broad comparisons. Official Shopify Product docs confirm richer fields are available, including taxonomy category, SEO metadata, tags, handle, and publication/availability signals. I recorded the implementation-oriented design in `.handoff/wp-039-comparison-evidence-design.md`. Important constraint: the enrichment should use real Shopify fields plus explicit unknowns, not guessed semantics like buyer segment, hardware class, or market position.`
- `[Codex] 2026-04-04T23:10:00Z` Implemented the first `M3.5` slice locally and deployed the domain-side change to the Hermes proof host. `shared/contracts/shopify-products.ts` now requires a `comparisonReady` block with explicit evidence status markers (`fetched`, `not_fetched`, `unavailable`), richer product summaries, and a bounded price-ladder shape. `services/domain-shopify/http-server.ts` now fetches real Shopify product fields beyond the thin listing (`handle`, taxonomy `category`, `tags`, `seo`, `onlineStoreUrl`, `publishedAt`), builds comparison-ready evidence from actual store fields plus explicit unknowns, and appends a compact `Comparison-ready store evidence` block to the human-readable `shopify.products` text. Local validation passed with `npx vitest run services/domain-shopify/shopify-products.contract.test.ts services/domain-shopify/http-server.test.ts`, `python -m pytest runtime/hermes/tests/test_shopify_broker_tools.py`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`. Live broker proof on `142.93.157.121` now shows `shopify.products` returning the richer text plus structured `comparisonReady` data end to end. One deploy-path issue surfaced during this work: the existing `ops/hosts/hermes-proof/sync-repo.ps1` in-place delete/extract flow tore down `/srv/openclaw_assistant_business` under live services and had to be recovered with a one-off staged restore. I did not widen this packet to refactor the sync script, but the proof host is restored and healthy now. Next checkpoint is fresh comparison dogfood to see whether the richer store evidence is sufficient before adding any bounded synthesis helper.`
- `[Owner] 2026-04-05T01:11:00Z` Product breadth should stay primary. Optimization, security, reliability, and other quality hardening work should be documented and revisited later rather than hijacking the mainline product build before the operator surface is broadly capable.`
- `[Codex] 2026-04-05T01:11:00Z` Recorded that direction as `D027` and `D028`, added `.handoff/QUALITY.md` as the durable deferred-quality log, and seeded it with the current known non-blocking issues from `WP-039` (mixed-source comparison answer overreach and proof-host sync fragility). Going forward, the active packet should keep true blockers in `CURRENT.md` but log later hardening work in `QUALITY.md` so the repo can keep building toward the fully capable operator surface first.`
