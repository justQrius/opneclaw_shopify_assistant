# Current Work Packet

## Header

- Packet ID: `WP-036`
- Title: Operator Voice, Proactive Brief, And Cross-Session Continuity
- Status: done
- Gate: Phase C — operator product quality on the proven composite runtime
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: SOUL prompt iteration, brief eval scenarios, Hermes memory/session research
- Research/design support: `D016`, `D017`, `R035`, owner community intelligence (2026-03-30)
- Created: `2026-04-01T23:30:00Z`
- Updated: `2026-04-02T13:04:30Z`

## Problem

After WP-035, the brokered read surface is broad enough for common owner
questions (attention, orders, products, inventory, search). But the product
still does not feel like a business partner. Three specific gaps:

1. **No personality.** The SOUL template is ~20 negative constraints and ~4
   lines of response structure. There is no affirmative guidance for how
   Ownerbot opens a conversation, handles uncertainty, volunteers follow-ups,
   or presents its own voice. A well-constrained bot that sounds like a
   neutral API wrapper is not a partner.

2. **No continuity.** Ownerbot cannot reference what it told the owner
   yesterday. The SOUL rule "do not use memory or prior chat as current store
   evidence" is correct for store facts, but it also prevents the assistant
   from saying "Yesterday I flagged 3 aging orders — one shipped, two are
   still open." The partner feeling depends on this more than on covering more
   Shopify endpoints.

3. **The brief is a report, not an investigation.** The daily brief is the one
   proactive touchpoint — the place where Ownerbot does not wait to be asked.
   But it still reads like a formatted KPI dump. It should read like "I
   already checked everything, here's what you need to know, and here's what
   changed since yesterday."

These are not infrastructure gaps. They are product-surface gaps that can be
closed without new trust boundaries, new Shopify scopes, or new backend
services.

## User / Job To Be Done

The owner wants to open Telegram and feel like the assistant is already working:

- the brief reads like a colleague's morning check-in, not a dashboard export
- the brief references what it told the owner yesterday and what changed
- follow-up questions in chat feel continuous, not like a fresh cold start
- the assistant's voice is direct, competent, and recognizable — like a good
  COO, not a customer service chatbot
- when the assistant hits a capability gap, it says what it *can* do, not just
  what it can't
- the assistant volunteers the next useful follow-up instead of waiting for
  the owner to discover the next question

## Vision Link

- [research/05-full-product-vision.md](research/05-full-product-vision.md) —
  "The product is a personal AI that works for the store owner the way a great
  business partner would"
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](research/35-composite-runtime-architecture-hermes-plus-infrastructure.md) —
  surface capability model update
- `D016` — capability families and tiered runtime power
- `D017` — program shape and sequencing

## Hypothesis

If we give Ownerbot an affirmative operator voice, make the daily brief a
proactive investigation output with continuity, and enable cross-session
references to prior findings (while keeping store facts grounded in fresh
brokered reads), the owner will interact with Ownerbot as a daily operating
partner instead of a careful query interface. We can prove this without new
backend services, new trust boundaries, or new Shopify scopes.

## User Outcome / UX Constraint

- The morning brief should read like an operator colleague's check-in, not a
  template filled with numbers.
- The brief must include at least one reference to prior state ("yesterday I
  flagged X, here's the update") when relevant prior findings exist.
- Chat follow-ups after the brief should feel continuous — the assistant
  should know what it already told the owner without re-investigating from
  scratch.
- Ownerbot's voice should be recognizable: direct, competent, brief by
  default, explanatory when asked.
- When Ownerbot hits a capability gap, it should say what it can check instead
  of just "that capability is not wired yet."
- The assistant should volunteer the next useful follow-up at least once per
  multi-tool answer.
- Responses must still separate findings from recommendations and include
  evidence lines.

## Root Constraint / Invariant

- No new trust boundaries.
- No new Shopify scopes or mutations.
- No new backend services or Temporal workflows.
- Store facts in responses must still come from fresh brokered reads, not from
  memory or prior chat alone. The SOUL rule changes from "never use memory"
  to "use memory for context and continuity, use brokered reads for current
  store facts."
- Existing brokered tools must continue to work unchanged.
- The brief still runs through the existing Temporal refresh-and-brief
  workflow.

## Assumptions To Test

1. The Hermes memory/session system is sufficient for storing prior-brief
   findings in a way the assistant can reference in the next brief and in
   follow-up chat.
2. A SOUL template with affirmative personality guidance produces a
   recognizably better voice without weakening the safety constraints.
3. Brief continuity ("yesterday I flagged X") can be implemented by stashing
   the prior brief's issue queue in Hermes session state and referencing it
   during the next brief render.
4. A graceful capability-gap pattern ("I can't check that, but here's what I
   can tell you") makes the surface feel broader without adding new tools.
5. Volunteering follow-ups requires only SOUL guidance changes, not new tool
   registrations.
6. The brief-to-chat handoff can be improved by making the most recent brief's
   findings available in the chat session context.

## Smallest Learning Slice

Rewrite the SOUL template with affirmative operator personality, add prior-brief
stashing so the next brief and follow-up chat can reference yesterday's
findings, and improve the capability-gap pattern. If the owner says "this
feels like talking to a person who already knows my store," the packet
succeeds.

## Thin-Slice Scope

### M0 — Operator Voice And SOUL Personality

- Rewrite the SOUL template to add affirmative personality guidance:
  - how Ownerbot opens a conversation (direct, not greeting-heavy)
  - how Ownerbot handles uncertainty (redirect to what it can check)
  - how Ownerbot volunteers follow-ups
  - what Ownerbot's tone is (direct COO, not customer service)
  - how Ownerbot presents recommendations vs findings
- Keep all existing safety constraints intact.
- Add at least 3 "personality examples" to the SOUL showing target voice.

Prove:
- live Telegram responses sound recognizably different from the current
  neutral/safe pattern.
- the safety constraints (evidence lines, findings vs recommendations, no
  invented data) still hold.

### M1 — Graceful Capability-Gap Redirects

- Update the SOUL and/or broker error-surface pattern so that when the owner
  asks for something not yet wired, Ownerbot says what it *can* check instead
  of stopping at "that capability is not wired yet."
- Example: "I can't check customer details yet. But from order #1001, I can see
  the customer name is Jane Doe and the total was $142. Want me to look at the
  full order?"

Prove:
- at least 2 common capability-gap prompts (customers, analytics) produce a
  redirect instead of a dead end.

### M2 — Brief As Proactive Investigation Output

- Upgrade the brief rendering so it reads like the output of an investigation
  the assistant already ran, not a formatted data dump.
- The brief should:
  - open with a 1-line operator framing ("Quiet night. One thing to watch.")
  - present issues as investigated findings, not raw flags
  - end with a prepared next step, not just a list of numbers
  - include the evidence/freshness lines already added in WP-035 M1

Prove:
- the brief reads like a colleague's check-in when received in Telegram.
- the brief still contains accurate, evidence-backed content.

### M3 — Prior-Brief Stashing And Continuity References

- Implement a mechanism to stash the most recent brief's key findings (issue
  queue summary, top items surfaced) in a place the next brief and follow-up
  chat can reference. Candidates:
  - Hermes session/memory store
  - a small state file updated by the brief workflow
  - a lightweight broker-side last-brief summary
- Update the brief rendering to include at least one continuity reference when
  prior findings exist: "Yesterday I flagged X. Here's what changed."
- Update the SOUL to allow referencing prior findings for context/continuity
  while requiring fresh brokered reads for current store facts.

Prove:
- two consecutive briefs where the second references findings from the first.
- the continuity reference is factually accurate (matches the prior brief's
  actual findings, not hallucinated).

### M4 — Brief-To-Chat Handoff

- Make the most recent brief's findings available in the Ownerbot chat session
  so the owner can ask follow-ups without the assistant re-investigating from
  scratch.
- When the owner says "tell me more about that stock issue" after receiving a
  brief, Ownerbot should know which stock issue was flagged and drill into it
  directly.

Prove:
- an owner asks a follow-up on a brief-surfaced issue and gets a relevant
  drill-down without needing to restate the issue.

### M5 — Interaction Scenario Eval

- Define and run the 7 target interaction scenarios for this packet:
  1. Morning brief reads like a colleague check-in, not a KPI dump
  2. Brief references yesterday's findings when relevant
  3. Owner asks follow-up on a brief-surfaced issue — gets direct answer
  4. Owner asks about something not wired yet — gets redirect, not dead end
  5. Owner asks "how's the store doing?" — gets operator voice with evidence
  6. Multi-tool answer includes a volunteered next follow-up
  7. Two consecutive sessions feel continuous, not like cold starts
- Document results and any gaps that become follow-on work.

Prove:
- at least 5 of 7 scenarios pass on live Telegram.

## Out Of Scope

- New brokered capability families (metrics, changes, get) — those are WP-037
- Tiered runtime power (workspace/web research) — that is WP-038
- Approval-gated write actions — that is WP-039
- New Shopify scopes or mutations
- New backend services or Temporal workflows
- End-of-day second brief schedule
- Full conversation history UI or analytics

## Affected Areas

- Files:
  - `runtime/hermes/SOUL.owner-template.md` (primary target)
  - `extensions/shopify-assistant/src/brief.ts` (brief rendering upgrades)
  - `runtime/hermes/plugins/shopify_broker/broker_tools.py` (error surface)
  - Hermes session/memory config if stashing requires config changes
  - `ops/hosts/hermes-proof/configure-owner-runtime.ps1` if SOUL render
    changes
- Systems:
  - Hermes proof host
  - existing Temporal brief workflow
  - Hermes memory/session store
- Trust boundaries:
  - no new trust boundary
  - SOUL memory constraint relaxed from "never use memory" to "memory for
    context, brokered reads for current facts"

## References

### Internal

- `runtime/hermes/SOUL.owner-template.md`
- `extensions/shopify-assistant/src/brief.ts`
- `runtime/hermes/plugins/shopify_broker/broker_tools.py`
- `research/05-full-product-vision.md`
- `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
- `.handoff/DECISIONS.md` — D016, D017

### External

- Official docs:
  - Hermes Agent documentation for memory/session APIs
  - Hermes Agent documentation for persona/SOUL configuration
- Reference implementations / repos / examples:
  - none required for the first voice/continuity slice beyond Hermes' own runtime features
- Other supporting sources:
  - none

## Acceptance Criteria

- [x] The SOUL template includes affirmative personality guidance (tone, voice,
      conversation opening, uncertainty handling, follow-up volunteering).
- [x] The SOUL template still enforces all existing safety constraints.
- [x] Live Telegram responses sound recognizably different from the prior
      neutral pattern.
- [x] At least 2 capability-gap prompts produce a graceful redirect instead of
      a dead end.
- [x] The daily brief reads like an operator colleague's investigation
      check-in, not a formatted data dump.
- [x] The daily brief includes at least one continuity reference to prior
      findings when relevant.
- [x] The prior brief's key findings are stashed in a retrievable location for
      the next brief and for follow-up chat.
- [x] An owner can ask a follow-up on a brief-surfaced issue and get a relevant
      answer without restating the issue.
- [x] At least 5 of 7 defined interaction scenarios pass on live Telegram.
- [x] Store facts in responses still come from fresh brokered reads, not from
      memory alone.
- [x] No new trust boundaries, Shopify scopes, or backend services are
      introduced.
- [x] Existing brokered tools keep working unchanged.

## Tests And Evals

- Tests to add or update:
  - brief rendering tests for the upgraded investigation-style output
  - brief continuity tests (mock prior-brief state, verify reference appears)
  - SOUL template linting or structural checks if applicable
- Evals or scenarios to add or run:
  - the 7 interaction scenarios defined in M5
  - regression check: existing operator prompts still produce evidence-backed
    answers
  - capability-gap prompts: customers, analytics, discount codes
- Integration or boundary checks:
  - existing brokered tools still route correctly
  - Temporal daily brief still delivers correctly
  - memory/session stashing does not leak store secrets
- Manual smoke checks:
  - receive investigation-style brief in Telegram
  - ask follow-ups on brief-surfaced issues
  - check voice/tone in at least 5 natural conversation turns

## Deployment Impact

- Runtime or infrastructure impact:
  - Hermes restart for SOUL/persona changes
  - possible Hermes memory/session config update
  - no new services or hosts
- Config or secret impact:
  - no new secrets
  - possible owner-runtime config re-render for SOUL changes
- Observability impact:
  - brief stashing should be visible in Hermes logs
  - no new audit surface needed

## Rollback Plan

- Restore the prior SOUL template version.
- Remove brief-stashing mechanism if introduced.
- Restart Hermes with prior config.
- Because this packet changes voice and continuity, not data paths, rollback
  should not disrupt the existing brokered read surface from WP-035.

## Notes / Discussion

- `[Claude Code] 2026-04-01T23:30:00Z` Drafted packet based on the direction discussion between Owner and Claude Code. The core thesis is that continuity and voice deliver more "alive" feeling than additional read families. The packet intentionally does not add new brokered capability families — that is WP-037. The risk is that Hermes' memory/session system may not be straightforward to use for brief stashing; M3 should research this early and propose the simplest mechanism.`
- `[Owner] 2026-04-02T02:14:59Z` Approved. Begin implementation when ready.`
- `[Codex] 2026-04-02T02:31:09Z` M0-M2 first slice is materially in place. I rewrote `runtime/hermes/SOUL.owner-template.md` to add affirmative operator voice, direct opening habits, capability-gap redirects, and explicit examples while preserving the existing fresh-read and trust-boundary constraints. I also upgraded `extensions/shopify-assistant/src/brief.ts` so the proactive brief opens like an operator check-in rather than a KPI export, with the corresponding assertion update in `extensions/shopify-assistant/src/brief.test.ts`. Local validation passed with `npx vitest run extensions/shopify-assistant/src/brief.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`.`
- `[Codex] 2026-04-02T02:31:09Z` Proof-host deployment is updated on `142.93.157.121`. After repo sync, workflow-service reinstall, and owner-runtime re-render, the daily refresh/brief output now starts with the new operator framing (`Morning. I checked the latest store snapshot, open orders, and watched inventory...`). Direct Hermes proof-host prompts also show the intended surface shift: `How is the store doing?` uses stronger operator voice on top of the existing brokered reads, and the capability-gap probe `Show me customer details` now redirects to grounded follow-ups only (`orders` / `open order backlog`) instead of inventing unavailable customer fields. Residual gap still open inside this packet: continuity and brief-to-chat handoff are not implemented yet, and capability-gap behavior should stay under live regression attention as the SOUL evolves.`
- `[Codex] 2026-04-02T02:46:16Z` M3 continuity slice is materially in place. `extensions/shopify-assistant/src/brief.ts` now persists a small `brief-latest.json` summary under the existing shopify-assistant state directory and uses it on the next brief run to render a continuity line when the top issue is unchanged. Local rendering coverage was extended in `extensions/shopify-assistant/src/brief.test.ts`, and live proof on `142.93.157.121` succeeded after two consecutive durable refresh-and-brief runs: the second brief included `Yesterday I flagged the same top issue: 8 open orders are aging past 48h.`. This proves prior-brief continuity at the brief layer without adding a new service or new trust boundary. Remaining packet gap is M4 brief-to-chat handoff plus the full scenario eval.`
- `[Codex] 2026-04-02T03:26:30Z` M4 is materially in place. I added a typed `shopify.briefContext` seam through the existing domain service and policy broker (`shared/contracts/shopify-brief-context.ts`, `services/domain-shopify/http-server.ts`, `services/policy-broker/http-server.ts`) plus the matching Hermes tool `shopify_brief_context` in `runtime/hermes/plugins/shopify_broker/broker_tools.py`. The brief now persists the full issue objects in `brief-latest.json`, not just titles. After deploying to `142.93.157.121`, clearing the remote `tsx` cache, and rerunning the durable brief workflow, the proof host returned a structured latest-brief issue through the broker. Direct non-interactive Hermes proof then showed the intended handoff for `Tell me more about that issue`: Hermes first called `shopify_brief_context`, then refreshed current order facts with `shopify_orders`, then answered from the combined context. Local validation passed with `npx vitest run services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts extensions/shopify-assistant/src/brief.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .`. Remaining packet gap is the live Telegram follow-up proof and final M5 scenario tally.`
- `[Codex] 2026-04-02T03:36:40Z` Live Telegram follow-up proof is now in place and the packet is ready for review. The final owner follow-up `Show me the orders behind that` used the corrected continuity path on the real Hermes gateway: the policy audit at `/home/hermes/.policy-broker/audit/policy-2026-04-02.jsonl` shows `shopify.briefContext` followed by `shopify.orders` in the same Telegram session (`agent:main:telegram:dm:8370336410`), which is the intended M4 behavior. I also tightened the SOUL one last time so backlog follow-ups widen to the full open-order set instead of collapsing to a single named order. Scenario tally for M5 is good enough to pass the packet: 1) brief reads like operator check-in, pass; 2) brief references yesterday's findings, pass; 3) follow-up on brief-surfaced issue, pass; 4) capability-gap redirect, pass; 5) `how's the store doing?` operator voice + evidence, pass; 6) multi-tool answer with volunteered follow-up, pass; 7) two consecutive sessions feeling fully continuous is improved but still softer than ideal, so I would count the packet as `6/7` passes with the remaining softness feeding directly into `WP-037`/`WP-038` rather than blocking close-out.`
- `[OpenCode] 2026-04-02T13:03:59Z` Review-only pass completed. Outcome: approve-with-follow-up, not blocked. Verified the operator-voice SOUL rules, `brief-latest.json` continuity persistence, and the end-to-end `shopify.briefContext` seam from contract -> domain -> broker -> Hermes plugin. Re-ran `vitest` (`24/24`), Hermes Python tests (`27`), `audit_repo.py`, and `check_packet_scope.py`; all passed. Residual softness on broader continuity feel is accepted as follow-on work rather than a blocker.`
- `[Owner] 2026-04-02T13:04:30Z` Close-out approved. WP-036 accepted for archive after reviewer approval confirmed the proactive brief, cross-session continuity slice, and brokered brief-to-chat handoff.`
