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

### WP-028 — Stripe Billing and Paid Beta Onboarding

**Status: not yet drafted. Queued after WP-027.**

After the owner validates the merchant-zero beta flow (WP-027), the next
commercial gate is paid beta validation (G3): Stripe subscription, trial period,
webhook handling, and billing lifecycle. This is out of scope for WP-027.

## Next Packet

No active packet. WP-026 (learning host decision memo) remains deferred. WP-028
(billing) is the next undrafted commercial slice once the hardened-host
deployment and merchant-zero validation steps from WP-027 are complete.
