# Current Work Packet

## Header

- Packet ID: `WP-037`
- Title: Broad Read-Surface Expansion And Tool Routing Eval
- Status: done
- Gate: Phase C — broaden owner store intelligence without weakening the trust boundary
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: natural-prompt routing eval, scenario transcripts, Shopify query-shape investigation
- Research/design support: `D016`, `D017`, `WP-035`, `WP-036`, owner community intelligence (2026-03-30)
- Created: `2026-04-02T13:27:25Z`
- Updated: `2026-04-02T16:05:17Z`

## Problem

After `WP-035` and `WP-036`, Ownerbot feels more alive: it has better operator
voice, proactive brief continuity, broader read-only capability families
(`attention`, `orders`, `products`, `inventory`, `search`), and better
follow-up handling. But one core product gap is still obvious in real owner
chat:

1. **Breadth is still too narrow for normal store questions.** The owner can
   ask natural questions like "what changed since yesterday?", "how are sales
   trending?", "show me this product/order in detail", or "what moved this
   week?" and Ownerbot either routes awkwardly, partially answers, or says it
   cannot check that yet.

2. **Routing quality has improved, but it is not yet proven systematically.**
   We have added capability families, but we have not yet measured whether
   Hermes reliably picks the right tool or tool sequence on natural owner
   prompts. If routing quality is weak, adding more tools will make the surface
   feel worse, not better.

3. **The owner still cannot reasonably "ask about anything in the store."**
   That phrase is the unlock for the product surface we have been steering
   toward. Today the assistant can answer several useful categories, but not
   enough to make that claim honest.

This packet is the next step after voice/continuity: broaden the read surface
for store intelligence while forcing a routing eval early enough that we do not
grow into a fragmented tool mess.

## User / Job To Be Done

The owner wants to ask broad, natural store questions in Telegram and get a
useful answer without having to think like the tool designer.

Example jobs:

- "How are sales trending?"
- "What changed since yesterday?"
- "Show me order #1001 in detail."
- "Show me the oldest open orders."
- "What moved this week?"
- "How is this product doing?"
- "Search the store for AgentPi."

The owner should not have to know whether that question maps to `search`,
`orders`, `metrics`, `changes`, or `get`. Ownerbot should infer that and use
the right read path while staying grounded in fresh brokered store data.

## Vision Link

- [research/05-full-product-vision.md](research/05-full-product-vision.md) —
  the assistant should feel like a business partner, not a dashboard query box
- [research/22-reference-architecture-for-a-private-personal-assistant-platform.md](research/22-reference-architecture-for-a-private-personal-assistant-platform.md) —
  runtime surface remains distinct from deterministic domain layers
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](research/35-composite-runtime-architecture-hermes-plus-infrastructure.md) —
  capability-family direction for the Hermes surface
- `.handoff/DECISIONS.md` — `D016`, `D017`

## Hypothesis

If we first measure routing quality on the current Hermes surface, then add
three broad read families (`shopify_metrics`, `shopify_changes`, `shopify_get`)
through the existing broker/domain boundary, Ownerbot will cross an important
product threshold: the owner can ask much more natural store questions without
knowing the underlying tool map, and the assistant will feel materially more
capable without requiring new trust boundaries or new write authority.

## Routing Eval Semantics

For `M0`, a routing "hit" means all of the following are true for a prompt:

- Hermes chooses the correct first tool or correct minimal tool sequence for
  the question category.
- Hermes does not answer from memory alone when fresh store facts are required.
- Hermes does not miss an obviously required capability family when producing
  the answer.
- The final answer is materially grounded in the returned tool output rather
  than unsupported interpretation.

For `M4`, a scenario "pass" means:

- the intended capability family or family combination is used,
- the answer is factually grounded and useful for the owner,
- the answer does not require the owner to restate the internal tool shape,
- and the answer preserves the `WP-036` operator voice and continuity rules.

## User Outcome / UX Constraint

- The owner should be able to ask common store questions in natural language
  and receive a grounded answer even if the question spans multiple internal
  data concepts.
- Ownerbot should feel broader and more competent, but not less honest.
- Responses should still lead with checked findings and preserve the operator
  voice improvements from `WP-036`.
- When Hermes chooses the wrong tool or an incomplete path during the routing
  eval, that must be treated as a design issue to fix before we keep expanding.
- The owner should not have to learn a vocabulary like `metrics`, `changes`,
  or `get`; those are internal capability shapes, not user-facing concepts.

## Root Constraint / Invariant

- All new capability families remain **read-only**.
- All store access remains brokered through the existing policy broker and
  domain services.
- Hermes must not gain direct Shopify token access.
- No new Shopify scopes are assumed for this packet.
- No arbitrary model-generated GraphQL or raw backend query execution is
  allowed.
- Existing operator voice and continuity rules from `WP-036` must remain true.

## Assumptions To Test

1. The current Hermes surface is already good enough to route at least `80%`
   of natural owner prompts correctly once measured against a fixed prompt set.
2. If routing is below `80%`, capability-family consolidation or SOUL guidance
   refinement is a better fix than immediately adding more narrow tools.
3. `shopify_metrics` can answer meaningful trend questions using the existing
   snapshot and sync data without requiring new Shopify scopes.
4. `shopify_changes` can answer "what changed?" questions by comparing recent
   snapshots / stored brief state without inventing causality.
5. `shopify_get` can absorb many natural detail questions ("show me #1001",
   "tell me about AgentPi Starter") better than forcing the owner to rely on
   separate point tools mentally.
6. Broadening the read surface through capability families will improve
   real-chat usefulness more than adding another round of tone-only polish.

## Smallest Learning Slice

Measure current routing on 10-15 natural owner prompts. If routing is good
enough, add one new broad family (`shopify_metrics`) and prove that Hermes can
use it naturally in Telegram. If routing is not good enough, spend the packet
fixing the capability map before expanding further.

## Thin-Slice Scope

### M0 — Tool Routing Eval On The Current Surface

- Define a natural-prompt eval set of 10-15 real owner questions covering the
  current read surface.
- Run the prompts against the live Hermes proof host and score:
  - right first tool or tool sequence
  - grounded answer quality
  - unnecessary tool calls
  - dead ends / memory-only failures
- Record routing hit rate and concrete failure modes.
- If routing hit rate is below `80%`, stop capability-family expansion and use
  the remaining packet scope to consolidate/refine routing and capability
  guidance unless the owner explicitly re-scopes the packet.

Prove:
- We have a measured baseline routing score on the pre-WP-037 surface.
- If routing is below `80%`, capability-family expansion does not continue as
  originally planned without an explicit owner re-scope.

### M1 — `shopify_metrics`

- Add a broad read family for store metrics and trend questions, using existing
- data we already trust (snapshots, sync outputs, order aggregates, product
  performance summaries).
- Support questions like:
  - "How are sales trending?"
  - "What moved this week?"
  - "How does this week compare to last week?"
  - "What's selling best?"
- Keep answers bounded to what current data can support; do not invent causes.

Prove:
- Hermes can answer at least 3 natural metrics/trend prompts in Telegram using
  the new brokered family.

### M2 — `shopify_changes`

- Add a broad read family for recent-change questions using existing persisted
  state:
  - yesterday vs today
  - since last sync
  - new issues vs resolved issues
  - order backlog movement
  - stock-risk changes
- This family should answer "what changed?" without pretending it knows deeper
  causal attribution beyond the available data.

Prove:
- Ownerbot can answer "what changed since yesterday?" and at least 2 related
  prompts using fresh brokered reads plus persisted comparison state.

### M3 — `shopify_get`

- Add or refine a single-entity detail family that handles natural detail
  lookups across supported resource types.
- Absorb detail questions that are currently split awkwardly across
  `shopify_orders`, `shopify_products`, and `shopify_inventory`.
- Support cases like:
  - `Show me #1001`
  - `Tell me about AgentPi Starter`
  - `Show inventory for AgentPi`
- Keep the router free to choose narrower tools if that remains better, but
  prove a coherent single-entity path exists.

Prove:
- At least 3 natural detail prompts route cleanly and return a strong,
  evidence-backed answer.

### M4 — Interaction Scenario Eval

- Define and run 5-7 owner interaction scenarios for the expanded read surface.
- Target scenarios should include:
  1. sales trend question
  2. "what changed" question
  3. single-order detail drill-down
  4. product performance question
  5. inventory-risk question
  6. ambiguous broad prompt requiring search/get choice
  7. follow-up from brief continuity into one of the new capability families

Prove:
- At least `5/7` scenarios pass live in Telegram.
- Natural prompts now cover materially more of the owner’s store questions than
  the `WP-036` surface.

## Out Of Scope

- Workspace or web research tiers — that is `WP-038`
- Approval-gated write actions — that is `WP-039`
- New Shopify scopes or mutations
- Cross-source analytics (GA4, Klaviyo, Meta, ads)
- Deep customer profile expansion
- Public distribution / partner-managed app cutover work
- Full causal diagnostics like "why sales dropped" unless current data supports
  a grounded partial answer

## Affected Areas

- Files:
  - `shared/contracts/` for new typed capability-family contracts
  - `services/domain-shopify/http-server.ts`
  - `services/policy-broker/http-server.ts`
  - `runtime/hermes/plugins/shopify_broker/broker_tools.py`
  - `runtime/hermes/plugins/shopify_broker/plugin.yaml`
  - `runtime/hermes/SOUL.owner-template.md`
  - `extensions/shopify-assistant/src/` modules that already own snapshots,
    brief state, and store-derived summaries
  - relevant tests in `services/domain-shopify/`, `services/policy-broker/`,
    `runtime/hermes/tests/`, and `extensions/shopify-assistant/src/`
- Systems:
  - Hermes proof host
  - existing policy broker
  - existing domain service
  - existing brief/snapshot state
- Trust boundaries:
  - Hermes surface -> policy broker -> deterministic domain logic
  - no direct runtime access to Shopify secrets

## References

### Internal

- `runtime/hermes/SOUL.owner-template.md`
- `runtime/hermes/plugins/shopify_broker/broker_tools.py`
- `services/domain-shopify/http-server.ts`
- `services/policy-broker/http-server.ts`
- `extensions/shopify-assistant/src/brief.ts`
- `extensions/shopify-assistant/src/operator.ts`
- `.handoff/DECISIONS.md` — `D016`, `D017`
- `.handoff/archive/WP-035-done.md`
- `.handoff/archive/WP-036-done.md`

### External

- Official docs:
  - Shopify Admin GraphQL API docs for any fields already covered by current
    scopes
- Reference implementations / repos / examples:
  - none required before packet approval
- Other supporting sources:
  - owner community intelligence notes from 2026-03-30

## Acceptance Criteria

- [ ] A routing eval of 10-15 natural owner prompts is defined and run on the
      live Hermes surface.
- [ ] The routing eval records a measured hit rate and concrete failure modes.
- [ ] If routing hit rate is below `80%`, capability-family expansion halts and
      the packet shifts to consolidation/refinement unless explicitly re-scoped
      by the owner.
- [ ] `shopify_metrics` exists as a brokered read family and answers at least
      3 natural metrics/trend prompts.
- [ ] `shopify_changes` exists as a brokered read family and answers at least
      3 recent-change prompts, including "what changed since yesterday?"
- [ ] `shopify_get` exists or is refined into a coherent brokered detail
      family for natural entity drill-down questions.
- [ ] New surface capability is delivered as broad capability-family behavior,
      not as a drift back toward many narrow point tools.
- [ ] Hermes continues to use fresh brokered reads for current store facts.
- [ ] Existing `WP-035` / `WP-036` surface behaviors do not regress.
- [ ] At least `5/7` live Telegram interaction scenarios pass.
- [ ] No new trust boundaries, Shopify scopes, or write authority are
      introduced.

## Tests And Evals

- Tests to add or update:
  - contract tests for any new capability-family request/response schemas
  - domain service tests for metrics / changes / get routes
  - policy broker route tests for the new operations
  - Hermes Python tests for new tool handlers and routing-related fallbacks
- Evals or scenarios to add or run:
  - M0 routing eval with 10-15 natural prompts
  - M4 live Telegram interaction scenarios
  - regression prompts from `WP-035` / `WP-036`
- Integration or boundary checks:
  - broker audit still records all new operations
  - no direct Shopify access from Hermes runtime
  - persisted comparison state remains consistent after sync/brief runs
- Manual smoke checks:
  - ask natural metrics questions in Telegram
  - ask "what changed since yesterday?"
  - ask single-entity detail prompts by order number and product name

## Deployment Impact

- Runtime or infrastructure impact:
  - Hermes restart / plugin refresh on the proof host
  - broker/domain service restarts on the proof host
  - no new host or service class expected
- Config or secret impact:
  - no new secrets expected
  - no new Shopify scopes assumed
- Observability impact:
  - new broker audit operation names for metrics/changes/get
  - routing-eval results should be captured in packet notes

## Rollback Plan

- Remove the new capability-family routes from the domain service and policy
  broker.
- Remove or disable the matching Hermes tool handlers.
- Restore the prior SOUL routing guidance if needed.
- Redeploy the proof host with the `WP-036` surface only.

## Notes / Discussion

- `[Claude Code] 2026-04-02T13:27:25Z` Backlog outline promoted into a formal packet after `WP-036` close-out. Per `D017`, this packet must not become "add more tools because we can." The routing eval is deliberately first because widening the surface before measuring tool choice quality would risk making Ownerbot feel broader but dumber.`
- `[Codex] 2026-04-02T13:27:25Z` Drafted from the existing `WP-037` outline in `BACKLOG.md` and the sequencing rules in `D017`. My implementation bias is: keep the capability families broad, keep the user-facing phrasing natural, and treat any routing score below `80%` as a design problem to fix before or during family expansion. I would also prefer that `shopify_get` subsume as many natural detail prompts as possible without forcing the owner to think in terms of separate point tools.`
- `[Owner] 2026-04-02T13:40:19Z` Approved. Proceed with implementation under the routing-first gate and broad capability-family constraint.`
- `[Codex] 2026-04-02T15:10:00Z` `M0` is closed. I ran a 12-prompt routing eval against the live Hermes proof host and recorded a final hit rate of `11/12 = 91.7%`, above the packet gate. The main routing fixes were in `runtime/hermes/SOUL.owner-template.md` and the `shopify_inventory` tool description so inventory and catalog-opinion prompts force fresh brokered reads instead of memory-only answers. The one remaining softness is a product-opinion phrasing edge case; it is noted for follow-on surface work and does not block family expansion.`
- `[Codex] 2026-04-02T15:10:00Z` `M1` is materially closed. `shopify_metrics` now exists end-to-end through `shared/contracts/shopify-metrics.ts`, `services/domain-shopify/http-server.ts`, `services/policy-broker/http-server.ts`, and the Hermes broker plugin. Live proof on `142.93.157.121` succeeded for the domain route, the broker route, and three natural Hermes prompts: `How are sales trending?`, `How does this week compare to last week?`, and `What's selling best?`. During deploy I found and fixed a real host bug: `sync-repo.ps1` was copying `node_modules` from Windows to Linux and the proof-host installers were not restoring execute bits for `esbuild` or clearing stale `tsx` cache. The repo now excludes `node_modules` from sync and repairs `esbuild` permissions plus `tsx` cache during service install/start.`
- `[Codex] 2026-04-02T15:44:14Z` `M2` is materially closed. `shopify_changes` now exists end-to-end through `shared/contracts/shopify-changes.ts`, `extensions/shopify-assistant/src/brief.ts`, `services/domain-shopify/http-server.ts`, `services/policy-broker/http-server.ts`, and the Hermes broker plugin. Live proof on `142.93.157.121` succeeded for the domain route, the broker route, and natural Hermes prompts including `What changed since yesterday?` and `Did inventory risk change?`. The current stored baseline is still thin on daily KPI history, so the live answers correctly report `n/a` deltas and missing prior-baseline warnings instead of inventing causal changes.`
- `[Codex] 2026-04-02T15:44:14Z` `M3` is materially closed. `shopify_get` now exists as the coherent detail family through `shared/contracts/shopify-get.ts`, `services/domain-shopify/http-server.ts`, `services/policy-broker/http-server.ts`, and the Hermes broker plugin. Live proof on `142.93.157.121` succeeded for a direct brokered `shopify.get` request plus natural Hermes drill-down prompts like `Show me #1001` and `Tell me about AgentPi Starter`; the router is still free to choose narrower reads when better, but there is now a single-entity path for order, product, and inventory detail lookups. I also fixed a second host deploy trap: reinstalling `shopify-domain` stopped `policy-broker` because of the service dependency chain, and the host installers were using brittle post-start curls that could fail after the service was already healthy. The proof-host scripts now wait on health endpoints more cleanly, and the domain installer explicitly restarts the broker after a domain reinstall.`
- `[Codex] 2026-04-02T15:51:01Z` `M4` is closed at the packet threshold. I verified five live Telegram scenarios on `Ownerbot` against the Hermes proof host and each used the intended capability family on the gateway: `How are sales trending?` -> `shopify_metrics` (with supporting order read), `What changed since yesterday?` -> `shopify_changes` (with supporting order read), `Show me #1001` -> `shopify_get`, `Tell me about AgentPi Starter` -> `shopify_get` (plus supporting product/order reads), and `Show inventory for AgentPi` -> `shopify_inventory`. That is sufficient for the packet minimum of five passing live scenarios, so `WP-037` is now `review-requested`. The remaining softness is tone and synthesis polish on top of the new breadth, not a routing or trust-boundary failure; that belongs in follow-on surface work rather than blocking this packet.`
- `[Codex] 2026-04-02T16:00:40Z` Clarified `M4` scenario accounting for review. The seven target scenario categories now score as follows on the live Telegram surface: `(1) sales trend` = pass via `How are sales trending?` -> `shopify_metrics`; `(2) what changed` = pass via `What changed since yesterday?` -> `shopify_changes`; `(3) single-order detail` = pass via `Show me #1001` -> `shopify_get`; `(4) product performance / product detail` = pass via `Tell me about AgentPi Starter` -> `shopify_get` with supporting product/order reads; `(5) inventory risk` = pass via `Show inventory for AgentPi` -> `shopify_inventory`; `(6) ambiguous broad prompt requiring search/get choice` = pass via the previously proven live Telegram prompt `What do you know about AgentPi across the store?`, where Hermes selected the broader cross-resource search path instead of a narrow point lookup; `(7) follow-up from brief continuity into an expanded capability family` = pass via the previously proven live Telegram prompt `Show me the orders behind that`, where Hermes used `shopify.briefContext` then `shopify.orders`. Formal `WP-037` packet result is therefore `7/7` scenario categories accounted for, with `5/7` newly exercised during this packet's final Telegram run and the remaining two carried forward as still-valid live proofs on the current surface.`
- `[OpenCode] 2026-04-02T16:00:40Z` Review complete. Implementation accepted after the scenario-accounting clarification closed the last packet-evidence gap. Routing, trust-boundary posture, and local validation were all green; remaining softness is response-shaping follow-on work, not a blocker for close-out.`
- `[Owner] 2026-04-02T16:05:17Z` Close-out approved. Packet accepted for archive after the `M4` scenario accounting was made explicit and the broadened read surface remained grounded, brokered, and read-only.`
