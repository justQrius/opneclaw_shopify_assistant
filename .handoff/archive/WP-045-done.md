# Current Work Packet

## Header

- Packet ID: `WP-045`
- Title: Entrepreneur Capability Substrate Coverage And Tooling Map
- Status: done
- Gate: Phase C — broaden installed substrate coverage across the entrepreneur/operator surface before narrower implementation packets resume
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: entrepreneur-life capability mapping, best agent-native substrate audit, tool/plugin/skill/MCP/CLI/gateway selection critique
- Research support: `41`, `43`, `44`, `46`, `47`, `49`, `50`
- Decision support: `D020`, `D021`, `D022`, `D023`, `D024`, `D025`, `D026`, `D027`, `D028`
- Created: `2026-04-06T19:35:00Z`
- Updated: `2026-04-07T06:25:00Z`

## Problem

`WP-041` through `WP-044` broadened the OpenClaw owner surface in the right
direction:

- admin lane via Gmail and Calendar
- finance/bookkeeping prep
- review-packet prep via Docs and Sheets
- merchant-specific bookkeeping preference memory

But that work also surfaced a planning gap:

- the entrepreneur-life research describes a much broader owner/operator
  surface than the repo currently has installed substrate for
- the repo has a strong Shopify plugin surface and one real Google Workspace
  lane, but many other merchant capability families are still only implied by
  research rather than supported by installed agent-usable substrate
- we risk continuing to choose narrow prompt/task packets before the required
  substrate is actually present

So the next move should not be another narrow operator task slice yet. It
should be an explicit entrepreneur-capability-to-substrate map, followed by
deliberate selection and installation of the best-fit tooling needed for the
broader entrepreneur operator surface.

## User / Job To Be Done

The owner should have an operator whose capabilities actually match the real
shape of entrepreneurial life, not one that only handles the areas where we
happened to install substrate early.

That means the repo needs to know, for each major entrepreneur job family:

- what the operator should eventually do
- what substrate is required to make that possible
- whether that substrate is already installed
- what should be installed next on the right runtime or adjacent agent-usable
  substrate

The owner should not have to discover missing substrate indirectly through one
failed task packet at a time.

## Vision Link

- `research/05-full-product-vision.md`
- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `.handoff/DECISIONS.md`

## Hypothesis

If we explicitly map entrepreneur capability families to installed and missing
substrates, then the next round of product work will move faster and more
coherently because the operator’s capability surface will be expanded
deliberately instead of discovered piecemeal through narrow task packets.

## User Outcome / UX Constraint

- Planning should stay grounded in entrepreneur life and operator feel, but the
  execution unit for this packet is substrate/capability coverage rather than
  task-specific behavior.
- The next installed substrate set should make the operator broader in a way
  that future packets can reuse.
- The product should stay open-ended and owner-facing rather than becoming a
  tool catalog or workflow matrix.
- Both runtimes should remain in view, even if one runtime or adjacent
  agent-usable substrate leads a given family.

## Root Constraint / Invariant

- Prefer the best agent-native substrate before custom layers.
- Do not install random tooling without tying it back to a clear entrepreneur
  capability family.
- Do not let non-blocking quality or optimization work hijack the packet;
  defer it to `.handoff/QUALITY.md`.
- Keep the product broad and owner-facing, not dashboard-first or tool-first.
- Do not broaden unsafe authority by default while broadening substrate.

## Assumptions To Test

1. The right next program move is capability-coverage planning and substrate
   installation, not another narrow prompt/task slice.
2. The current repo has materially underinstalled substrate relative to the
   merchant-life research.
3. The operator can support a much broader owner surface with additional
   skills, plugins, MCP servers, official CLIs, and other strong agent-usable
   substrate before custom code becomes necessary.
4. A deliberate install plan will reduce repeated mid-packet substrate
   discovery and reshuffling.
5. Verification prompts are useful only as evidence that substrate is live; the
   packet itself should optimize for capability coverage, not prompt-by-prompt
   task shaping.

## Smallest Learning Slice

Map the full entrepreneur/operator surface, choose the strongest substrate for
each major capability family, and install the highest-leverage missing tooling
set before returning to narrower implementation packets.

## Thin-Slice Scope

This packet still uses the required work-packet section name for harness
compatibility, but the content is intentionally broader than a tiny local fix.
The goal is full entrepreneur-surface coverage planning plus the first tooling
install wave, not an artificially minimized point optimization.

### M0 — Entrepreneur Capability Map And Coverage Standard

- Consolidate the entrepreneur-life and product-surface research into one
  concrete planning table for capability families such as:
  - store operations
  - inbox / customer communication
  - calendar / meeting prep
  - docs / sheets / review prep
  - bookkeeping / reconciliation prep
  - follow-ups / reminders / open loops
  - supplier coordination
  - weekly review / business prioritization
  - founder strategy / research
  - personal operating support around the business
  - memory / routines
  - later bounded actions
- Define the coverage standard for each family:
  - already installed and real
  - partially installed
  - missing / underinstalled

### M1 — Best Agent-Native Substrate Audit

- Audit each missing capability family against the real substrate options:
  - existing installed repo-owned plugin tools
  - current OpenClaw runtime-native capabilities
  - current Hermes runtime-native capabilities
  - repo-managed skills and wrappers
  - candidate official ecosystem substrate
  - candidate MCP servers
  - candidate official CLIs
  - candidate proven OSS agent-native gateways where justified
- For each capability family, classify the best next substrate source:
  - runtime built-in
  - plugin
  - skill
  - MCP
  - CLI
  - agent-native gateway / OSS
  - custom repo code last
- For each capability family, also record:
  - entrepreneur pain / leverage
  - install complexity
  - how many other capability families it helps unlock
  - whether OpenClaw, Hermes, or an external agent-usable substrate is the
    strongest host
- Milestone status: complete
- Output:
  - `.handoff/wp-045-capability-sourcing.md`
- Decision summary:
  - `P1` first-wave target: follow-ups / tasks / reminders / open loops
  - `P2` first-wave target: founder strategy / market research / decision support
  - `P3` first-wave target: supplier coordination
  - OpenClaw is the current host winner for the first install wave, but the
    audit does not force runtime-native choices when a stronger official or
    proven agent-usable substrate exists
  - heavier accounting / CRM / personal-life system installs remain later until
    the owner's actual stack justifies them

### M2 — First Missing-Substrate Install Slice

- Choose the first substantial install wave of missing substrates.
- Prioritize capability breadth and unlock value over local polish.
- Separate candidates into:
  - quick wins: installable and verifiable quickly with strong breadth unlock
  - investment installs: worthwhile, but heavier integrations that should not
    hijack the first install wave
- Default first-wave priority for owner review:
  - `P1` broader reminders / tasks / follow-up substrate
  - `P2` founder strategy / research substrate
  - `P3` supplier coordination substrate
  - `P4` business review / reporting substrate
  - `P5` broader finance / accounting substrate
  - `P6` personal operating support around the business
- Default complexity split:
  - quick wins:
    - follow-up/task substrate
    - founder strategy / research substrate
    - supplier memory / coordination substrate
  - investment installs:
    - broader accounting integrations
    - fuller business review/reporting stack
    - broader life-coordination systems
- The purpose of `M2` is not to finish all entrepreneur capability. It is to
  install the highest-leverage missing substrate families first so later
  operator work has a broader real base.
- Keep the install wave safe:
  - read/investigate/prepare first where possible
  - no broad unsafe authority by default
- Concrete substrate composition for the first install wave:
  - `P1` follow-ups / tasks / reminders / open loops:
    - OpenClaw workspace-native memory
    - heartbeat / standing-orders / hooks where useful
    - a repo-owned follow-up surface that can:
      - capture open loops
      - list unresolved follow-ups
      - track due-soon / stale items
      - compose with merchant preference memory from `WP-044`
    - this should be a first-class plugin/tool lane, not only prompt prose
  - `P2` founder strategy / market research / decision support:
    - OpenClaw `web_search`, `web_fetch`, and `browser`
    - a first-class research/operator surface on top of those tools so this
      family is deliberately reachable rather than only implicitly available
    - likely implemented as explicit plugin tools or a deliberate repo-owned
      research lane, not just SOUL wording alone
  - `P3` supplier coordination:
    - current Gmail / Calendar / Docs / Sheets substrate
    - supplier-specific memory and follow-up context
    - a narrow supplier coordination surface that can:
      - summarize supplier state
      - surface pending supplier follow-ups
      - prepare supplier-review packets
    - do not start with an external procurement system unless the owner's real
      stack requires it
- The install bar for each family is:
  - substrate is actually reachable on the owner surface
  - at least one verification probe proves the lane is live
  - no broad unsafe authority is added by default
  - the lane broadens future capability work beyond one prompt class
- Milestone status: complete
- Output:
  - first-class plugin tools for `P1`:
    - `operator.followupList`
    - `operator.followupUpsert`
    - `operator.followupResolve`
  - first-class plugin tools for `P3`:
    - `operator.supplierUpsert`
    - `operator.supplierContext`
  - seeded workspace substrate:
    - `OPEN_LOOPS.md`
    - `SUPPLIERS.md`
  - deliberate `P2` research lane exposure:
    - `runtime/openclaw/skills/oc-founder-research/SKILL.md`
    - workspace guidance updates in `SOUL.md`, `BOOTSTRAP.md`, and `TOOLS.md`
- Live implementation notes:
  - `proof-owner` was redeployed with `ops/provision.ps1 -Action update -Tenant proof-owner`
  - direct live tool invocation now succeeds for the new follow-up and supplier
    lanes on the active owner runtime
  - `P2` remains intentionally installed as a deliberate runtime-native web
    research lane on top of `web_search`, `web_fetch`, and `browser`, rather
    than as a second redundant custom web stack

### M3 — Live Surface Verification

- Verify that each newly installed substrate family is actually reachable on the
  owner surface.
- Use prompts only as verification probes, not as the planning unit.
- For each installed family, record:
  - what substrate was installed
  - what runtime or external host won
  - one or two concrete verification probes that prove the substrate is live
  - what broader entrepreneur capability this should now make possible
- Milestone status: complete
- Output:
  - `.handoff/wp-045-gap-map.md`
- Verification summary:
  - `P1` follow-ups / open loops is clearly live from natural owner prompts
  - `P3` supplier coordination is clearly live from natural owner prompts
  - `P2` founder strategy / research produced useful entrepreneur-facing output,
    but still appears less explicit/discoverable than `P1` and `P3`

### M4 — Program Resequencing From Coverage Evidence

- Record which major entrepreneur capability families are now:
  - installed and ready for product slices
  - still underinstalled
  - still not worth pursuing yet
- Use that map to decide the next capability-expansion packet after tooling
  installation, rather than falling back into prompt-local sequencing.
- Milestone status: complete
- Decision summary:
  - `WP-045` succeeded at broadening the installed capability base materially
    before returning to narrower packets
  - the strongest live successes are:
    - durable follow-ups / open loops
    - supplier coordination
  - founder strategy / research is useful but still partially installed as an
    explicit lane, so it should either:
    - get one bounded discoverability/exposure follow-on before close-out
    - or be logged as a known quality gap and carried into the next packet

## Out Of Scope

- Broad action authority
- General workflow editor UX
- Installing tools without a clear entrepreneur capability justification
- Dedicated quality/hardening pass

## Affected Areas

- Files:
  - `research/`
  - `runtime/openclaw/`
  - `runtime/hermes/`
  - `ops/`
  - `.handoff/CURRENT.md`
- Systems:
  - OpenClaw owner surface
  - Hermes comparison/fallback surface
  - entrepreneur capability substrate inventory and install path
- Trust boundaries:
  - broaden read/investigate/prepare substrate first
  - no broad unsafe authority expansion by default

## References

### Internal

- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/archive/WP-042-done.md`
- `.handoff/archive/WP-043-done.md`
- `.handoff/archive/WP-044-done.md`
- `.handoff/QUALITY.md`

### External

- Official docs:
  - `https://docs.openclaw.ai/concepts/memory`
  - `https://docs.openclaw.ai/tools`
  - `https://docs.openclaw.ai/tools/web`
  - `https://docs.openclaw.ai/automation/standing-orders`
  - `https://hermes-agent.nousresearch.com/docs/user-guide/configuration/`
  - `https://hermes-agent.nousresearch.com/docs/user-guide/sessions/`
  - `https://hermes-agent.nousresearch.com/docs/skills`
  - `https://github.com/googleworkspace/cli`
  - `https://developers.notion.com/docs/mcp`
  - `https://developers.asana.com/docs/using-asanas-mcp-server`
  - `https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server`
  - `https://developer.todoist.com/api/v1/`
- Reference implementations / repos / examples:
  - `.handoff/wp-045-capability-sourcing.md`
- Other supporting sources:
  - none yet

## Acceptance Criteria

- [x] The major entrepreneur capability families are mapped explicitly from the research.
- [x] Each capability family is classified as installed, partially installed, or missing.
- [x] The best agent-native substrate options are documented for the missing families.
- [x] OpenClaw and Hermes posture is documented where relevant, without forcing either runtime when a better agent-usable solution exists.
- [x] The next tool/plugin/skill/MCP/CLI/gateway installation targets are explicitly chosen as a coherent install wave, not a narrow point fix.
- [x] Multiple high-leverage missing substrate families are installed and verified on the owner surface, or the packet explicitly documents why one family must lead first.
- [x] The packet explicitly distinguishes quick-win installs from investment installs.
- [x] Runtime choice is documented per capability family rather than defaulting blindly to one runtime.
- [x] The operator surface remains open-ended rather than tool-catalog-shaped.
- [x] No broad unsafe authority is introduced by default.
- [x] Non-blocking quality issues are logged in `.handoff/QUALITY.md` rather than hijacking the packet.
- [x] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - only where specific runtime/plugin/adapter behavior is changed
  - regression tests for any existing capability family affected by new installs
- Evals or scenarios to add or run:
  - owner-surface prompts that exercise newly installed substrate families
  - verification probes such as:
    - `What should I care about this morning?`
    - `What follow-ups am I forgetting?`
    - `Prepare my supplier review.`
    - `Help me get ready for this week's business review.`
    - `What do I need to handle today across the business and my own commitments?`
    - `Help me think through this founder decision.`
- Integration or boundary checks:
  - installed substrate is actually reachable on the owner runtime
  - no unintended authority expansion
- Manual smoke checks:
  - live owner-surface prompt checks after install
  - spot verification on Hermes where useful

## Deployment Impact

- Runtime or infrastructure impact:
  - likely new skills/plugins/CLIs/MCP servers installed on OpenClaw
  - possible config changes for enabled substrate
- Config or secret impact:
  - likely, depending on chosen integrations
- Observability impact:
  - document which new substrate families are truly live and which remain absent

## Rollback Plan

- Remove or disable any newly installed substrate that regresses trust
  boundaries or surface quality.
- Revert runtime/config changes for the chosen tooling install slice.
- Return to the prior owner surface if a newly installed substrate performs
  poorly.

## Deferred Quality Follow-Ups

- Use `.handoff/QUALITY.md` for non-blocking quality issues surfaced by the
  broader tooling/install pass.
- Do not let local optimization or hardening work hijack the packet unless it
  becomes blocking.

## Notes / Discussion

- `[Owner] 2026-04-06T19:35:00Z` Approved `WP-044` close-out and directed the repo to keep moving forward in the queued product sequence.`
- `[Owner] 2026-04-06T20:05:00Z` Redirected the next step: stop and revisit the merchant-life docs and use cases, then map them to the tools, plugins, skills, MCP servers, CLIs, and other substrate needed for the OpenClaw agent. The concern is valid: the repo has so far installed only a thin non-Shopify lane (`gws`), while the broader merchant/operator vision requires a larger installed capability base before more narrow task packets make sense.`
- `[Codex] 2026-04-06T20:05:00Z` Reframed `WP-045` from first authority-gated actions into a capability-substrate coverage packet. The new plan follows the doctrine more closely: merchant life and operator surface first, substrate map second, then future task packets on top of that broader install base. The durable research correction is recorded in `research/50-merchant-capability-substrate-coverage-map.md`.`
- `[Owner] 2026-04-06T20:12:00Z` Corrected the substrate rule: solutions do not have to be OpenClaw-native. We want the best agent-native solution for each use case. If OpenClaw has the best one, use it; otherwise research and choose the best external agent-usable substrate.`
- `[Codex] 2026-04-06T20:12:00Z` Updated `WP-045` and `research/50` to remove the accidental OpenClaw-native bias. The packet now explicitly uses the stronger rule: best agent-native substrate first, with runtime-native only when it is actually the strongest option for the capability family.`
- `[Owner] 2026-04-06T20:20:00Z` Broadened the framing further: do not artificially constrain the work around minimum or thin slices, and do not stop at store operations. Take a holistic entrepreneur view, including the founder's broader business and personal operating life where it affects how the operator should help.`
- `[Codex] 2026-04-06T20:20:00Z` Updated `WP-045` to remove the narrow “minimum/thin slice” framing and broaden the planning surface from merchant/store jobs to the entrepreneur's full operating life. The packet now reads as a full capability-coverage and tooling-install program rather than a constrained local optimization exercise.`
- `[Owner] 2026-04-06T20:30:00Z` Re-emphasized that substrate, tools, and capability coverage matter more here than task-specific evaluation. The operator can handle many tasks later as long as the capability base exists, so the packet should optimize for substrate availability first and treat prompts as verification only.`
- `[Codex] 2026-04-06T20:30:00Z` Incorporated the review/useful corrections into `WP-045`: the packet now explicitly prioritizes capability families, separates quick wins from investment installs, treats prompts as verification probes rather than planning units, and requires per-family runtime/substrate choice instead of defaulting blindly to OpenClaw or Hermes.`
- `[Owner] 2026-04-06T20:45:00Z` Approved `WP-045` and directed the repo to move forward on capability substrate coverage first, with tools and access preceding task-specific optimization.`
- `[Codex] 2026-04-06T20:45:00Z` Activated `WP-045` and closed `M0`. The entrepreneur capability-family map and first coverage standard are now locked from `research/50`: strong today are Shopify and Google Workspace lanes; partially present are runtime-native OpenClaw/Hermes substrate; underinstalled families include follow-ups/tasks, founder strategy/research, supplier coordination, business review/reporting, broader finance/accounting, and personal operating support around the business. The next step is `M1`: audit the best agent-native substrate options for those families and decide which runtime or external host wins per family before installing the first coverage wave.`
- `[Codex] 2026-04-06T20:55:00Z` Tightened the research anchor set explicitly after owner pushback. `WP-045` should be read holistically through `39`, `40`, `41`, `42`, `43`, `44`, `45`, and `46`, not just the later synthesis docs. In practice: `39` gives the peace-of-mind/time-savings/superpowers framing, `40` gives the capability-to-implementation map, `41`/`42` set doctrine, `43`/`44` define entrepreneur/operator life and surface, `45` preserves open-endedness and emergent routines, and `46` ensures admin life is treated as core rather than secondary.`
- `[Codex] 2026-04-06T22:20:00Z` Completed `M1` in `.handoff/wp-045-capability-sourcing.md`. The audit used the full capability taxonomy from `39` through `46` and chose the first install wave explicitly: `P1` follow-ups/tasks/reminders/open loops, `P2` founder strategy/market research/decision support, `P3` supplier coordination. The main conclusion is that the first install wave should stay on OpenClaw, not because runtime-native is always superior, but because these three families can be broadened immediately on the active owner runtime without forcing heavier accounting, CRM, or personal-life systems too early.`
- `[Codex] 2026-04-06T22:35:00Z` Tightened `M2` after the `M1` review so the first install wave is concrete before implementation. `P1` is now defined as a first-class follow-up/task surface on top of OpenClaw memory and automation; `P2` is defined as a deliberate research/operator lane on top of `web_search` / `web_fetch` / `browser`; `P3` is defined as supplier-specific coordination on top of the already-installed Gmail/Calendar/Docs substrate plus supplier memory/follow-up context. This keeps the packet focused on substrate coverage rather than drifting back into vague task shaping.`
- `[Codex] 2026-04-07T03:20:00Z` Completed `M2`. The first install wave is now real on the active OpenClaw owner runtime. For `P1`, the plugin now exposes `operator.followupList`, `operator.followupUpsert`, and `operator.followupResolve`, backed by a repo-managed durable `OPEN_LOOPS.md` workspace file. For `P3`, the plugin now exposes `operator.supplierUpsert` and `operator.supplierContext`, backed by a repo-managed `SUPPLIERS.md` workspace file plus supplier follow-up composition and workspace artifact search. For `P2`, the runtime-native research substrate is now deliberately exposed through the new `oc-founder-research` skill and updated workspace guidance rather than by inventing a second custom web stack on top of already-installed `web_search`, `web_fetch`, and `browser`. Local tests passed (`60` focused tests), `ops/seed-tenant-workspace.py` compiled cleanly, `proof-owner` was redeployed with `ops/provision.ps1 -Action update -Tenant proof-owner`, and direct live invocations on the hardened host proved the new lanes are active: follow-up save/list succeeded, supplier save/context succeeded, and supplier context surfaced both the durable supplier note and the durable supplier follow-up on the live owner tenant.`
- `[Codex] 2026-04-07T05:35:00Z` Completed `M3` and `M4`. Live owner-surface verification on `proof-owner` showed the first install wave is materially real, but not perfectly even. `What follow-ups am I probably forgetting right now?` clearly used the new durable open-loop lane and surfaced the saved supplier follow-up plus broader category gaps. `Prepare my supplier review.` clearly used the new supplier lane and surfaced supplier profile, supplier follow-up, and related workspace artifacts. `Help me think through what I should pay attention to in my market this week.` produced a useful entrepreneur-facing market/strategy brief using the broader installed surface, but the run metadata did not show the newly added `oc-founder-research` skill among injected skills, so the founder-research lane is still less explicit than the new follow-up and supplier lanes. That gap is now recorded in `.handoff/wp-045-gap-map.md` and `Q008` in `.handoff/QUALITY.md`.`
- `[Codex] 2026-04-07T06:05:00Z` Latest implementation review passed and is already recorded durably as `R059` in `.handoff/REVIEWS.md`. The packet is clean for owner close-out on its main question: the entrepreneur/operator capability substrate is materially broader now, and the remaining founder-research discoverability seam stays deferred as `Q008` rather than blocking close-out.`
- `[Owner] 2026-04-07T06:25:00Z` Approved `WP-045` close-out. The first capability-install wave succeeded and should move to archive. Founder-research discoverability remains deferred as `Q008`, and the next packet should build from the broadened capability base rather than reopening this substrate-coverage program.`
