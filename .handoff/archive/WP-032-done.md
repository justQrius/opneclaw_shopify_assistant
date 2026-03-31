# Current Work Packet

## Header

- Packet ID: `WP-032`
- Title: Hermes Composite Runtime Foundation And First Owner Durable Flow
- Status: done
- Gate: Phase C — owner-first composite runtime proof before Shopify distribution resumes
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: isolated Hermes setup validation, Temporal deployment proof, or Hermes API investigation
- Research/design support: `research/33`, `research/34`, `research/35`, `D014`, `D015`
- Created: `2026-03-30T23:47:27Z`
- Updated: `2026-03-31T19:34:39Z`

## Problem

The repo has converged on a composite architecture where Hermes should own the
product surface and new runtime-neutral layers should own policy, durable
execution, and typed contracts. That direction is now locked by `D014`, and
`D015` further locks the deployment shape: Hermes proof work must run on a
dedicated host, separate from the existing hardened OpenClaw host. The project
does not yet have a deployed, owner-usable Hermes product on that dedicated
proof host that proves the composite model end to end.

## User / Job To Be Done

The owner needs a real personal product running on a dedicated cloud instance
that can
be used daily through the assistant surface, not another runtime comparison
memo. The immediate job is to prove that Hermes can become the primary runtime
surface while runtime-neutral layers mediate authority and durable execution for
the existing owner store workflow.

## Vision Link

This packet serves the product doctrine rule "agentic at the product surface,
deterministic at the trust boundary" and the reference architecture in
`research/22` by proving:

- Hermes as the replaceable surface/runtime layer
- typed service boundaries instead of runtime-owned business logic
- Temporal-owned durable execution for a real owner workflow
- OpenClaw frozen as reference / rollback, not as the mainline path

## Hypothesis

If we deploy Hermes on the cloud host as the owner-facing runtime, mediate its
first tool set through a policy layer, expose existing Shopify capability
through typed runtime-neutral contracts, and move one owner-critical workflow
into Temporal, then we will have a materially better end-to-end product proof
than continuing runtime comparisons or resuming Shopify distribution work now.

## User Outcome / UX Constraint

The owner should be able to use Hermes over Telegram on the dedicated proof host and
successfully trigger the first named durable owner flow end to end with visible
progress and a final result delivered back through the assistant surface.

The UX constraint is that the system must still feel like one coherent personal
assistant, not a pile of backend services. Read-only interactions should remain
fast, and long-running work should surface pending/progress/completion clearly.

## Root Constraint / Invariant

The runtime surface must not own final authority for durable or side-effectful
work. All new layers in this packet must be runtime-neutral by design and must
not duplicate Shopify business logic across Hermes and OpenClaw.

Additional invariants:

- Hermes is the primary runtime for this packet
- OpenClaw remains frozen reference / rollback only
- Hermes and OpenClaw do not share a host during this packet
- no public Shopify distribution work resumes in this packet
- no parallel full implementation is created for OpenClaw

## Assumptions To Test

- A dedicated Hermes proof host can be provisioned quickly without changing the
  rollback role of the current hardened OpenClaw host.
- Hermes is stable enough on the dedicated proof host to act as the owner-facing
  runtime surface.
- Hermes plugin hooks are sufficient for first-slice tool mediation and audit.
- Existing Shopify capability can be exposed through typed contracts without
  porting all domain logic into Hermes-specific Python code.
- A host-safe Temporal proof shape exists on the dedicated Hermes host without
  destabilizing the frozen rollback host.
- One owner-first durable flow is enough to evaluate whether the composite
  architecture is actually a better product, not just a cleaner diagram.

## Smallest Learning Slice

Deploy one owner-facing Hermes runtime on a dedicated proof host, wire one narrow
runtime-neutral contract seam for store-aware capability, mediate that seam
through first-slice policy checks and audit logging, and move one meaningful
owner flow into Temporal:

`owner request -> Hermes -> policy mediation -> typed boundary -> Temporal workflow -> result back to Hermes/Telegram`

The named first owner flow for this packet is:

`owner refresh-and-brief`

Definition:
- owner requests a manual refresh from Telegram
- the system refreshes owner store data through the existing Shopify domain path
- the system produces an updated owner brief / completion summary
- Hermes delivers progress + completion back to Telegram

## Thin-Slice Scope

1. Provision a dedicated Hermes proof host sized for Hermes, a Temporal-compatible
   proof deployment, and the localhost HTTP JSON boundary service.
2. Stand up Hermes as the owner runtime on that proof host with the owner-facing
   Telegram surface, persona, and safe migrated context.
3. Stop the current hardened OpenClaw host services cleanly while keeping the
   host/droplet intact as the rollback target, and document exact stop/restart
   commands.
4. Preserve OpenClaw as a restorable baseline, but do not add new feature work
   there.
5. Decide the first runtime-neutral TypeScript/Python boundary before broader
   feature work. Packet default:
   Hermes Python plugin -> localhost HTTP JSON service -> existing TypeScript
   Shopify/domain logic deployed onto the Hermes proof host. No full Python
   port, no cross-host OpenClaw calls, and no MCP adapter in this packet unless
   the HTTP seam fails quickly.
6. Implement a first policy mediation layer around the initial Hermes tool set:
   allow/deny rules, write gating, and structured audit events.
7. Define typed runtime-neutral contracts for the first owner-facing domain seam
   using Pydantic models or an equivalent typed boundary.
8. Confirm proof-host resource headroom and choose the Temporal proof shape before
   integrating the first durable flow.
9. Extract the named owner flow into Temporal:
   `owner refresh-and-brief` with progress, retry, and completion delivery back
   through Hermes.
10. Prove the full end-to-end path on the dedicated proof host against the owner
   store and delivery channel.
11. Document rollback and operational runbooks for the composite stack.

## Execution Milestones

1. `M0 — Proof host viability`
   - choose provider and size for the dedicated Hermes proof host
   - provision the host and confirm Hermes runtime prerequisites there
   - measure CPU / memory / disk headroom
   - choose the Temporal proof mode for that host
   - record exact stop/restart commands for the current hardened rollback host
2. `M1 — Hermes owner surface`
   - deploy Hermes on the dedicated proof host
   - prove owner Telegram surface and safe migrated context
3. `M2 — Runtime-neutral seam`
   - stand up the first localhost HTTP JSON boundary from Hermes into
     TypeScript domain logic deployed on the proof host
   - prove one read-only path through the seam before durable flow work
4. `M3 — Policy mediation + audit`
   - gate the initial Hermes tool set through allow/deny/write mediation
   - record structured audit events for decisions
5. `M4 — Durable owner flow`
   - wire `owner refresh-and-brief` through Temporal
   - prove progress/completion behavior end to end
6. `M5 — Rollback and operator proof`
   - document and exercise rollback to OpenClaw baseline once

## Out Of Scope

- public Shopify app review, submission, or distribution work (`WP-029`, `WP-030`)
- non-owner merchant onboarding or unrelated-store proof
- full control-plane service build
- full multi-tenant policy service separation
- broad OpenClaw/Hermes feature parity
- porting the entire Shopify assistant codebase into Hermes-native Python
- MCP as the first TS/Python bridge for this packet
- adopting LangGraph as a framework dependency
- replacing every cron/webhook path in one packet

## Affected Areas

- Files:
  - `.handoff/CURRENT.md`
  - `.handoff/BACKLOG.md`
  - `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
  - `docs/operations/remote-host.md`
  - new Hermes runtime / plugin surface files
  - new typed contract / broker boundary files
  - new Temporal workflow files
  - selected `extensions/shopify-assistant/` extraction points if a runtime-neutral seam is needed
  - `docs/operations/` composite-runtime deployment and rollback docs
- Systems:
  - dedicated Hermes proof host runtime layout
  - Hermes runtime and Telegram gateway on the proof host
  - localhost HTTP JSON boundary between Hermes and TypeScript domain logic
  - OpenClaw hardened host paused as rollback path
  - Temporal-compatible single-node proof deployment
  - owner Shopify store integration path
- Trust boundaries:
  - assistant runtime surface vs policy mediation
  - policy mediation vs typed domain/workflow boundary
  - Temporal durable execution vs direct runtime-owned side effects

## References

### Internal

- Relevant `research/` docs:
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
  - `research/33-hermes-agent-runtime-evaluation.md`
  - `research/34-langchain-langgraph-deep-agents-evaluation.md`
  - `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
- Relevant `docs/engineering/` docs:
  - `docs/engineering/01-product-doctrine.md`
  - `docs/engineering/02-engineering-doctrine.md`
  - `docs/engineering/10-development-loop.md`
  - `docs/engineering/15-implementation-development-principles.md`
- Relevant local code:
  - `extensions/shopify-assistant/`
  - `ops/onboarding/`
  - `ops/provision.ps1`
  - `docs/operations/remote-host.md`

### External

- Official docs:
  - Hermes Agent plugin and security docs
  - Temporal workflows, activities, signals, schedules, and deployment docs
  - PydanticAI tool, structured output, and durable execution docs
- Reference implementations / repos / examples:
  - `NousResearch/hermes-agent`
  - `temporalio` official examples
  - `pydantic/pydantic-ai` official examples
- Other supporting sources:
  - none required beyond official docs for this packet

## Acceptance Criteria

- [x] Hermes is deployed on the cloud host as the owner-facing runtime with the
- [x] A dedicated Hermes proof host is provisioned and documented for this packet.
- [x] Hermes is deployed on the dedicated proof host as the owner-facing runtime
      with the owner Telegram surface working.
- [x] OpenClaw remains available as a frozen reference / rollback path with no
      required feature changes for this packet to function.
- [x] The current hardened OpenClaw host is stopped cleanly and can be restarted
      with documented commands as the rollback path.
- [x] A first policy mediation layer intercepts the initial Hermes tool set and
      records structured audit events for allow/deny/pending decisions.
- [x] The first runtime-neutral typed contract seam is in place and is not owned
      by Hermes-specific business logic.
- [x] The TS/Python boundary strategy is implemented early and explicitly as the
      packet default: Hermes Python plugin -> localhost HTTP JSON -> existing
      TypeScript domain logic deployed on the Hermes proof host.
- [x] Proof-host resource headroom is measured and recorded before downstream
      buildout, and the chosen Temporal proof mode is justified against that
      measurement.
- [x] A Temporal-compatible proof deployment runs on the Hermes proof host
      without destabilizing the rollback host.
- [x] The named owner flow `owner refresh-and-brief` completes end to end:
      owner request -> policy mediation -> Temporal workflow -> owner result back
      to Telegram through Hermes.
- [x] The chosen owner flow uses the real owner store / data path, not a fake or
      mocked product proof.
- [x] Deployment and rollback steps are documented well enough to restore the
      prior OpenClaw owner baseline if Hermes or Temporal fails.
- [x] No Shopify public-distribution work is reintroduced inside this packet.

## Tests And Evals

- Tests to add or update:
  - proof-host viability / resource-check script or documented measurement command set
  - unit tests for policy allow/deny/write-gating logic
  - unit tests for typed contract validation
  - boundary tests for Hermes -> HTTP JSON -> TypeScript domain handoff
  - workflow tests for the first Temporal-backed owner flow
  - contract/integration tests for the Hermes-to-boundary handoff
- Evals or scenarios to add or run:
  - owner asks for the first durable flow through Telegram and receives
    correct progress/completion behavior
  - owner read-only request path remains fast and non-blocking
  - denied / gated tool requests produce clear assistant feedback
- Integration or boundary checks:
  - Hermes runtime can call the policy layer on the proof host
  - Hermes runtime can call the localhost HTTP JSON boundary on the proof host
  - Temporal can start, persist, resume, and complete the first owner flow
  - the runtime-neutral contract seam can be called without importing Hermes internals
  - OpenClaw rollback path remains intact after composite deployment
- Manual smoke checks:
  - send owner Telegram messages to Hermes on the proof host
  - trigger the first durable flow against the real owner store
  - confirm audit events and Temporal run visibility
  - stop proof-host composite services and restore the OpenClaw owner path once as rollback proof

## Deployment Impact

- Runtime or infrastructure impact:
  - adds a dedicated Hermes proof host as the primary cloud runtime
  - adds a Temporal-compatible proof deployment on that host
  - adds at least one new runtime-neutral service/boundary component
- Config or secret impact:
  - Hermes runtime/provider secrets
  - Telegram gateway config for Hermes
  - Temporal deployment config
  - typed boundary/service config if introduced
- Observability impact:
  - first structured audit log for runtime mediation
  - Temporal workflow visibility
  - minimum viable runtime and workflow logs must be documented from day one

## Rollback Plan

If the packet fails, stop the Hermes proof-host services, restart the hardened
OpenClaw host services, and revert owner traffic to the documented OpenClaw
baseline. Because the rollback host stays intact rather than removed, rollback
should be a host/service cutback, not a code reconstruction exercise.

The packet must document:

- how to stop Hermes cleanly
- how to stop Temporal cleanly
- how to stop the current hardened OpenClaw host cleanly for proof mode
- how to restart the hardened OpenClaw host cleanly for rollback mode
- what config/env files switch the active owner runtime
- how to prove OpenClaw owner delivery and status still work after rollback

## Notes / Discussion

- `[Owner] 2026-03-30T23:47:27Z Direction set by D014: Hermes is the primary runtime, OpenClaw is frozen reference/rollback, and Shopify distribution work is paused until the composite architecture is proven end to end as a personal product.`
- `[Owner] 2026-03-31T00:28:12Z Approve WP-032 for execution as the active packet.`
- `[Owner] 2026-03-31T00:45:55Z D015 direction: provision a dedicated Hermes proof host, stop the current hardened OpenClaw host cleanly but keep it intact as rollback, and validate the TS/Python seam entirely on the Hermes host rather than by calling into a live OpenClaw host.`
- `[Codex] 2026-03-31T00:49:48Z WP-032 execution started. Packet status moved to \`in-progress\`. Starting with dedicated-host provisioning on DigitalOcean (target shape: 4 vCPU / 8 GiB) and host-separation groundwork before Hermes runtime setup.`
- `[Codex] 2026-03-30T23:47:27Z This first packet is intentionally owner-first, not merchant-distribution-first. The narrow proof is one real durable owner flow on the cloud host, because that is the smallest slice that can validate the composite model as a product rather than as architecture research.`
- `[Codex] 2026-03-31T00:24:51Z Feasibility pass outcome: the packet is implementable if it fails fast on host/Hermes stability, names the first owner flow as \`owner refresh-and-brief\`, locks the first TS/Python seam to localhost HTTP JSON into existing TypeScript domain logic, and treats \`temporalite\` or the lightest Temporal-compatible single-node mode as the default proof path unless host headroom clearly supports something heavier.`
- `[Codex] 2026-03-31T00:37:11Z M0 host viability check is now codified in \`ops/hermes/check-host-viability.sh\` and \`ops/hermes/check-host-viability.ps1\`. Live hardened-host result: FAIL as currently provisioned. Measured headroom was 2 vCPU / 3.8 GiB total RAM / ~1.1 GiB available / 0 swap / 64 GiB free disk, with five live containers and the two paused non-owner OpenClaw tenants consuming ~1.76 GiB combined. Packet can continue only after a host-capacity decision: either free capacity on the current host or move Hermes proof work onto a larger/cleaner host.` 
- `[Codex] 2026-03-31T00:45:55Z D015 changes the packet materially: M0 is now dedicated-host provisioning rather than capacity freeing on the current host. The first HTTP JSON boundary must run locally on the Hermes host with TypeScript domain code deployed there too, and rollback simplifies to host-level cutover: stop proof host, restart hardened OpenClaw host.` 
- `[Codex] 2026-03-31T01:17:00Z Dedicated proof host provisioned on DigitalOcean: droplet \`561957994\`, host \`hermes-proof-wp032\`, public IP \`142.93.157.121\`. The provisioning wrapper now retries without tags when the account token lacks \`tag:create\`, and the host wrappers now upload shell scripts over \`scp\` before execution to avoid the CRLF pipeline drift already documented in the bridge-host history.`
- `[Codex] 2026-03-31T01:17:00Z M0 foundation state on the proof host: Docker Engine + Compose installed, dedicated \`hermes\` user created, Hermes installed and verified as \`Hermes Agent v0.6.0 (2026.3.30)\`, and the repo working tree synced to \`/srv/openclaw_assistant_business\`. Measured fresh-host headroom is 4 CPU cores / ~7.4 GiB available RAM / ~153 GiB free disk. Chosen Temporal proof mode for WP-032 is the official single-node dev server shape (\`temporal server start-dev\`) rather than a heavier multi-service cluster.`
- `[Codex] 2026-03-31T01:17:00Z Repo separation is now codified structurally: \`runtime/hermes\` for Hermes-only adapter code, \`runtime/openclaw\` for rollback-only OpenClaw surface, \`services/\` for runtime-neutral policy/domain/workflow services, and \`shared/contracts\` for typed seams. This is intentionally the enforcement line for the next implementation steps.`
- `[Codex] 2026-03-31T01:24:00Z The dedicated-host viability check now supports a runtime user and passes on the proof host when evaluated against \`hermes\`: 4 CPU cores / ~7.3 GiB available RAM / ~147 GiB free disk / Docker present / Node v22.22.2 present through the Hermes-managed user install. That closes the M0 capacity and prerequisite gate for the dedicated host.`
- `[Codex] 2026-03-31T01:31:00Z M1 cutover state: owner-facing Hermes runtime config was rendered onto the proof host from the frozen OpenClaw baseline (Telegram allowlist/home channel, owner SOUL.md, and the Ollama Cloud credential mapped to Hermes' custom OpenAI-compatible provider path). The hardened OpenClaw rollback host is now fully stopped via the repo-local rollback wrapper, and \`hermes-gateway.service\` is installed and running on the proof host as a system service under the \`hermes\` account.`
- `[Codex] 2026-03-31T01:31:00Z Dependency proof after cutover: Telegram bot auth probe returned \`200\`, Ollama-compatible \`/v1/models\` returned \`200\`, Ollama-compatible \`/v1/chat/completions\` returned \`200\`, and a direct non-interactive Hermes query on the proof host returned the expected \`OK\` response. Remaining M1 gap is real owner Telegram smoke through the live chat; M2/M3/M4 runtime-neutral seam, policy mediation, and Temporal flow work are still pending.`
- `[Codex] 2026-03-31T01:49:00Z Addressed the two machine-level R025 notes. Hermes' Docker backend was confirmed to use a real \`docker run --memory <N>m\` hard limit, not a reservation, so the proof-phase template now lowers \`container_memory\` from \`5120\` to \`3072\` MB and the proof host has been re-rendered with that ceiling. The gateway/install path also now enforces \`hermes:hermes\` ownership under \`/home/hermes/.hermes\`, and ownership is currently clean after a re-run.`
- `[Codex] 2026-03-31T02:08:35Z Proof-host runtime default is now switched from \`gpt-oss:20b\` to \`minimax-m2.7:cloud\` in the Hermes owner template and the live proof-host config has been re-rendered from that template. Direct provider validation against the live Ollama-compatible endpoint returned \`200\` for \`minimax-m2.7:cloud\`. The no-response Telegram report was traced to bot mismatch rather than gateway failure: the active Hermes proof host is polling successfully and is configured for \`@Clawownerbot\`, while the attempted smoke message went to \`cleverbetabot\`. M1 still needs one real message to \`@Clawownerbot\` to close the owner-surface proof.`
- `[Codex] 2026-03-31T02:11:46Z M1 owner-surface proof is now closed. Live Telegram interaction from the owner chat reached the Hermes proof host and produced outbound responses at \`2026-03-31T02:11:14Z\` and \`2026-03-31T02:11:46Z\` in the gateway logs. Clarification: the bot's Telegram display name is \`Ownerbot\`, while the username is \`@Clawownerbot\`. The assistant still self-identifies as \`OpenClaw Assistant\` because the migrated live \`/home/hermes/.hermes/SOUL.md\` still begins with that legacy line; that is a persona/content cleanup issue, not a runtime delivery failure.`
- `[Codex] 2026-03-31T02:39:23Z M2 read-only seam is now proven on the dedicated Hermes host. The owner bootstrap no longer copies the legacy OpenClaw \`SOUL.md\`; it now renders a Hermes-native persona from \`runtime/hermes/SOUL.owner-template.md\` and also materializes two host-local runtime-neutral artifacts: \`/home/hermes/.hermes/shopify-assistant.config.json\` and \`/home/hermes/.hermes/shopify-assistant.env\`. A new local-only TypeScript service is running as \`shopify-domain.service\` on \`127.0.0.1:8787\`, exposing \`POST /v1/shopify/status\` and reusing the existing \`extensions/shopify-assistant/src/status.ts\` domain logic through the typed contract in \`shared/contracts/shopify-status.ts\`. Live proof on the host succeeded two ways: raw HTTP returned a valid status payload with \`connectionOk=true\`, and the Hermes-side Python client \`runtime/hermes/shopify_status_client.py\` returned the same status text end to end. A direct Hermes prompt now self-identifies as \`Ownerbot\`, which closes the stale-persona issue that invalidated the earlier M1 interpretation.`
- `[Codex] 2026-03-31T02:52:29Z M3 policy mediation is now proven on the dedicated Hermes host. A new local-only policy broker service runs as \`policy-broker.service\` on \`127.0.0.1:8788\`, using the typed contract in \`shared/contracts/policy-broker.ts\` and writing structured audit events to \`/home/hermes/.policy-broker/audit/\`. The owner bootstrap now renders \`/home/hermes/.hermes/policy-broker.config.json\` with an explicit initial rule set: \`shopify.status\` is allowed for the owner Telegram actor, \`shopify.syncNow\` is gated as \`pending\`, and unknown operations deny by default. The Hermes-side status client now calls the broker instead of the domain service directly. Live proof on the host succeeded three ways: broker \`healthz\` returned \`200\`, \`shopify.status\` returned an allowed forwarded response through the broker, and \`shopify.syncNow\` returned a non-forwarded \`pending\` decision. The audit log captured all three decision classes during proof, including the expected deny event from a pre-fix client call missing actor subject metadata.`
- `[Codex] 2026-03-31T03:38:09Z M4 durable owner flow is now proven on the dedicated Hermes host. Temporal CLI dev server is installed locally and running as \`temporal-dev.service\` on \`127.0.0.1:7233\` with a persistent SQLite backing file at \`/home/hermes/.temporal/dev.db\`; the new \`workflow-service.service\` runs on \`127.0.0.1:8789\`, owns both the Temporal worker and the local HTTP workflow API, and uses the typed contract in \`shared/contracts/refresh-and-brief.ts\`. The broker now routes \`shopify.syncNow\` through this workflow service instead of returning a static stub: it submits \`owner refresh-and-brief\`, returns a real workflow ID and run ID, and records forwarded \`pending\` audit events. Live proof succeeded end to end from the Hermes-side Python client \`runtime/hermes/shopify_sync_client.py --wait\`: the broker returned a real workflow submission payload, the workflow completed successfully, and the final result included both the sync summary and the generated owner brief for \`cleveruseful.myshopify.com\`. The workflow service also sends the start and completion messages to the owner Telegram target through the live bot token, so progress/completion delivery now happens outside the Hermes runtime while still landing in the same Telegram surface. A deployment lesson was also captured in the host automation: after a repo sync, the broker must be restarted before the proof command runs so M4 code is actually live in the service chain.`
- `[Codex] 2026-03-31T19:14:56Z M5 rollback/operator proof is now exercised and closed. The Hermes proof host was synced, stopped, and the hardened OpenClaw rollback host (`143.110.219.117`) was restarted from the repo wrappers. The first `proof-owner` smoke attempt raced the OpenClaw gateway bind and reset the connection, but the second attempt passed cleanly after startup grace: `shopify.ping`, `shopify.status`, and `shopify.testConnection` all succeeded on `127.0.0.1:19789`. Owner delivery from the rollback baseline was then proven with `docker exec proof-owner openclaw message send --channel telegram --target 8370336410 ...`, which returned `Message ID: 264`. After that proof, the rollback host was stopped again, Hermes services were restored on `142.93.157.121`, and the durable owner flow was re-proven with `runtime/hermes/shopify_sync_client.py --wait`. Operator fixes captured during the drill: Hermes stop/restart wrappers now clear stop-time `failed` states with `systemctl reset-failed`, and the rollback runbook now explicitly notes the OpenClaw gateway startup grace before smoke.`
- `[Owner] 2026-03-31T19:34:39Z` Close-out approved. `WP-032` accepted for archive after `R030` confirmed all milestones (`M0`-`M5`) and all 14 acceptance criteria with live host evidence.
