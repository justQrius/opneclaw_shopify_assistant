# Current Work Packet

## Header

- Packet ID: `WP-035`
- Title: Owner Agentic Surface Upgrade — Attention, Investigation, And Read Expansion
- Status: done
- Gate: Phase C — composite runtime capability expansion on the proven Hermes owner surface
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: adjunct test scaffolding, prompt/SOUL iteration, operator UX review
- Research/design support: `D014`, `R030`, `R034`, owner community intelligence (2026-03-30)
- Created: `2026-04-01T14:30:00Z`
- Updated: `2026-04-02T02:02:48Z`

## Problem

Ownerbot can currently answer a narrow set of useful questions:

- store status
- recent products
- recent orders
- manual sync / refresh-and-brief

That makes it a brokered query surface, not an operator. The owner still has to
mentally combine raw outputs into "what needs attention?", "what changed?", and
"what should I do first?" The existing daily brief pipeline delivers useful
data, but it still reads like a report rather than an agentic operating loop.

This is now the main product gap. The architecture is proven. The trust
boundary is proven. The missing piece is product behavior: the assistant does
not yet feel like an evidence-backed operator that investigates the store,
highlights issues, explains why they matter, and prepares the next bounded step.
It also does not yet have broad enough read-only store access for normal owner
questions. The current surface is still too shaped around narrow point tools
instead of a few broad capability families that Hermes can compose naturally.

## User / Job To Be Done

The owner wants to open Telegram and immediately understand:

- what changed
- what needs attention now
- what is probably causing the issue
- what to do first
- what the assistant already checked
- and to be able to ask natural follow-ups across the store without hitting
  "that capability is not wired yet" for common read-only questions

without reading dashboards or manually stitching together multiple tool
responses.

## Vision Link

- [research/05-full-product-vision.md](d:/Projects/openclaw_assistant_business/research/05-full-product-vision.md)
  describes an always-on operator that notices what matters and helps the owner
  act.
- [research/28-execution-roadmap-and-program-plan.md](d:/Projects/openclaw_assistant_business/research/28-execution-roadmap-and-program-plan.md)
  calls for hardening the brief/alert/action loop after the runtime foundation.
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](d:/Projects/openclaw_assistant_business/research/35-composite-runtime-architecture-hermes-plus-infrastructure.md)
  established the trust architecture that makes operator-style behavior safe.

This packet is the first product slice that makes the proven architecture feel
like an operator rather than a chat interface with tools, and the first step
toward "agentic at the surface" while keeping the trust boundary deterministic.

Competitive product-surface note:
- Recent competitor review of `ecomclaw.co` showed a materially stronger
  "operator already working for you" surface than Ownerbot currently has,
  despite weaker visible trust/evidence cues. This packet should close that
  surface gap without copying the competitor's broad autopilot promises. The
  product lesson is: the owner must feel triage, momentum, and clear next steps
  from the first message, not just access to brokered data.

## Hypothesis

If we turn the existing brief and brokered read surface into an attention-first
operator loop, then add agentic multi-tool investigation plus broader read-only
store access for common owner questions, the owner will interact with Ownerbot
as a daily operating surface instead of a query tool. We can prove this without
adding new write authority or weakening the trust boundary.

## User Outcome / UX Constraint

- The morning brief should surface the top 1-3 issues in under 30 seconds of reading.
- The owner should be able to ask `what needs attention?` and get an issue queue,
  not a raw list of data.
- The Telegram surface should feel like active operator triage, not like a
  passive report generator waiting for prompts.
- The surface should not feel like "one tool per question." Hermes should have
  enough broad read capability to investigate normal owner prompts without the
  product collapsing into capability-gap responses.
- For core questions like `how is the store doing?`, the assistant should
  investigate with multiple read tools when needed instead of replying from a
  single narrow tool.
- Responses should feel like "I checked X, Y, and Z for you" rather than "here
  is one tool output."
- Operator responses must include evidence lines, not unsupported assertions.
- Recommendations must be clearly framed as recommendations only.
- If the available data is insufficient to explain something, the assistant must
  say so plainly instead of guessing.

## Root Constraint / Invariant

- All data access remains brokered and runtime-neutral.
- No new write-path operations in this packet.
- No new Shopify scopes or mutations in this packet.
- Temporal continues to own the scheduled refresh-and-brief flow.
- Hermes remains the product surface only; no new business logic should be
  embedded in Hermes beyond thin adapter behavior and response shaping.
- The product surface should move toward broad capability families, not a
  proliferation of tiny point tools keyed to individual permissions or prompts.
- Hermes may become more agentic at the surface, but backend execution must
  stay deterministic, typed, allowlisted, and brokered.
- Existing tools (`shopify_status`, `shopify_products`, `shopify_orders`,
  `shopify_sync`) must continue to work unchanged.
- New store access in this packet must remain read-only and brokered.

## Assumptions To Test

1. The existing snapshot, brief, alerts, products, and orders data contains
   enough signal to produce a useful issue queue without adding entirely new
   data sources.
2. A stronger daily brief plus a single `what needs attention?` operator answer
   is not enough by itself; the surface must also investigate and handle
   broader read-only follow-ups.
3. Evidence-backed synthesis can be implemented safely on top of the brokered
   architecture without weakening the trust boundary.
4. Unfulfilled-order aging, low-stock/out-of-stock, and simple sales-change
   signals are the right first operator issues to surface.
5. The assistant needs at least one broader drill-down read path in this packet
   so common owner questions do not collapse back to "not wired yet."
6. The surface will remain underwhelming if we keep designing it as a set of
   one-off point tools instead of broad capability families Hermes can combine.
7. Hermes can safely feel more agentic if power is expanded through tiered
   runtime profiles while store authority still routes through the broker.

## Smallest Learning Slice

Upgrade the daily brief to include an explicit attention section, add a
read-only issue-queue surface so the owner can ask `what needs attention?`,
then extend the Hermes surface so it investigates key prompts with multiple
brokered reads and supports broader read-only drill-down capability families.
If the owner starts using those outputs as the primary entry point into the
product, and the Telegram surface feels like it is already working the store
rather than merely answering questions, the packet succeeds.

## Thin-Slice Scope

### M0 — Operator Issue Model And Deterministic Derivation

- Define the first issue types the operator can surface:
  - unfulfilled orders older than threshold
  - low-stock or out-of-stock products
  - simple sales-change flag based on existing historical data
- Implement deterministic derivation logic in TypeScript with tests.
- Reuse existing logic where possible from:
  - `extensions/shopify-assistant/src/alerts.ts`
  - `extensions/shopify-assistant/src/brief.ts`
  - existing order/product/status surfaces

Prove:
- given representative store data, the code produces a stable issue queue and
  does not rely on LLM inference for the issue facts themselves.

### M1 — Enhanced Daily Brief

- Improve the existing daily brief rendering in
  `extensions/shopify-assistant/src/brief.ts`.
- Add:
  - an `Attention Now` section
  - a short operator-style opening line that frames the current store state
  - concise comparison context for revenue/orders
  - 1-2 recommended next actions
  - explicit evidence lines / freshness lines
- Keep the brief Telegram-friendly and short.

Prove:
- the scheduled brief arriving in Telegram now reads like an operator check-in,
  not a KPI dump.

### M2 — Brokered Attention Queue

- Add a new read-only operator surface, likely `shopify_attention`, through the
  existing domain service -> broker -> Hermes path.
- The output should be an issue queue with severity and evidence, not raw JSON.
- This operation may aggregate existing status/products/orders logic or reuse
  existing internal derivation code, but it must remain runtime-neutral and
  brokered.

Prove:
- the owner can ask `what needs attention?` in Telegram and receive a useful,
  current issue queue.

### M3 — Operator Chat Synthesis

- Update `runtime/hermes/SOUL.owner-template.md` so Ownerbot answers:
  - `how’s the store doing?`
  - `what needs attention?`
  - `what should I do first?`
  in an operator style rather than a raw tool-parroting style.
- Make the response shape feel like triage:
  - current state
  - top issues
  - recommended first action
- Require evidence lines and explicit separation between:
  - findings
  - recommendation
  - uncertainty / missing data

Prove:
- live Telegram chat feels like an operator loop built on the same brokered
  data surface.

### M4 — Agentic Investigation And Capability-Family Expansion

- Expand the Hermes-side read surface so common operator prompts can trigger
  small multi-tool investigations instead of a single-tool reply.
- Add broader read-only drill-down capability beyond the current list/read
  summary layer. Preferred first candidates:
  - order detail / top open-order drill-down
  - inventory drill-down by product/query
  - product search/detail by query
- Begin shifting the surface shape from many tiny point tools toward a smaller
  number of broader capability families Hermes can choose among.
- Make the assistant prepare the next useful follow-up instead of waiting for
  the owner to discover the next question manually.

Prove:
- `how is the store doing?` can use multiple brokered reads in one answer.
- the owner can ask a natural follow-up on a surfaced issue and get a real
  read-only answer instead of a capability gap.
- the Telegram surface feels more agentic than a strict report template.

### M5 — Tiered Hermes Runtime Power

- Define the first tiered runtime capability model for the owner surface:
  - `store_read`
  - `workspace_research`
  - `web_research`
  - future `operator_execute`
- Keep `store_read` brokered and deterministic.
- Document when Hermes is allowed to use broader runtime features versus when
  it must stay inside the brokered Shopify/domain path.
- Tighten SOUL/runtime guidance so higher-level owner questions use the right
  tier intentionally instead of falling back to unsafe or irrelevant runtime
  behaviors.

Prove:
- the repo has an explicit direction for broadening Hermes power without
  collapsing the trust boundary.
- the owner-facing surface can become more agentic without reintroducing the
  earlier "shell out and guess" failure mode.

## Out Of Scope

- cross-source analytics (`GA4`, `Klaviyo`, `Meta`, ads attribution)
- customer data expansion
- new Shopify write operations
- approval/execution of recommended actions
- end-of-day second schedule
- rich causal diagnosis that requires additional historical or external data
- store-readiness / agentic-commerce audit features
- cross-source analytics or ad-platform integrations
- full open-ended web-research rollout in Telegram before the tiered runtime
  profile is explicitly defined and reviewed

These can become `WP-036+` once the thin operator loop is proven.

## Affected Areas

- Files:
  - `extensions/shopify-assistant/src/brief.ts`
  - `extensions/shopify-assistant/src/alerts.ts`
  - `extensions/shopify-assistant/src/sync.ts` or related snapshot helpers, if
    small supporting data shaping is needed
  - `services/domain-shopify/http-server.ts`
  - `services/policy-broker/http-server.ts`
  - `shared/contracts/` for an attention contract if introduced
  - `runtime/hermes/plugins/shopify_broker/broker_tools.py`
  - `runtime/hermes/plugins/shopify_broker/plugin.yaml`
  - `runtime/hermes/SOUL.owner-template.md`
  - `docs/operations/hermes-proof-host.md` if the active Hermes tool profile or
    runtime-surface policy changes materially
  - proof-host config/install scripts only if a new brokered operation is added
- Systems:
  - Hermes proof host
  - local domain Shopify service
  - policy broker
  - existing Temporal brief workflow
- Trust boundaries:
  - no new trust boundary
  - read-only brokered expansion only

## References

### Internal

- [research/05-full-product-vision.md](d:/Projects/openclaw_assistant_business/research/05-full-product-vision.md)
- [research/28-execution-roadmap-and-program-plan.md](d:/Projects/openclaw_assistant_business/research/28-execution-roadmap-and-program-plan.md)
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](d:/Projects/openclaw_assistant_business/research/35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [.handoff/DECISIONS.md](d:/Projects/openclaw_assistant_business/.handoff/DECISIONS.md)
- [extensions/shopify-assistant/src/brief.ts](d:/Projects/openclaw_assistant_business/extensions/shopify-assistant/src/brief.ts)
- [extensions/shopify-assistant/src/alerts.ts](d:/Projects/openclaw_assistant_business/extensions/shopify-assistant/src/alerts.ts)
- [runtime/hermes/SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md)
- [services/domain-shopify/http-server.ts](d:/Projects/openclaw_assistant_business/services/domain-shopify/http-server.ts)
- [services/policy-broker/http-server.ts](d:/Projects/openclaw_assistant_business/services/policy-broker/http-server.ts)

### External

- Official docs:
  - none required for the initial draft beyond the existing Shopify surfaces already in repo canon
- Reference implementations / repos / examples:
  - none required; this packet primarily extends proven internal patterns
- Owner community intelligence summary from `2026-03-30`:
  merchants want actionable, trustworthy operator behavior rather than more raw
  dashboards or generic AI chat.

## Acceptance Criteria

- [ ] The daily brief includes an explicit `Attention Now` section.
- [ ] The daily brief opens with a short operator-style framing line, not just raw KPI headings.
- [ ] The daily brief includes concise comparison context for the most important
      business signals.
- [ ] The daily brief includes 1-2 clearly labeled recommended next actions.
- [ ] The daily brief includes evidence/freshness lines for its main claims.
- [ ] The owner can ask `what needs attention?` in Telegram and receive a
      brokered issue queue.
- [ ] The issue queue includes at least:
      unfulfilled-order aging, low/out-of-stock items, and a simple sales-change flag.
- [ ] Ownerbot answers `how’s the store doing?` with operator-style synthesis
      instead of just raw tool output.
- [ ] Ownerbot responses feel like triage with a clear current state, top issues,
      and recommended first action.
- [ ] Ownerbot clearly separates findings from recommendations.
- [ ] For at least one core question, Ownerbot uses multiple brokered read tools
      in one response instead of a single-tool reply.
- [ ] The assistant explicitly communicates what it checked.
- [ ] At least one deeper read-only drill-down path is added for common owner
      follow-ups.
- [ ] The packet demonstrates movement toward broader capability families rather
      than continued proliferation of tiny point tools.
- [ ] Common operator follow-ups no longer collapse back to "not wired yet" for
      the chosen drill-down area.
- [ ] The repo documents a tiered Hermes runtime-power model consistent with the
      trust boundary.
- [ ] No new write-path authority is introduced.
- [ ] Existing brokered tools keep working unchanged.
- [ ] Live proof succeeds on the Hermes proof host through real Telegram chat.

## Tests And Evals

- Tests to add or update:
  - deterministic issue-derivation tests
  - brief rendering tests
  - contract tests if a new `shopify_attention` operation is added
  - Hermes plugin tests for any new attention tool and graceful failure paths
  - tests for at least one new drill-down read contract / endpoint / Hermes tool
- Evals or scenarios to add or run:
  - `how’s the store doing?`
  - `what needs attention?`
  - `what should I do first?`
  - at least one natural follow-up on a surfaced issue
  - healthy-store case with no major issues
  - issue-heavy case with multiple competing attention items
- Integration or boundary checks:
  - existing brokered tools still route correctly
  - any new attention operation appears in audit logs
  - Temporal daily brief still delivers correctly
- Manual smoke checks:
  - receive enhanced brief in Telegram
  - ask follow-up questions in Telegram and verify operator-style answers

## Deployment Impact

- Runtime or infrastructure impact:
  - likely service restarts for domain/broker/Hermes if a new attention surface is added
  - no new host or new service required
- Config or secret impact:
  - possible policy-broker config update for a new read-only operation
  - no new secrets
- Observability impact:
  - attention operation, if added, should appear in broker audit
  - brief/operator behavior should remain visible through existing logs

## Rollback Plan

- revert the brief rendering changes
- remove the attention operation/tool if introduced
- restore the prior SOUL template guidance
- restart affected proof-host services

Because this slice is read-only and additive, rollback should not disturb the
existing owner runtime foundations from `WP-032` through `WP-034`.

## Notes / Discussion

- `[Codex] 2026-04-01T14:30:00Z` Drafted packet because Claude was unavailable. I intentionally tightened the earlier broader draft. The packet should prove operator usefulness through synthesis and attention routing, not expand into end-of-day scheduling, richer causal analytics, or write-path recommendation mechanics yet. Those are real follow-on opportunities, but they make the slice too wide for a first operator-loop packet.`
- `[Codex] 2026-04-01T14:30:00Z` Architectural stance: the operator facts themselves should remain deterministic and typed in TypeScript. The LLM can shape the response, prioritize, and explain, but it should not be the source of truth for which issues exist. That keeps the packet aligned with the repo’s trust-boundary doctrine and with the merchant trust concerns surfaced in the owner’s community research.`
- `[Owner] 2026-04-01T15:07:34Z` Approved. Begin implementation when ready.`
- `[Codex] 2026-04-01T16:51:12Z` M0-M3 implementation is materially in place. Added deterministic operator issue derivation in `extensions/shopify-assistant/src/operator.ts`, upgraded `extensions/shopify-assistant/src/brief.ts` to render an `Attention Now` operator brief, added the brokered `shopify.attention` seam through `services/domain-shopify/http-server.ts` -> `services/policy-broker/http-server.ts`, and wired the Hermes edge via `runtime/hermes/plugins/shopify_broker/broker_tools.py` plus SOUL guidance. Local validation passed: `npx vitest run extensions/shopify-assistant/src/operator.test.ts extensions/shopify-assistant/src/brief.test.ts services/domain-shopify/shopify-products.contract.test.ts services/domain-shopify/shopify-orders.contract.test.ts services/domain-shopify/shopify-attention.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`.`
- `[Codex] 2026-04-01T16:51:12Z` Proof-host deployment is updated on `142.93.157.121`: repo sync, owner runtime render, domain service restart, policy broker restart, workflow service restart, and Hermes plugin refresh all succeeded. The refreshed workflow output now delivers the operator-style daily brief with an `Attention Now` section, and non-interactive Hermes proof-host chat now uses `shopify_attention` for both `What needs attention?` and `How is the store doing?`. One real deployment bug surfaced and was fixed during this work: the Hermes plugin installer stored backups under `~/.hermes/plugins`, which caused duplicate plugin listings; `ops/hosts/hermes-proof/install-hermes-shopify-plugin.sh` now moves backups to `~/.hermes/plugin-backups` outside the scan path. Remaining packet gate before `review-requested`: live Telegram chat proof for the new operator surface.`
- `[Owner] 2026-04-01T16:53:00Z` Surface feedback after live Telegram use: the product still does not feel magical or agentic enough, and the store read surface is too narrow for normal owner questions.`
- `[Codex] 2026-04-01T17:02:00Z` Packet scope widened in place based on live-product feedback. WP-035 is no longer just an attention-brief packet; it now explicitly includes agentic multi-tool investigation for key intents plus at least one broader read-only drill-down path. The trust boundary stays the same: Hermes/OpenClaw remain the agentic surface, while all expanded store access remains brokered, deterministic, and read-only.`
- `[Codex] 2026-04-01T17:39:00Z` First widened-scope slice is implemented and live on the proof host. `shopify_orders` now supports a free-text Shopify order query plus line-item summaries, which creates the first real drill-down path for surfaced issues. Live Hermes proof-host checks now show: (1) `How is the store doing?` chaining `shopify_attention` + `shopify_orders` in one answer, and (2) `Show me #1001` returning a concrete order view with amount, customer, status, and item list. I also tightened the owner SOUL so the agent cannot treat memory as current evidence, cannot invent unsourced issues, cannot imply unavailable write actions, and must not mention sync/service status unless it actually called `shopify_status`. Validation after this slice: `npx vitest run services/domain-shopify/shopify-orders.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .` all passed.`
- `[Codex] 2026-04-01T18:35:00Z` Second widened-scope slice is implemented and deployed on the Hermes proof host. Added brokered `shopify_inventory` with a typed contract in `shared/contracts/shopify-inventory.ts`, domain and broker support in `services/domain-shopify/http-server.ts` and `services/policy-broker/http-server.ts`, Hermes tool wiring in `runtime/hermes/plugins/shopify_broker/broker_tools.py`, and owner-policy/runtime config support in `ops/hosts/hermes-proof/configure-owner-runtime.ps1` plus `runtime/hermes/SOUL.owner-template.md`. The operation is intentionally honest about two modes: snapshot-backed inventory watch when no query is supplied, and live Shopify inventory lookup when the owner asks about a specific product. Local validation passed with `npx vitest run services/domain-shopify/shopify-inventory.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts services/domain-shopify/shopify-attention.contract.test.ts services/domain-shopify/shopify-orders.contract.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`.`
- `[Codex] 2026-04-01T18:35:00Z` Proof-host deployment for the new inventory path is complete on `142.93.157.121`. After a full repo sync and service reinstall, direct broker proof succeeded: `shopify.inventory` through `127.0.0.1:8788` returned concrete live inventory rows for query `AgentPi` (`AgentPi Starter — 96 on hand`, `AgentPi Setup Service — 97 on hand`, etc.). This closes the next common read-only follow-up area for stock questions without adding a new trust boundary. Telegram/native-Hermes proof for the new tool is still pending because the packet remains open and the surface still needs more agentic feel.`
- `[Owner] 2026-04-01T22:50:00Z` Direction correction: the product should not be designed around one narrow tool per question or permission. Hermes/OpenClaw should be allowed to use much more of their agentic runtime strength, while the architecture still applies deterministic brokered guardrails at the boundary.`
- `[Codex] 2026-04-01T23:05:00Z` Packet doctrine updated in place to reflect the new direction. WP-035 now explicitly targets broader capability families plus a tiered Hermes runtime-power model instead of continued point-tool expansion. This keeps the "agentic at the surface, deterministic at the boundary" principle intact while acknowledging that the current surface remains too constrained and underuses Hermes. Durable architectural record for this shift is in `D016`.`
- `[Codex] 2026-04-02T00:16:00Z` First broad capability-family slice is implemented locally and deployed on the Hermes proof host: brokered `shopify.search`. This new read-only capability fans out across products, orders, and inventory from a single owner query, with typed contracts in `shared/contracts/shopify-search.ts`, domain aggregation in `services/domain-shopify/http-server.ts`, broker routing in `services/policy-broker/http-server.ts`, and Hermes tool exposure in `runtime/hermes/plugins/shopify_broker/broker_tools.py`. The intent is to move the surface one step away from "one question -> one tiny tool" and toward a smaller number of broader read primitives Hermes can combine.`
- `[Codex] 2026-04-02T00:16:00Z` Focused validation passed: `npx vitest run services/domain-shopify/shopify-search.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts services/domain-shopify/shopify-orders.contract.test.ts services/domain-shopify/shopify-inventory.contract.test.ts services/domain-shopify/shopify-products.contract.test.ts services/domain-shopify/shopify-attention.contract.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`. Live proof on `142.93.157.121` also succeeded directly through the broker: `shopify.search` for query `AgentPi` returned matched products, orders, and inventory in one response. Remaining product proof is live Telegram use through Ownerbot to judge whether the broader surface actually feels more agentic in conversation.`
- `[Claude Code] 2026-04-01T23:30:00Z` Owner and Claude Code aligned on the post-WP-035 program direction. Key agreements: (1) architecture stays locked, (2) surface philosophy changes from query bot to agentic operator, (3) continuity and voice come before capability breadth in sequencing, (4) the daily brief should become a proactive investigation output, (5) each runtime tier needs a threat model before shipping. Program shape recorded in `D017`. WP-035 should finish as the capability-family foundation with investigation and operator voice; the remaining Telegram proof gate still stands. Follow-on work starts with WP-036 (voice + brief + continuity), not broad read expansion.`
- `[Codex] 2026-04-02T01:36:20Z` Final WP-035 Telegram proof is complete on `142.93.157.121`. Live owner prompts now show the widened Hermes surface routing correctly: broad cross-store questions such as `What do you know about AgentPi across the store?` use fresh `shopify_search`; specific lookups such as `Search the store for #1001` route to `shopify_orders`; and product-opinion prompts such as `Tell me your thoughts about agentpi products` now force fresh brokered reads in the same turn instead of answering from stale session memory. The latest proof required both `shopify_products` and `shopify_orders` in one answer before commentary about buying patterns was allowed. Validation re-ran cleanly with `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `npx vitest run services/domain-shopify/shopify-search.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts services/domain-shopify/shopify-orders.contract.test.ts services/domain-shopify/shopify-inventory.contract.test.ts services/domain-shopify/shopify-products.contract.test.ts services/domain-shopify/shopify-attention.contract.test.ts`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`. Residual risk for review: the remaining gap is mostly tone calibration in broad summaries, not trust-boundary failure or stale-data behavior, so WP-035 is ready for reviewer assessment.`
- `[Claude Code] 2026-04-02T02:50:00Z` Review complete. R036 entered. Packet approved for close-out pending owner acceptance.`
- `[Owner] 2026-04-02T02:02:48Z` Close-out approved. WP-035 accepted for archive after R036 confirmed the widened Hermes surface, brokered capability-family shift, and the final fresh-read guardrails for catalog opinions.`
