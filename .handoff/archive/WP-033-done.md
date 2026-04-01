# WP-033 — Hermes Native Brokered Shopify Integration

## Header

- Packet ID: `WP-033`
- Title: Hermes Native Brokered Shopify Integration
- Status: done
- Gate: Phase C — composite runtime continuation; requires WP-032 proof host and services running
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: Hermes plugin API investigation, MCP feasibility spike, or Temporal schedule research
- Research/design support: `research/35` (composite architecture, Phase 1 integration), `D014`, `D015`, `R030` items 1–2
- Created: `2026-03-31T20:00:00Z`
- Updated: `2026-04-01T00:36:47Z`
- Review: `R032`

## Problem

WP-032 proved the composite architecture end to end, but the owner must
currently invoke standalone Python CLI scripts (`shopify_status_client.py`,
`shopify_sync_client.py`) outside the conversation to trigger Shopify
operations. The Hermes LLM cannot call Shopify tools during normal chat — it
has no registered tools that route through the policy broker. This means the
"magical assistant" promise from the product vision is broken: the owner has to
leave Telegram, SSH into the host, and run a script. The assistant should be
able to do this itself when asked.

## User / Job To Be Done

The owner wants to ask the assistant natural-language questions about their
Shopify store and trigger operational workflows — all within the same Telegram
conversation. Examples:

- "How is my store doing?" → assistant calls `shopify.status` through the broker, returns the answer
- "Sync my store and brief me" → assistant calls `shopify.syncNow` through the broker, workflow runs, brief is delivered back
- The daily refresh-and-brief should run automatically on a schedule without manual triggering

## Vision Link

This packet advances **Phase 1** from `research/35`: "Policy broker via Hermes
hooks." Specifically:

- Hermes tools registered natively so the LLM can call them during conversation
- Every tool call mediated through the existing policy broker on `:8788`
- Cron-triggered durable workflow via Temporal Schedule (research/35 Phase 2 overlap, but the infrastructure already exists from WP-032)
- The product doctrine rule "agentic at the surface, deterministic at the boundary" becomes real at conversation level, not just at script level

## Hypothesis

If we register Shopify tools in Hermes' native tool registry with handlers
that call the existing policy broker, and add a Temporal Schedule for the daily
`refresh-and-brief` workflow, then the owner will have an assistant that can
answer store questions and deliver daily briefs without leaving Telegram —
making the composite runtime a daily-use product, not a proof-of-concept.

## User Outcome / UX Constraint

- The owner sends "how is my store doing?" in Telegram → the assistant replies
  with the store status within the same conversation turn
- The owner sends "sync and brief me" → the assistant acknowledges the workflow
  submission and delivers the brief when it completes
- Every morning at a configured time, the daily brief arrives in Telegram
  without any manual trigger
- The assistant must not expose raw HTTP errors, workflow IDs, or infrastructure
  details to the owner in normal conversation

## Root Constraint / Invariant

- **Policy broker mediation is mandatory.** No Shopify tool call may bypass the
  broker on `:8788`. The broker is the trust boundary (D014).
- **Zero business logic in Python.** The Hermes tool handlers are HTTP clients
  to the broker. All Shopify domain logic stays in the existing TypeScript
  services.
- **Existing service contracts are the interface.** The tool handlers must use
  the same `/v1/policy/execute` request format that the standalone clients use
  today. No new broker endpoints.
- **Rollback path preserved.** The rollback to OpenClaw (D015) must remain
  viable. Nothing in this packet may change the frozen OpenClaw baseline.

## Assumptions To Test

1. Hermes' `tools/registry.py` is a stable-enough API to register custom tools
   that the LLM can call during conversation.
2. An async Python HTTP handler can call the policy broker on localhost and
   return results within acceptable Telegram response latency (~5s for reads,
   async delivery for workflows).
3. Temporal Schedules can trigger the existing `ownerRefreshAndBriefWorkflow`
   with a cron expression, using the same worker and task queue from WP-032.
4. The SOUL persona template can instruct the LLM to prefer registered tools
   over generic responses when the owner asks about their store.

## Smallest Learning Slice

Register one Hermes tool (`shopify.status`) that calls the policy broker and
returns the store status to the LLM. If this works in a live Telegram
conversation, the architecture is proven and the remaining tools and cron are
mechanical extensions.

## Thin-Slice Scope

### M0 — Hermes tool registration proof

- Create a Python tool module under `runtime/hermes/tools/` (or the Hermes
  plugin/skill path that the proof host uses) that registers `shopify_status`
  with the Hermes tool registry
- Handler: async HTTP POST to `http://127.0.0.1:8788/v1/policy/execute` with
  `operation: "shopify.status"` and actor metadata from the conversation context
- Parse the broker response, extract `result.text`, return it as the tool result
- Prove: owner asks "how is my store?" in Telegram → LLM calls the tool →
  store status appears in the conversation

### M1 — Sync-and-brief tool with workflow awareness

- Register `shopify_sync` tool with the same broker-mediated pattern
- Handler sends `operation: "shopify.syncNow"` to the broker, receives
  `decision: "pending"` with `workflowId`
- Return a user-friendly acknowledgment to the LLM ("Sync started, I'll
  deliver the brief when it's ready")
- The workflow's own notification activity already delivers the brief to
  Telegram — the tool does not need to poll
- Prove: owner asks "sync my store" → tool fires → workflow runs → brief
  arrives in Telegram

### M2 — Cron-triggered daily brief via Temporal Schedule

- Create a Temporal Schedule that runs `ownerRefreshAndBriefWorkflow` on a
  cron expression (e.g., `0 8 * * *` in the owner's timezone)
- Use the same Temporal worker and task queue from WP-032
- The schedule must use `triggeredBy: "cron"` in the workflow input
- Add a deployment script or extend `install-workflow-service.sh` to register
  the schedule
- Prove: schedule fires at the configured time → workflow completes → brief
  delivered to Telegram

### M3 — Persona and error handling polish

- Update `SOUL.owner-template.md` to reference the available Shopify tools so
  the LLM knows to use them when the owner asks about their store
- Ensure error paths return human-readable messages, not raw HTTP errors or
  JSON dumps
- Test the deny path: if the broker denies an operation, the assistant should
  say something like "I can't do that right now" instead of showing a stack trace
- Prove: conversation feels natural; errors are graceful

## Out Of Scope

- New broker operations beyond `shopify.status` and `shopify.syncNow` (the
  existing two proven operations)
- `shopify.query` (NL query router) integration — future packet once the
  pattern is proven
- PydanticAI typed tool contracts (research/35 mentions this but it's additive)
- Temporal production mode (dev server is sufficient for owner-only use)
- Audit retention/rotation (identified in R030 item 3 — separate packet)
- SSH fingerprint pinning (R030 item 5 — ops hygiene, not integration work)
- External-store or multi-tenant tool access (WP-029/WP-030 remain paused)

## Affected Areas

- Files:
  - `runtime/hermes/tools/` (new — Hermes tool modules for Shopify)
  - `runtime/hermes/SOUL.owner-template.md` (updated — tool references)
  - `runtime/hermes/config.owner-template.yaml` (possibly updated — tool config)
  - `ops/hosts/hermes-proof/install-workflow-service.sh` (updated — Temporal Schedule registration)
  - `ops/hosts/hermes-proof/configure-owner-runtime.ps1` (possibly updated — tool deployment)
- Systems:
  - Hermes gateway on proof host (picks up new tool registration)
  - Temporal on proof host (new Schedule object)
- Trust boundaries:
  - No new trust boundaries. All calls go through existing policy broker on `:8788`

## References

### Internal

- `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md` — Phase 1 integration plan, Option A (hooks) vs Option B (external service)
- `D014` — Hermes is primary runtime, OpenClaw frozen
- `D015` — separate hosts, rollback path preserved
- `R030` items 1–2 — "wire Hermes tool calls through the broker natively" and "cron-triggered refresh-and-brief"
- `services/policy-broker/http-server.ts` — existing broker, no changes needed
- `shared/contracts/policy-broker.ts` — `PolicyExecuteRequest`/`PolicyExecuteResponse` contract
- `runtime/hermes/shopify_status_client.py` — reference implementation for broker call pattern
- `runtime/hermes/shopify_sync_client.py` — reference implementation for workflow submission pattern

### External

- Official docs:
  - Temporal Schedule API — https://docs.temporal.io/workflows#schedule
- Reference implementations / repos / examples:
  - Hermes `tools/registry.py` — tool registration API (in `tmp/runtime-research/repos/runtimes/hermes-agent/`)
  - Hermes `tools/mcp_tool.py` — MCP integration reference (alternative approach if registry is insufficient)
- Other supporting sources:
  - Temporal Schedule documentation — for M2 cron setup

## Acceptance Criteria

- [x] A Hermes tool `shopify_status` is registered and visible to the LLM during conversation
- [x] Owner asks a store question in Telegram → LLM calls the tool → broker mediates → store status returned in conversation
- [x] A Hermes tool `shopify_sync` is registered and visible to the LLM
- [x] Owner asks to sync in Telegram → LLM calls the tool → broker returns `pending` → workflow runs → brief delivered
- [x] Tool handlers use the same `/v1/policy/execute` request format as the existing Python clients
- [x] All tool calls appear in the broker's JSONL audit trail
- [x] Policy deny decisions produce a graceful user-facing message, not a raw error
- [x] A Temporal Schedule is registered for the daily `refresh-and-brief` workflow
- [x] The schedule fires at the configured time and the workflow completes with Telegram delivery
- [x] The SOUL persona instructs the LLM to use Shopify tools when the owner asks about their store
- [x] No new business logic in Python — handlers are HTTP clients only
- [x] Rollback to OpenClaw (stop Hermes host, restart hardened host) remains viable

## Tests And Evals

- Tests to add or update:
  - Unit test for the Python tool handler HTTP client logic (mock broker responses)
  - Verify tool schema matches the OpenAI function-calling format expected by Hermes
- Evals or scenarios to add or run:
  - Conversation eval: "how is my store doing?" → tool called → status returned
  - Conversation eval: "sync my store" → tool called → acknowledgment returned → brief delivered
  - Conversation eval: "delete my store" → tool not found or broker deny → graceful refusal
- Integration or boundary checks:
  - Tool handler → broker → domain service chain end to end on proof host
  - Temporal Schedule → workflow → Telegram delivery chain
- Manual smoke checks:
  - Live Telegram conversation with tool-calling flow
  - Schedule fires at configured time (may need short interval for testing)
  - Restart `hermes-gateway` → tools still registered

## Deployment Impact

- Runtime or infrastructure impact:
  - New Python tool module(s) loaded by Hermes at startup
  - New Temporal Schedule object in the dev server
  - No new services or ports — uses existing broker (`:8788`) and workflow service (`:8789`)
- Config or secret impact:
  - Tool handlers need `POLICY_BROKER_URL` and `POLICY_BROKER_DEFAULT_SUBJECT` (already in `.env`)
  - Temporal Schedule needs timezone and cron expression (add to config or script)
- Observability impact:
  - Tool calls now appear in broker audit trail (already exists)
  - Temporal Schedule runs appear in Temporal UI on `:8233`

## Rollback Plan

1. Remove or disable the Hermes tool module(s) → Hermes restarts without Shopify tools → assistant reverts to no-tool-call behavior
2. Delete the Temporal Schedule → daily brief stops firing → manual trigger via `shopify_sync_client.py --wait` remains available
3. Full rollback to OpenClaw: stop Hermes host services, restart hardened host (D015 rollback — unchanged from WP-032)

## Notes / Discussion

- `[Claude Code] 2026-03-31T20:00:00Z` Drafted packet. Key architectural question for Codex: does Hermes' tool registry support adding tools from a file path outside the Hermes install directory (e.g., from `/srv/openclaw_assistant_business/runtime/hermes/tools/`)? If not, the tool module may need to live inside `~/.hermes/tools/` or use Hermes' plugin system instead of direct registry import. The standalone Python clients in `runtime/hermes/` already have the exact HTTP client logic needed — the tool handlers are largely wrappers that register with the registry and adapt the response format.
- `[Claude Code] 2026-03-31T20:00:00Z` M2 note: Temporal Schedules are a first-class Temporal feature (not Hermes cron). The schedule is created via the Temporal CLI or SDK, not via Hermes' file-based cron system. This is intentional — durable workflow scheduling should be owned by Temporal, not by the assistant runtime (per research/35 Phase 2).
- `[Claude Code] 2026-03-31T20:00:00Z` Alternative approach for tool registration: if Hermes' registry API is too coupled to its internal import chain, an MCP server is the fallback. A lightweight MCP stdio server that wraps the broker call pattern would expose tools to Hermes via the `mcp_servers` config in `config.yaml`. This is slightly heavier but fully decoupled from Hermes internals. Codex should evaluate both paths during M0 and pick the one that's more maintainable.
- `[Codex] 2026-03-31T22:18:57Z` Feasibility pass: packet is implementable if it fails fast on two concrete risks before broader buildout: (1) how Hermes loads custom tools on the proof host, and (2) how Telegram conversation context maps into broker actor metadata (`runtime=hermes`, `channel=telegram`, `subject=<owner-chat-id>`). Recommendation: treat direct Hermes tool registration as the primary path for M0 because it is the smallest reversible slice and matches the packet goal of closing the last-mile product gap. Keep MCP as an explicit fallback only if direct registration cannot load repo-owned tool modules cleanly on the host within the first milestone. Do not try to build and maintain both paths in the same packet.`
- `[Codex] 2026-03-31T22:18:57Z` Scope tightening for safe execution: M0 should prove one read-only tool (`shopify_status`) in a real Telegram conversation before any schedule work. M1 can add `shopify_sync` using the existing broker `pending` handoff. M2 should prove Temporal Schedule with a short test interval first, then switch to the owner's intended daily cron once delivery is verified. M3 is appropriate for persona/error polish only after the native tool path is proven. This keeps the packet aligned with D014: runtime adapter work only, zero new business logic in Python, no new services, and no expansion into general Hermes platform exploration.`
- `[Owner] 2026-03-31T22:23:53Z` Approved. Begin implementation.`
- `[Codex] 2026-03-31T22:23:53Z` Starting implementation. First slice is Hermes-native tool registration via the upstream Hermes plugin system rather than patching Hermes core module imports. This keeps the adapter repo-owned and reversible while preserving the in-chain broker boundary. The first technical risk to close is extracting stable actor metadata from Telegram conversation context so broker policy decisions and audit records remain meaningful.`
- `[Codex] 2026-03-31T23:55:22Z` Implementation complete through M3. M0/M1 were closed by the repo-owned Hermes plugin at `runtime/hermes/plugins/shopify_broker/`, which registers `shopify_status` and `shopify_sync` as thin HTTP clients to the broker on `:8788`; no Shopify business logic moved into Python. Live owner-chat proof on the Hermes host showed `shopify_status` and `shopify_sync` being invoked during normal Telegram conversation rather than via manual SSH scripts.`
- `[Codex] 2026-03-31T23:55:22Z` M2 was closed with the Temporal schedule installers in `ops/hosts/hermes-proof/install-refresh-schedule.sh` and `.ps1`. A one-minute proof schedule fired `ownerRefreshAndBriefWorkflow`, after which the steady daily schedule was installed for the owner timezone. M3 was closed by tightening the Telegram tool surface to `clarify`, `shopify`, and `tts`, and by updating `runtime/hermes/SOUL.owner-template.md` so unsupported Shopify asks fail plainly instead of falling back to terminal/file inspection.`
- `[Codex] 2026-03-31T23:55:22Z` Validation for review: `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"` passed (`6` tests); `python scripts/audit_repo.py .` passed; `python scripts/check_packet_scope.py .` passed. Packet is ready for Claude review.`
- `[Claude Code] 2026-03-31T23:58:00Z` Review complete. R032 entered. Status set to done.`
- `[Owner] 2026-04-01T00:36:47Z` Close-out approved. `WP-033` accepted for archive after `R032` confirmed the native Hermes brokered tool path and the remaining product gap was reduced to capability breadth rather than runtime wiring.`
