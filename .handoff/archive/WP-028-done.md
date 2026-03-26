# Current Work Packet

## Header

- Packet ID: `WP-028`
- Title: Onboarding Runtime Hardening — Post-Dogfood Fix Slice
- Status: done
- Gate: Phase B — G1 prerequisite follow-on. Closes operational gaps exposed in the WP-027 merchant-zero proof run. Required before the first external beta merchant goes through the flow. WP-029 (Stripe billing) cannot begin while provisioning requires manual operator recovery.
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: none
- Support scope: none
- Research/design support: `docs/operations/remote-host.md` (host failure log), `research/12` (G1 gate criteria)
- Created: `2026-03-26T22:30:00Z`
- Updated: `2026-03-26T16:10:51Z`

## Problem

The WP-027 merchant-zero proof run completed, but required operator intervention at multiple failure points a real merchant would hit alone:

1. Telegram chat-ID discovery was circular because the page told the merchant to send `/start` to `@CleverBetabot` before any tenant existed to poll that bot.
2. The live onboarding container drifted onto a stale `node:22-alpine` runtime that lacked `bash` and `python3`, so lifecycle commands failed at runtime.
3. The onboarding container also lacked the host mounts the lifecycle scripts actually depend on: `/srv/openclaw-tenants` and `/var/run/docker.sock`.
4. `approve-onboarding.sh` contained a real metadata-state bug in `write_metadata_state()`, where `local extra_json="${3:-{}}"` appended an extra `}` and broke `json.loads(...)` during the provisioning close-out path.
5. `minimax-m2.7` returned upstream `503 Service Temporarily Unavailable` under live Telegram traffic even though the active Ollama Cloud key and native API path worked for `gpt-oss:20b`.

These are live-host operational gaps that block every subsequent external beta merchant.

## User / Job To Be Done

The operator should be able to onboard a fresh merchant — from clean browser through to first brief — without manual shell commands, manual API calls, or operator knowledge of internal paths. The same flow must work when the operator is not watching.

## Vision Link

Phase B of `research/28`: proven merchant-usable loop. G1 prerequisite: provisioning success ≥ 95% across the beta cohort. That metric is not measurable until self-serve provisioning works without operator recovery.

## Hypothesis

If the four gaps are fixed, a fresh zero-history merchant can complete the full onboarding flow and receive a first brief with no operator involvement. That closes the operational precondition for recruiting the first external beta merchant.

## User Outcome / UX Constraint

The merchant must be able to complete the onboarding flow without shell access or operator intervention. The onboarding web flow must remain simple: connect Shopify, discover the chat ID, wait on progress, then land on a live merchant status page.

## Root Constraint / Invariant

The onboarding service must be able to execute the lifecycle scripts from inside its own container without relying on ad hoc host commands. Provisioning failures must end in explicit metadata states rather than crashing the onboarding server or silently hanging.

## Assumptions To Test

- `@userinfobot` is sufficient for beta-scale Telegram chat-ID discovery.
- Rebuilding the onboarding container from the repo Dockerfile closes the missing-runtime drift.
- `approve-onboarding.sh` can run end-to-end from the rebuilt onboarding environment once runtime and mount assumptions are corrected.
- `minimax-m2.7` failure is diagnosable without changing provisioning defaults in this packet.

## Smallest Learning Slice

Make the onboarding path reliable for one real store on the hardened host: correct Telegram chat-ID discovery, correct onboarding container runtime/mounts, successful `approve-onboarding.sh` close-out, and an authenticated merchant status page with live details.

## Thin-Slice Scope

### Section 1 — Fix the Telegram chat ID step

Replace the `@CleverBetabot /start` instruction in `renderTelegramConnectPage` with a `@userinfobot` link. `@userinfobot` is a Telegram-operated utility bot that replies to any `/start` with the sender's chat ID. No live tenant required.

The Telegram bot deep link for `@CleverBetabot` (for actual channel delivery after provisioning) stays in place — only the chat ID discovery step changes.

### Section 2 — Rebuild and redeploy the onboarding container from its Dockerfile

`ops/onboarding/Dockerfile` already specifies the correct runtime: `node:22-bookworm-slim` with `bash`, `python3`, and `docker.io` installed via apt. The proof-run failure was caused by the live `onboarding` container running a stale image that predated this Dockerfile. The lifecycle scripts also need host tenant state and Docker daemon access, so the redeploy path must mount `/srv/openclaw-tenants` and `/var/run/docker.sock`.

The deployment surface is the `onboarding` container on the hardened host, started from the repo-managed `ops/onboarding/Dockerfile`. Redeploy via a repo-owned script rather than an ad hoc `docker run node:22-alpine ...` command.

### Section 3 — Harden `approve-onboarding.sh`

Identify and fix the specific path/dependency failures that required manual bypass. `approve-onboarding.sh` must complete a fresh-tenant run end-to-end on the live host without operator intervention.

### Section 4 — Diagnose the `minimax-m2.7` 503s (diagnostic only — no promotion in this packet)

The 503 errors under live traffic must be root-caused and documented. The default model stays `gpt-oss:20b` until a candidate model is explicitly validated on the hardened host in a separate follow-up packet.

## Out Of Scope

- Dedicated always-on onboarding bot responder
- Stripe billing / paid beta onboarding (`WP-029`)
- Provisioning default changes away from `gpt-oss:20b`
- Broad runtime or plugin architecture changes outside the onboarding slice

## Affected Areas

- Files:
  - `ops/onboarding/server.mjs`
  - `ops/onboarding/server.test.mjs`
  - `ops/onboarding/deploy.sh`
  - `ops/approve-onboarding.sh`
  - `ops/provision.ps1`
  - `docs/operations/remote-host.md`
- Systems:
  - hardened-host onboarding container
  - onboarding metadata roots under `/srv/openclaw-onboarding`
  - tenant lifecycle scripts and Docker daemon access
  - Ollama Cloud model validation path
- Trust boundaries:
  - onboarding container to host Docker daemon
  - onboarding container to host tenant state under `/srv/openclaw-tenants`
  - merchant-visible onboarding/status pages vs operator-only recovery paths

## References

### Internal

- Relevant `research/` docs:
  - `research/12-execution-gates-beta-learning-ai-agents.md`
  - `research/28-execution-roadmap-and-program-plan.md`
- Relevant `docs/engineering/` docs:
  - `docs/engineering/11-definition-of-ready.md`
  - `docs/engineering/12-definition-of-done.md`
  - `docs/engineering/13-review-checklist.md`
- Relevant local code:
  - `docs/operations/remote-host.md`
  - `ops/onboarding/server.mjs`
  - `ops/onboarding/Dockerfile`
  - `ops/onboarding/deploy.sh`
  - `ops/approve-onboarding.sh`
  - `ops/tenant-status.sh`

### External

- Official docs:
  - Ollama API documentation for `https://ollama.com/api`
- Reference implementations / repos / examples:
  - `@userinfobot` as the beta-scale Telegram chat-ID discovery path
- Other supporting sources:
  - live `GET /api/tags` and `POST /api/chat` responses from the hardened host with the active Ollama Cloud key

## Acceptance Criteria

- [x] A merchant on the onboarding form sees a `@userinfobot` link (not `@CleverBetabot /start`) for discovering their chat ID; the link opens the correct Telegram bot
- [x] `docker exec onboarding bash --version` and `docker exec onboarding python3 --version` succeed on the live host after container rebuild from `ops/onboarding/Dockerfile`
- [x] `approve-onboarding.sh` completes a fresh-tenant provisioning run on the live host end-to-end without any manual operator steps
- [x] The live tenant shows `status: provisioned` in `/onboard/status?shop=<shop>` after a fresh run
- [x] The re-authenticated merchant status page (`/status?shop=<shop>`) renders live tenant details (lastSyncAt, nextScheduledAt, delivery channel) — not the generic "Status unavailable" fallback
- [x] `minimax-m2.7` 503 root cause is documented in `remote-host.md` with no provisioning default change in this packet
- [x] Owner completes the full merchant-zero flow (clean browser → Shopify OAuth → Telegram connect → progress page → re-auth → status page with live details) with no shell access

## Tests And Evals

- Tests to add or update:
  - `ops/onboarding/server.test.mjs` covers the `@userinfobot` link rendering
  - `ops/onboarding/server.test.mjs` covers spawn-failure retry behavior, merchant-status precedence, and the already-provisioned-shop short-circuit path
- Evals or scenarios to add or run:
  - direct Ollama Cloud model checks for `gpt-oss:20b`, `minimax-m2.7`, and `minimax/minimax-m2.7`
- Integration or boundary checks:
  - `docker exec onboarding bash --version`
  - `docker exec onboarding python3 --version`
  - `docker exec onboarding bash -lc 'cd /app && bash ops/tenant-status.sh --tenant cleveruseful-myshopify-com'`
  - fresh host run of `bash ops/approve-onboarding.sh --store cleveruseful-myshopify-com ...`
- Manual smoke checks:
  - `curl -fsS 'http://127.0.0.1:19801/onboard/status?shop=cleveruseful.myshopify.com'`
  - authenticated `GET /status?shop=cleveruseful.myshopify.com` returns the Merchant Status page with live details

## Deployment Impact

- Runtime or infrastructure impact:
  - onboarding container is now redeployed from `ops/onboarding/Dockerfile` via `ops/onboarding/deploy.sh`
  - onboarding container now requires `/srv/openclaw-tenants` and `/var/run/docker.sock` mounts
- Config or secret impact:
  - no secret shape changes; existing onboarding env and secret files remain in use
  - provisioning default remains `gpt-oss:20b`
- Observability impact:
  - onboarding failures now record explicit metadata failure states instead of crashing on spawn errors
  - `docs/operations/remote-host.md` records the live MiniMax diagnosis and the correct onboarding redeploy path

## Rollback Plan

Rebuild and rerun the previous onboarding container image if the new deploy path regresses. `gpt-oss:20b` remains the known-good model fallback. The live tenant and onboarding records were backed up at `/srv/openclaw-backups/wp028-proof-20260326T150223Z` before the clean fresh-proof run.

## Notes / Discussion

- `[Owner] 2026-03-26T22:30:00Z` Approved packet drafting. Confirmed that models available through Ollama library should work — `minimax-m2.7` 503s are a configuration bug, not a model limitation.
- `[Claude Code] 2026-03-26T22:30:00Z` Drafted WP-028. The four gaps are sequenced so that Sections 2 and 3 are the prerequisite for the merchant-zero acceptance test; Section 1 is a UI-only fix; Section 4 is a model configuration diagnosis. None of these require OpenClaw plugin changes.
- `[Codex] 2026-03-26T22:30:00Z` P1: Section 4 re-couples beta hardening to MiniMax re-promotion, which is too aggressive for a reliability slice — make Section 4 diagnostic-only. P2: Section 2 does not name the actual deployment surface (the `onboarding` Docker container on the hardened host). P2: Acceptance criteria do not require the merchant status page to render live tenant details, which was one of the actual proof-run failures.
- `[Claude Code] 2026-03-26T22:45:00Z` All three resolved. Section 4 is diagnostic-only; Section 2 names the exact surface; acceptance now explicitly requires the re-authenticated `/status?shop=` page to render live tenant details.
- `[Codex] 2026-03-26T23:00:00Z` P2: Section 2 verification step hard-coded `0.0.0.0:3000` but the live host runs on `127.0.0.1:19801` via `onboarding.env`.
- `[Claude Code] 2026-03-26T23:00:00Z` Resolved. Verification step updated to reference the address and port configured in `onboarding.env` (live host: `127.0.0.1:19801`).
- `[Owner] 2026-03-26T14:52:12Z` Approved. WP-028 may begin.
- `[Codex] 2026-03-26T15:10:00Z` Implemented the repo-owned onboarding redeploy path (`ops/onboarding/deploy.sh`), switched Telegram chat-ID discovery to `@userinfobot`, hardened server-side provisioning spawn failure handling, fixed `approve-onboarding.sh` metadata JSON generation and archived token-path closeout, updated `provision.ps1` to preserve the new deploy script on repo sync, and recorded the hardened-host runtime and MiniMax findings in `docs/operations/remote-host.md`. Live host validation now passes for: rebuilt onboarding container runtime (`bash` + `python3`), host mounts (`/srv/openclaw-tenants`, `/var/run/docker.sock`), fresh `approve-onboarding.sh` run from a clean pending request, `/onboard/status` -> `provisioned`, and authenticated `/status?shop=...` rendering live merchant details. Remaining acceptance item is the owner-run clean-browser merchant-zero pass.
- `[Codex] 2026-03-26T15:49:13Z` Follow-up hardening after owner acceptance attempt: an already-provisioned shop could still re-enter onboarding, create a fresh pending record, and fail with `tenant already exists`. The onboarding server now short-circuits active provisioned shops to `/status/auth`, refreshes the stored Shopify token in-place on OAuth callback, and prefers the live provisioned record over stale failed pending metadata when reporting onboarding/status state. Added regression coverage for the shadowed-pending case and redeployed the hardened-host onboarding service. Live `/onboard/status?shop=cleveruseful.myshopify.com` is back to `provisioned`.
- `[Codex] 2026-03-26T16:03:56Z` External-store install failure is confirmed as a Shopify app-distribution boundary (current app identity constrained to owner org/store context), not a host/runtime regression in WP-028. Backlog sequencing is updated so WP-029 becomes Shopify app distribution unlock for multi-store beta; Stripe billing is deferred until after that unlock.
- `[Codex] 2026-03-26T16:07:44Z` Drafted WP-029 in `.handoff/BACKLOG.md` as a full packet candidate (problem, hypothesis, thin-slice scope, acceptance, tests, rollback) focused on Shopify app distribution unlock for multi-store beta. This is intentionally queued after WP-028 close-out and before any Stripe billing packet.
- `[Owner] 2026-03-26T16:10:51Z` Accepted WP-028 for close-out. Merchant-zero proof passed on `cleveruseful.myshopify.com`, and the remaining external-store onboarding failure is explicitly outside this packet's host/runtime scope because Shopify rejected install on app-distribution grounds.
