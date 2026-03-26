# Work Packet Backlog

Prioritized queue of work packets. Ordered by gate dependency (G0 before G1, etc.).
Only the top item moves to CURRENT.md when consensus is reached.

---

## Queue

WP-008 is completed and archived (`.handoff/archive/WP-008-done.md`).
WP-009 is completed and archived (`.handoff/archive/WP-009-done.md`).
WP-010 is completed and archived (`.handoff/archive/WP-010-done.md`) on 2026-03-05T15:35:00Z.

### WP-011 — Production Baseline Slice

**Status: completed and archived (`.handoff/archive/WP-011-done.md`) on 2026-03-07T17:15:00Z.**

### WP-012 — Deployment Docs Boundary Cleanup

**Status: completed and archived (`.handoff/archive/WP-012-done.md`) on 2026-03-07T18:50:00Z.**

### WP-013 — First Cloud OpenClaw Bridge Host

**Status: completed on 2026-03-08T04:33:43Z.** Validated on the DigitalOcean
learning host; see `docs/operations/remote-host.md`, `docs/operations/deploy.md`,
and commits `2609507` and `9e37b3f`.

### WP-014 — Telegram Channel Access On Learning Host

**Status: completed and archived (`.handoff/archive/WP-014-done.md`) on 2026-03-08T14:10:38Z.**

### WP-015 — Tenant-Isolated Hosted Deployment Template

**Status: completed and archived (`.handoff/archive/WP-015-done.md`) on 2026-03-08T16:20:00Z.**

### WP-016 — Host-Level Tenant Isolation Hardening

**Status: completed and archived (`.handoff/archive/WP-016-done.md`) on 2026-03-09T02:44:35Z.**

### WP-017 — Hardened Tenant Provisioning MVP

**Status: completed and archived (`.handoff/archive/WP-017-done.md`) on 2026-03-09T06:20:00Z.**

### WP-018 — Operator Onboarding / Provisioning Flow MVP

**Status: completed and archived (`.handoff/archive/WP-018-done.md`) on 2026-03-09T09:05:00Z.**

### WP-019 — Customer Onboarding / Store Connection MVP

**Status: completed and archived (`.handoff/archive/WP-019-done.md`) on 2026-03-10T04:10:00Z.**

### WP-020 — Hardened Host Origin And Control UI Hardening

**Status: completed and archived (`.handoff/archive/WP-020-done.md`) on 2026-03-10T13:24:29Z.**

### WP-021 — Owner Tenant Migration To Hardened Host

**Status: completed and archived (`.handoff/archive/WP-021-done.md`) on 2026-03-10T18:30:00Z.**

### WP-022 — Post-Migration Stabilization And Standby Exit Criteria

**Status: completed and archived (`.handoff/archive/WP-022-done.md`) on 2026-03-10T21:15:00Z.**

### WP-023 — Approved Provisioning From Pending Onboarding Requests

**Status: completed and archived (`.handoff/archive/WP-023-done.md`) on 2026-03-10T20:17:43Z.**

### WP-024 — Engineering Harness Retrofit And Enforcement Baseline

**Status: completed and archived (`.handoff/archive/WP-024-done.md`) on 2026-03-25T16:58:41Z.**

### WP-025 — NemoClaw Secure Bridge Runtime Evaluation

**Status: completed and archived (`.handoff/archive/WP-025-done.md`) on 2026-03-25T23:59:27Z.**

### WP-026 — Learning Host Decommission Decision Memo

**Status: deferred — draft, not approved. Narrowed from original scope on 2026-03-26T01:00:00Z.**

Moved out of `CURRENT.md` to unblock WP-027 (beta experience). Not discarded —
soak criteria are satisfied (2026-03-24) and the $12/month cost is real — but
the decommission is cleanup, not the main event. Beta UX work takes priority.

**Narrowed scope (per Codex review):** This packet must only:
- inventory the learning host (config, env, logs, cron jobs)
- prove nothing critical lives only there
- document the hardened-host rebuild/restore path
- produce a go/no-go recommendation with a pre-flight checklist

It must NOT snapshot, destroy, remove the droplet, or alter active infrastructure.
Actual teardown, if authorized, becomes a separate execution packet (WP-028 or later).

**Gate to activate:** WP-027 (beta experience) must be complete or explicitly
deprioritized before this moves to CURRENT.md, unless the operator determines
infra ambiguity is actively distracting operations.

### WP-027 — Closed Beta End-to-End Merchant Experience

**Status: completed and archived (`.handoff/archive/WP-027-done.md`) on 2026-03-26T01:57:19Z.**

Closed after repo implementation, review approval (`R017`), and owner close-out
(`R018`). Remaining operational follow-up moved out of packet scope: hardened-host
redeploy, Telegram `/start` chat-id handler, and owner-tenant persona dogfood.

### WP-028 — Onboarding Runtime Hardening — Post-Dogfood Fix Slice

**Status: completed and archived (`.handoff/archive/WP-028-done.md`) on 2026-03-26T16:10:51Z.**

Closed after merchant-zero proof on `cleveruseful.myshopify.com`, durable review
approval (`R019`), sequencing continuity (`R020`), and owner close-out (`R021`).
The remaining external-store onboarding blocker is Shopify app distribution scope,
which is now the focus of WP-029.

### WP-029 — Shopify App Distribution Unlock For Multi-Store Beta

**Status: draft (not approved). Queued immediately after WP-028 close-out.**

#### Header

- Packet ID: `WP-029`
- Title: Shopify App Distribution Unlock For Multi-Store Beta
- Gate: Phase B — G1 reliability/operability prerequisite for external beta cohort onboarding
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode` research lane for Shopify Partner dashboard runbook capture

#### Problem

WP-028 proved hosted onboarding/runtime reliability for the current app identity,
but the next-store onboarding attempt failed at Shopify install authorization. The
active app registration appears constrained to the owner org/store context
(store-specific custom app or org-scoped distribution), which blocks onboarding
for external beta merchants even when host/runtime paths are healthy.

#### User / Job To Be Done

An operator should be able to onboard any approved beta merchant store via one
direct-install app identity, without creating per-store app credentials or doing
manual partner-admin reconfiguration for each merchant.

#### Hypothesis

If we move onboarding to a partner-managed direct-install app identity and rotate
the runtime to that app's credentials, external-store install/onboarding will
complete through the existing WP-028 flow with no host-side special handling.

#### Thin-Slice Scope

1. Confirm actual registration/distribution shape of `OPENCLAW_ASSISTANT` in
   Shopify Partner/Admin and record exact install constraints.
2. Create or migrate to a partner-managed app intended for multi-store SaaS
   direct install (not store-specific custom-app identity).
3. Rotate onboarding runtime config to the new app `client_id/client_secret`.
4. Re-run one non-owner store end-to-end onboarding proof through
   OAuth → Telegram connect → progress → status page.
5. Capture operator runbook updates for app identity management and rollback.

#### Out Of Scope

- Stripe subscriptions, billing webhooks, and paid beta packaging
- Feature-level onboarding UX redesign unrelated to app install eligibility
- Broad platform extraction or control-plane redesign

#### Affected Areas

- Files/docs likely touched:
  - `docs/operations/remote-host.md`
  - `extensions/shopify-assistant/SKILL.md` (credential/runbook updates if needed)
  - onboarding env/runbook references under `ops/onboarding/` (only if credential wiring changes)
  - `.handoff/CURRENT.md`, `.handoff/REVIEWS.md`, `.handoff/RELEASES.md`
- Systems:
  - Shopify Partner Dashboard app configuration/distribution
  - Hardened-host onboarding service OAuth config
  - Beta merchant install path

#### Acceptance Criteria

- [ ] Shopify app distribution mode is documented with concrete evidence of why the
      previous identity was org/store constrained.
- [ ] A partner-managed direct-install app identity is configured for multi-store beta usage.
- [ ] Onboarding runtime uses the new app credentials without regressing WP-028 behavior.
- [ ] A non-owner store completes install + onboarding flow to `status: provisioned`.
- [ ] Authenticated `/status?shop=<external-store>` renders live tenant details.
- [ ] Rollback path (restore previous app credentials) is documented and tested.

#### Tests And Evals

- Integration checks:
  - OAuth install from non-owner store succeeds and callback validates.
  - Fresh approve/provision run completes for the external store.
- Manual smoke checks:
  - `/onboard/status?shop=<external-store>` returns `provisioned`.
  - authenticated `/status?shop=<external-store>` returns live merchant details.
- Safety checks:
  - existing owner store still authenticates and renders status correctly post-rotation.

#### Deployment Impact / Rollback

- Runtime/config impact: Shopify app `client_id/client_secret` rotation for onboarding service.
- Observability impact: add explicit log markers distinguishing install-denied vs host-runtime failures.
- Rollback: restore prior credentials/env and restart onboarding service; verify owner-store flow.

#### Sequence Note

Stripe billing packet is deferred until this distribution unlock is complete.

## Next Packet

`WP-028` is active in `CURRENT.md`. WP-026 (learning host decision memo) remains
deferred. WP-029 (Shopify app distribution unlock) follows WP-028. Stripe
billing moves to the next packet after WP-029.
