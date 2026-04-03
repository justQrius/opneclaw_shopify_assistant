# Current Work Packet

## Header

- Packet ID: `WP-039`
- Title: Capability Freedom Controller
- Status: approved
- Gate: Phase C — move from tool-shaped UX to broad merchant-facing investigation
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: runtime-parity notes, official capability sourcing analysis, eval scenario challenge
- Research/design support: `37`, `39`, `40`, `41`, `D019`, `D020`, `D021`, `D022`
- Created: `2026-04-03T17:01:09Z`
- Updated: `2026-04-03T17:01:09Z`

## Problem

After `WP-035` through `WP-038`, the product has:

- a strong trust boundary
- broadening store-read capabilities
- workspace/web/browser research tiers
- better continuity and operator voice

But the owner-facing experience is still too tool-shaped and too narrow relative
to the product vision.

The current limitation is not that the system lacks enough individual tools.
The limitation is that the agent still does not feel broadly free to
investigate arbitrary merchant questions across the allowed read plane.

Recent research and owner direction made the real product problem explicit:

1. merchants will ask arbitrary questions across the business, not just
   store-only or research-only prompts
2. the agent should be broadly free to investigate across capability families
3. security should constrain authority and side effects, not curiosity
4. the surface should stop feeling like "pick the right tool-shaped prompt"

`WP-038` produced useful prerequisite work, but it is no longer the right main
packet shape. The product now needs the first general capability-freedom
controller rather than more narrow tier-by-tier shaping.

## User / Job To Be Done

The merchant wants to ask almost anything about the business and feel like the
assistant can investigate it naturally:

- "What should I care about today?"
- "Why did sales change?"
- "Compare us to this competitor."
- "Check our docs and the public web, then tell me what matters."
- "What should we do next?"

The merchant should not have to think in:

- specific tool names
- rigid prompt shapes
- predesigned source combinations

## Vision Link

- [research/05-full-product-vision.md](research/05-full-product-vision.md)
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](research/35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [research/37-production-agentic-commerce-reality-check.md](research/37-production-agentic-commerce-reality-check.md)
- [research/39-merchant-capability-map-peace-of-mind.md](research/39-merchant-capability-map-peace-of-mind.md)
- [research/40-merchant-capability-implementation-map.md](research/40-merchant-capability-implementation-map.md)
- [research/41-merchant-operator-product-synthesis.md](research/41-merchant-operator-product-synthesis.md)
- `.handoff/DECISIONS.md` — `D019`, `D020`, `D021`, `D022`

## Hypothesis

If we add a general capability-freedom controller that can dynamically choose
among broad read/investigation capability families with budgets, provenance,
and stop conditions, Ownerbot will finally stop feeling tool-shaped and start
feeling like a broadly capable merchant operator.

This should improve product feel more than adding more narrow helper tools,
while still preserving the authority boundary needed for later approval-gated
action work.

## User Outcome / UX Constraint

- The owner should be able to ask broad, varied merchant questions without
  thinking in tool shapes.
- Ownerbot should choose relevant read/investigation capabilities dynamically.
- Responses should remain grounded and source-labeled where it matters.
- The agent should stop promptly once it has enough evidence instead of
  over-iterating.
- The surface should feel more capable and less constrained, but not less
  honest.

## Root Constraint / Invariant

- This packet widens the **read / investigate plane**, not the action plane.
- No new write authority is introduced here.
- Authority, side effects, authenticated sessions, and secrets remain tightly
  bounded.
- Core business logic should remain runtime-neutral where possible.
- New work should explicitly note Hermes/OpenClaw parity implications.
- Future capability selection should follow `D022`:
  built-in -> plugin -> skill -> MCP -> CLI -> custom.

## Assumptions To Test

1. The product feels more alive when the agent can investigate broadly, even
   before it gains more write authority.
2. A general bounded controller is a better long-term direction than prompt-
   specific wrappers or fixed source recipes.
3. Budgets + provenance + stop conditions are enough to control the read plane
   without making it feel neutered.
4. The controller can be designed as runtime-neutral core plus runtime-specific
   adapter implications.
5. Merchant-workflow-first planning produces better product decisions than
   tool-category-first planning.

## Smallest Learning Slice

Build the first controller slice that can coordinate broad read/investigate
families dynamically across store, workspace, shallow web, and public browser,
then prove it on varied owner prompts in fresh Telegram sessions.

If the owner can ask broad questions naturally and the agent no longer feels
like it needs carefully shaped prompts, the packet is working.

## Thin-Slice Scope

### M0 — Controller Model And Parity Frame

- Define the controller model explicitly:
  - what broad capability families it can choose among
  - what budgets/stop conditions apply
  - how provenance is surfaced
  - how uncertainty is handled
- Record Hermes/OpenClaw parity implications for the controller layer.

Prove:
- a clear controller model exists and is documented in packet notes
- parity implications are explicit instead of implicit

### M1 — Dynamic Capability Selection

- Implement the first general controller behavior for broad owner prompts.
- It should dynamically choose among:
  - store read
  - workspace read
  - web research
  - browser research
- Remove reliance on narrow prompt-to-tool recipes where possible.

Prove:
- at least 3 varied prompts route through the controller behavior without the
  owner needing tool-shaped wording

### M2 — Budgets, Stop Conditions, And Provenance

- Add stronger investigation control:
  - step budget
  - when to stop
  - when to escalate from shallow to deeper inspection
  - visible provenance in final answers
- Reduce over-iteration on mixed-source prompts.

Prove:
- previously over-iterating prompts now stop and answer cleanly
- answers still separate store/workspace/web evidence where relevant

### M3 — Merchant Workflow Eval

- Run fresh-session live Telegram evals on broad merchant prompts.
- Include prompts that vary in phrasing and scope, not just a fixed recipe.
- Examples:
  - store-only
  - store + external comparison
  - docs + store synthesis
  - broad operator question
  - ambiguity / uncertainty case

Prove:
- at least 5 varied live prompts succeed cleanly
- the owner reports the surface feels less constrained

### M4 — Packet Follow-On Definition

- Use what we learn to sharpen `WP-040` rather than leaving it generic.
- Choose the first merchant-visible approval-gated workflow based on product
  value and official capability availability.

Prove:
- `WP-040` target workflow is clearer at the end of this packet than it is now

## Out Of Scope

- New write authority
- Refund/order/inventory mutation execution
- Multi-system integration implementation beyond what already exists
- Full runtime parity implementation
- Reopening the architecture boundary between surface and authority layers

## Affected Areas

- Files:
  - `runtime/hermes/SOUL.owner-template.md`
  - Hermes/OpenClaw adapter notes if needed
  - bounded controller helpers in the runtime layer
  - packet/backlog notes as the program shape sharpens
- Systems:
  - Hermes proof host now
  - OpenClaw parity implications documented, not fully implemented yet
- Trust boundaries:
  - read/investigate plane widening only
  - no new action authority

## References

### Internal

- `research/37-production-agentic-commerce-reality-check.md`
- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `.handoff/DECISIONS.md`
- existing Hermes runtime/plugin files from `WP-035` to `WP-038`

### External

- Official docs:
  - runtime docs as needed during implementation
  - official plugin/skill/MCP/CLI docs for any capability chosen under `D022`
- Reference implementations / repos / examples:
  - official built-ins, plugins, skills, MCP servers, or CLIs chosen for the slice
- Other supporting sources:
  - none required beyond the recent research set unless implementation reveals a gap

## Acceptance Criteria

- [ ] A general capability-freedom controller model is defined clearly enough
      to guide implementation.
- [ ] Broad owner prompts no longer require narrow tool-shaped wording.
- [ ] The controller dynamically selects among broad capability families.
- [ ] Over-iteration on mixed-source prompts is materially reduced.
- [ ] Answers remain grounded and provenance-aware.
- [ ] At least 5 varied live Telegram prompts succeed cleanly.
- [ ] Hermes/OpenClaw parity implications are explicitly documented.
- [ ] No new write authority or secret/auth sprawl is introduced.

## Tests And Evals

- Tests to add or update:
  - controller routing tests
  - stop-condition / budget tests
  - regressions for existing capability-family tools
- Evals or scenarios to add or run:
  - fresh-session Telegram prompts with broad merchant phrasing
  - mixed-source prompts that previously over-iterated
  - ambiguity/uncertainty prompts
- Integration or boundary checks:
  - existing Shopify/read tools still work
  - no new action authority introduced
  - source separation remains intact where needed
- Manual smoke checks:
  - `/new` Telegram runs on broad prompts
  - comparison prompts
  - docs + store prompts

## Deployment Impact

- Runtime or infrastructure impact:
  - Hermes runtime refresh on the proof host
  - possible OpenClaw parity note updates, but not full runtime deployment yet
- Config or secret impact:
  - no new secrets expected
- Observability impact:
  - routing/debug visibility should remain good enough to inspect controller behavior

## Rollback Plan

- revert controller-specific runtime shaping
- restore the prior bounded capability behavior
- restart the runtime surface

Because this packet does not add new authority, rollback should be low-risk and
return the product to the current read-only investigation surface.

## Notes / Discussion

- `[Owner] 2026-04-03T17:01:09Z` Supersede `WP-038` and move directly in the new direction. The product should adapt to the recent research and owner requirements rather than continuing to grind the older packet shape.`
- `[Codex] 2026-04-03T17:01:09Z` Replaced the active packet with `WP-039` in approved state based on the owner’s explicit direction. `WP-038` remains useful as prerequisite work already performed, but it is no longer the mainline packet. This packet adopts the merchant-workflow-first, capability-freedom, and authority-gated direction recorded in `37` through `41` and `D019` through `D022`.`
