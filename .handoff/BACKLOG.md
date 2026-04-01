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

**Status: superseded by owner infrastructure reassignment on 2026-04-01.**

The original learning host (`178.128.225.131`, `openclaw-bridge-wp013`) is no
longer reserved for this repo. It has been released for another project after
the composite-runtime cutover proved two retained hosts were sufficient for this
repo's active needs:

- Hermes proof host: `142.93.157.121`
- Hardened OpenClaw rollback host: `143.110.219.117`

As a result, the earlier decommission-decision packet is no longer the right
work shape. Any future work related to the former learning host belongs to the
other project that now owns that droplet, not this repository.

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

### WP-029 — Shopify Public App Review Readiness And Submission

**Status: paused by D014 on 2026-03-30.**

Reframed from the earlier technical cutover concept. This packet closes on:

- explicit distribution decision
- public-app review readiness
- Shopify review submission

WP-031 closed the post-install UX gap: `/onboard` now consumes Shopify-signed
launch context correctly, the constrained custom-distribution proof succeeded on
`agentpi.myshopify.com`, and onboarding was rolled back cleanly to the original
app identity after proof. The actual credential rotation and non-owner
production-store proof still move to WP-030 after review approval.

Per `D014`, this packet is now paused until the composite runtime architecture
is proven end to end as the primary owner-facing product. Distribution work is
not discarded, but it is no longer the active mainline.

### WP-031 — Install-Aware Onboarding Continuation For Developer-Owned Apps

**Status: completed and archived (`.handoff/archive/WP-031-done.md`) on 2026-03-27T04:30:00Z.**

### WP-030 — Shopify Public App Cutover And External-Store Proof

**Status: draft (not approved). Paused behind composite-runtime proof and queued after WP-029 if distribution work resumes.**

#### Header

- Packet ID: `WP-030`
- Title: Shopify Public App Cutover And External-Store Proof
- Gate: Phase B — post-review implementation proof for unrelated-merchant beta
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Parallel scope: review-approved app install evidence and runbook validation

#### Problem

The repo and host already have a proven onboarding app-credential rotation
mechanism, but that mechanism cannot unlock unrelated-merchant installs until a
review-approved public Shopify app identity exists.

#### User / Job To Be Done

The operator should be able to rotate the hardened host to the new review-approved
public app identity, onboard a non-owner production store end to end, and prove
webhook trust under that new app identity without breaking the owner tenant.

#### Hypothesis

Once Shopify review is green, the existing rotation script and dual-app
coexistence model will allow a non-owner production store to complete install,
OAuth, provisioning, status, and webhook proof with no new architectural work.

#### Thin-Slice Scope

1. Rotate hardened-host onboarding credentials to the new public app identity.
2. Keep the owner tenant on the legacy app identity during this packet.
3. Run one non-owner production-store proof:
   OAuth → Telegram connect → provisioning → status page.
4. Prove webhook registration and signed delivery under the new app identity.
5. Verify rollback to the legacy app credentials if any step fails.

#### Out Of Scope

- owner-tenant migration to the new app identity
- Stripe billing and paid beta packaging
- broader App Store/listing optimization work

#### Affected Areas

- `ops/onboarding/rotate-shopify-app.sh`
- `docs/operations/remote-host.md`
- hardened-host onboarding env + webhook secret
- non-owner production-store beta proof path

#### Acceptance Criteria

- [ ] Hardened-host onboarding runtime uses the new review-approved app credentials.
- [ ] Owner tenant continuity remains intact on the legacy app identity during this packet.
- [ ] A non-owner production store completes install + onboarding to `status: provisioned`.
- [ ] Authenticated `/status?shop=<external-store>` renders live tenant details.
- [ ] Webhook registration and signed delivery are proven under the new app identity.
- [ ] Rollback to legacy app credentials is documented and tested.

#### Sequence Note

Stripe billing remains deferred until public-app distribution and external-store
proof are both green.

### WP-032 — Hermes Composite Runtime Foundation And First Owner Durable Flow

**Status: completed and archived (`.handoff/archive/WP-032-done.md`) on 2026-03-31T19:34:39Z.**

Closed after live proof of all six milestones (`M0`-`M5`), full packet review
approval (`R030`), and owner close-out (`R031`). The composite runtime model is
now a proven owner product on the cloud host rather than a research-only
architecture.

### WP-033 — Hermes Native Brokered Shopify Integration

**Status: completed and archived (`.handoff/archive/WP-033-done.md`) on 2026-04-01T00:36:47Z.**

Closed after native Hermes registration of `shopify_status` and `shopify_sync`,
Temporal daily schedule installation, reviewer approval (`R032`), and owner
close-out (`R033`). The owner-facing Hermes runtime now uses brokered Shopify
tools during normal Telegram conversation instead of relying on manual SSH-side
Python scripts.

### WP-034 — Brokered Shopify Read Expansion — Products And Orders

**Status: completed and archived (`.handoff/archive/WP-034-done.md`) on 2026-04-01T14:17:23Z.**

Closed after adding native Hermes brokered reads for `shopify_products` and
`shopify_orders`, live Telegram proof on the Hermes host, reviewer approval
(`R034`), and owner close-out (`R035`). The owner-facing Hermes runtime can now
answer basic catalog and recent-order questions directly in chat.

## Next Packet

No active work packet. `WP-029` and `WP-030` remain paused by `D014` until a
new approved packet explicitly resumes distribution work or extends the
composite-runtime mainline. `WP-026` is superseded after the former learning
host was released from repo scope. Stripe billing stays
behind any future return to distribution and external-store proof.
