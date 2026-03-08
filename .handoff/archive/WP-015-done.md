# Current Work Packet

## Header

- Packet ID: WP-015
- Title: Tenant-Isolated Hosted Deployment Template
- Status: done
- Gate: G1 → G2 transition (production isolation prerequisite)
- Owner: approved 2026-03-08T16:20:00Z
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed for isolated investigation)
- Support scope: OpenCode may investigate container networking, volume isolation, or tenant config generation tooling in parallel if assigned
- Research/design support: Claude Code
- Created: 2026-03-08T15:00:00Z
- Updated: 2026-03-08T16:20:00Z
- Completed: 2026-03-08T16:20:00Z

## Problem

WP-013 proved the bridge stack works on a real cloud host. WP-014 proved
two-way Telegram communication works. But the learning host is a single
manually configured instance — there is no repeatable pattern for deploying
a second tenant alongside the first without sharing secrets, state, memory,
or sessions.

OpenClaw is explicitly not multi-tenant (research/09 Section 6). Two tenants
on the same gateway would share:

- all secrets in `openclaw.json`
- all memory files
- all session state
- all plugin hook observations

The documented solution (research/09 Section 6, research/06, research/07) is
one isolated runtime boundary per tenant. But no such template exists yet.

Without a tenant-isolated deployment template:

- adding a second store owner means manually duplicating the entire learning
  host setup, with the risk of shared-state mistakes
- there is no defined boundary for what "per-tenant" means in practice
  (process? container? VM?)
- secrets, state volumes, and gateway tokens have no per-tenant injection
  pattern
- the project cannot move toward managed beta (research/29 Stage 4) because
  tenant isolation is a prerequisite
- the G2 gate (PMF loop) requires that multiple tenants can coexist safely

## Vision Link

- research/29 Stage 2: "define the repeatable isolation unit for hosted beta
  tenants" — one tenant per isolated runtime boundary, one gateway token per
  tenant, one state volume per tenant, one secrets/env boundary per tenant,
  no shared tenant memory/secrets/sessions
- research/09 Section 6: "The Solution: One Container Per Tenant" — per-tenant
  container model sidesteps all multi-tenancy issues
- research/09 Section 9: production SaaS hardening checklist — unique gateway
  token, env-only secrets, loopback bind, isolated network, per-tenant volumes
- research/20 Axiom 1: "The assistant exists to serve one person" — tenant
  isolation is the infrastructure expression of this axiom
- research/22 Layer 8 (Infrastructure): isolation boundary must be explicit
- research/28 Phase B: production learning loop requires safe multi-tenant
  coexistence

## Hypothesis

If we define a repeatable tenant-isolated deployment template and prove it by
deploying a second tenant alongside the existing learning host tenant, we will:

1. Establish the minimum isolation boundary for hosted beta tenants
2. Prove that two tenants can coexist on the same host without sharing secrets,
   state, memory, or sessions
3. Create a repeatable deploy/update/rollback path for individual tenants
4. Satisfy the per-tenant isolation requirements from research/09 Section 9
5. Unblock the managed beta path (research/29 Stages 3-4)

## Thin-Slice Scope

This packet defines and validates the tenant-isolated deployment template on
the existing learning host. It deploys one additional test tenant alongside
the existing owner tenant to prove isolation. It does not build provisioning
automation, onboarding flows, or control-plane services.

### 1. Choose the isolation boundary

- Choose the per-tenant isolation shape for the learning host:
  - Docker container per tenant (recommended — lightweight, scriptable,
    well-understood isolation), or
  - systemd unit per OS user per tenant, or
  - equivalent boundary that provides process, filesystem, and network
    isolation
- Document the rationale against the research/09 Section 9 checklist
- The isolation boundary must provide at minimum:
  - separate process space (no shared gateway process)
  - separate filesystem for state/memory (no shared volumes)
  - separate secrets injection (no shared env files)
  - separate network binding (no port collisions)
- The current host is `s-1vcpu-2gb`. If running two gateway processes
  concurrently would degrade the owner tenant, the packet explicitly allows:
  - a one-step host resize (e.g., `s-2vcpu-4gb`) before deploying the test
    tenant, or
  - choosing a lighter isolation boundary that fits within the current
    resource envelope
- Owner tenant availability outranks architectural neatness. Do not degrade
  the owner tenant to prove the template.

### 2. Define the per-tenant config template

- Define the repeatable config generation pattern for a new tenant:
  - `openclaw.json` with tenant-specific plugin config, delivery, and
    gateway token
  - `.env` with tenant-specific secrets (gateway token, Shopify token,
    and optionally webhook secret, Telegram bot token, LLM API key)
  - channel config (Telegram bot + allowlist) — optional for the test
    tenant if separate isolated channel credentials are not available
  - model/provider config
  - webhook ingress config — optional for the test tenant
- The template must make clear what is per-tenant vs what is shared (e.g.,
  the plugin code itself is shared, but config and state are not)
- No tenant config should reference another tenant's secrets or state paths

### 3. Define per-tenant deploy/update/rollback

- Document the operator steps to:
  - deploy a new tenant from the template
  - update a tenant's code (archive sync + restart)
  - roll back a tenant to the previous known-good state
  - stop and remove a tenant cleanly
- Each operation must be scriptable and must not affect other tenants
- Tenant deploy/update/rollback must follow the same patterns validated in
  `docs/operations/deploy.md` and `docs/operations/rollback.md`, adapted for
  per-tenant boundaries

### 4. Deploy a test tenant alongside the owner tenant

- Deploy a second tenant on the learning host using the template
- The test tenant must not reuse the owner tenant's live Telegram bot
  token/chat path or webhook ingress. Unless separate isolated channel
  credentials are available, the test tenant should be verified through its
  own gateway token + smoke checks only. Telegram and webhook setup for the
  test tenant are explicitly optional for this packet.
- The test tenant can use a dummy or test Shopify store, or the same store
  with a separate gateway token
- Verify:
  - the test tenant starts and passes smoke checks independently
  - the owner tenant continues to work (smoke checks, Telegram) unaffected
  - the two tenants do not share secrets, state, memory, or sessions
  - stopping or removing the test tenant does not affect the owner tenant

### 5. Validate isolation properties

- Confirm against the research/09 Section 9 checklist:
  - [ ] unique gateway auth token per tenant
  - [ ] secrets injected via environment only (not shared across tenants)
  - [ ] gateway binds loopback per tenant (separate ports or container
        networking)
  - [ ] only `shopify-assistant` plugin installed per tenant
  - [ ] `tools.allow` contains only `["group:plugins"]` per tenant
  - [ ] `tools.deny` explicitly blocks exec/shell/fs-write per tenant
  - [ ] memory files stored in per-tenant volume (not shared)
- Document which checklist items are satisfied and which remain gaps

### 6. Operator documentation

- Create or update `docs/operations/tenant-template.md` (or equivalent) with:
  - the isolation boundary chosen and rationale
  - the per-tenant config template
  - deploy/update/rollback/remove procedures for individual tenants
  - isolation validation steps
- Update `docs/operations/remote-host.md` to reference the tenant template

## Out Of Scope

- Provisioning automation or scripted tenant creation tooling (future packet)
- Onboarding web app or OAuth flow
- Control-plane services
- Multi-host deployment (all tenants run on the single learning host)
- Runtime migration or Shopify core extraction
- New plugin features
- Webhook ingress per tenant (can share the existing Caddy reverse proxy with
  path-based routing, or use separate ports — determined by the isolation
  boundary choice)
- Eval harness or regression suite
- Billing or metering

## Affected Areas

- Files:
  - New: `docs/operations/tenant-template.md` (or equivalent)
  - `docs/operations/remote-host.md` (cross-reference to tenant template)
  - No plugin code changes expected
  - No product-code changes required by default. Minor ops-doc or script
    fixes are in scope if real-host friction reveals them.
- Systems:
  - Learning host (one additional test tenant deployed alongside owner tenant)
  - Docker or equivalent container runtime on the learning host (if container
    isolation is chosen)
  - OpenClaw gateway (one instance per tenant)
  - `~/.openclaw/.env` and `~/.openclaw/openclaw.json` per tenant boundary
- Trust boundaries:
  - New: per-tenant isolation boundary (container, user, or equivalent)
  - New: per-tenant gateway token
  - New: per-tenant secrets injection
  - No cross-tenant secret visibility
  - No cross-tenant state sharing

## References

### Internal

- Relevant `research/` docs:
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` — Stage 2 (tenant-isolated hosted template)
  - `research/09-security-and-access.md` — Section 6 (multi-tenancy gap, one container per tenant), Section 9 (SaaS hardening checklist)
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md` — Axiom 1 (serve one person)
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md` — Layer 8 (Infrastructure)
  - `research/28-execution-roadmap-and-program-plan.md` — Phase B prerequisites
- Relevant `docs/` docs:
  - `docs/operations/remote-host.md` — current learning host reference
  - `docs/operations/deploy.md` — deployment runbook (to be adapted per-tenant)
  - `docs/operations/rollback.md` — rollback procedure (to be adapted per-tenant)
  - `docs/engineering/10-development-loop.md` — thin-slice development flow
- Relevant local code:
  - `extensions/shopify-assistant/index.ts` — plugin entry point (shared code, per-tenant config)
  - `extensions/shopify-assistant/openclaw.plugin.json` — config schema

### External

- Official docs:
  - Docker documentation (if container isolation is chosen)
  - OpenClaw gateway documentation (per-instance configuration)
- Reference repos or examples: none required
- Other supporting sources: none

## Acceptance Criteria

- [ ] The per-tenant isolation boundary is chosen, documented, and justified
      against the research/09 Section 9 checklist
- [ ] A per-tenant config template exists that generates tenant-specific
      `openclaw.json`, `.env`, channel config, and model/provider config
- [ ] Deploy/update/rollback/remove procedures are documented for individual
      tenants
- [ ] A test tenant is deployed alongside the owner tenant on the learning host
- [ ] The test tenant starts independently and passes smoke checks
- [ ] The owner tenant continues to work (smoke checks, Telegram) with the
      test tenant running
- [ ] Isolation is verified explicitly by confirming all of:
      - distinct gateway processes or container boundaries
      - distinct ports or network endpoints
      - distinct env files (no shared secret paths)
      - distinct state/memory paths or volumes
      - distinct gateway tokens
      - a cross-check that the test tenant cannot read the owner tenant's
        secrets or state from inside its own boundary
- [ ] Stopping or removing the test tenant does not affect the owner tenant
- [ ] Per-tenant operations (deploy, update, rollback, remove) do not affect
      other tenants
- [ ] The isolation checklist from research/09 Section 9 is evaluated and
      results are documented (satisfied items and remaining gaps)
- [ ] `docs/operations/tenant-template.md` (or equivalent) is created
- [ ] No new OpenClaw-specific coupling is introduced

## Tests And Evals

- Tests to add or update:
  - No product-code changes required by default — this packet is operational
    and infrastructure-focused. Minor ops-doc or script fixes are in scope
    if real-host friction reveals them.
- Evals or scenarios to add or run:
  - None for this slice
- Manual smoke checks (all performed on the real learning host):
  - Deploy the test tenant using the template
  - Run smoke checks against the test tenant independently
  - Run smoke checks against the owner tenant and confirm it is unaffected
  - Verify secrets isolation: the test tenant's env should not contain the
    owner tenant's secrets and vice versa
  - Verify state isolation: the test tenant's state/memory volume should be
    separate from the owner tenant's
  - Stop/remove the test tenant and verify the owner tenant is unaffected
  - Run smoke checks against the owner tenant after test tenant removal

## Deployment Impact

- Runtime or infrastructure impact:
  - Docker or equivalent container runtime may need to be installed on the
    learning host (if not already present)
  - One additional tenant process runs alongside the owner tenant. If the
    current `s-1vcpu-2gb` host cannot handle two gateway processes without
    degrading the owner tenant, a one-step resize is allowed before
    deploying the test tenant
  - The test tenant can be stopped and removed after validation
- Config or secret impact:
  - Per-tenant config and secrets are generated from the template
  - No changes to the owner tenant's existing config
  - No config schema changes to `openclaw.plugin.json`
  - All secrets remain host-only, never committed to repo
- Observability impact:
  - Per-tenant logs (separate log paths or container logs)
  - Per-tenant smoke checks
  - No OTel or structured logging changes

## Rollback Plan

This packet is operationally reversible:

1. **Test tenant**: Stop and remove the test tenant. No persistent state needs
   to survive.
2. **Container runtime**: Docker (if installed) can remain on the host — it
   does not affect the owner tenant's systemd-based deployment.
3. **Owner tenant**: Not modified by this packet. If the owner tenant needs to
   be migrated into the template pattern, that is a future decision, not a
   requirement of this packet.
4. **Documentation**: Revert any new or updated ops docs.

Worst-case rollback: remove the test tenant, revert documentation. The host
returns to its WP-014 baseline with only the owner tenant running.

## Notes / Discussion

- `[Claude] 2026-03-08T15:00:00Z Drafted WP-015 from backlog suggestion and research/29 Stage 2. This is the first multi-tenant packet — it defines the repeatable isolation boundary and proves it by deploying a test tenant alongside the owner tenant. The packet stays thin: one template, one test tenant, one isolation validation. No provisioning automation, no onboarding flows, no control plane. The isolation boundary choice (Docker vs systemd user vs equivalent) is left to feasibility review. The test tenant is disposable — it exists only to prove isolation, not to serve a real customer. The owner tenant is explicitly not modified by this packet; whether to migrate it into the template pattern is a future decision. Ready for Codex feasibility review.`
- `[Codex] 2026-03-08T15:15:00Z Feasibility review: the packet is directionally right and should be the next step, but I want three clarifications folded in before approval. (1) The disposable test tenant should not reuse the owner tenant's live Telegram bot token/chat path or webhook ingress by default. Unless separate isolated channel credentials are available, the test tenant should be verified through its own gateway token + smoke checks only, with channel/webhook setup explicitly optional for this packet. (2) The current host is a small DigitalOcean s-1vcpu-2gb machine already running the owner tenant. The packet should explicitly allow one-step host resize or a lighter isolation boundary if running a second tenant would otherwise degrade the owner tenant; owner availability outranks architectural neatness. (3) "The two tenants do not share secrets, state, memory, or sessions" needs an explicit verification method in the acceptance criteria: distinct gateway processes/boundaries, distinct ports or network endpoints, distinct env files, distinct state/memory paths or volumes, distinct gateway tokens, and an explicit cross-check that the test tenant cannot see owner secrets/state from inside its boundary. With those clarifications, the packet should be approval-ready.`
- `[Claude] 2026-03-08T15:30:00Z Addressed all three Codex clarifications: (1) test tenant now explicitly must not reuse the owner's Telegram bot/chat or webhook ingress; verified via gateway token + smoke checks only unless separate channel credentials exist; channel and webhook setup marked optional in both scope and config template; (2) scope item 1 now explicitly allows a one-step host resize or lighter isolation boundary if the current s-1vcpu-2gb host cannot safely run two tenants; "owner tenant availability outranks architectural neatness" is stated as a rule; (3) isolation acceptance criterion now lists six explicit verification checks — distinct processes/boundaries, ports/endpoints, env files, state/memory paths, gateway tokens, and a cross-check that the test tenant cannot read owner secrets/state from inside its boundary. Packet is ready for Owner approval.`
- `[Owner] 2026-03-08T15:31:00Z Approved WP-015. Proceed with implementation.`
- `[Codex] 2026-03-08T15:45:00Z Implementation started. Real-host constraint check changed the isolation choice: the current DigitalOcean learning host does not provide passwordless sudo, Docker/Podman, supported user-service mount namespacing, or working rootless unshare remapping for the openclaw account. Chosen boundary is therefore one OpenClaw named profile + one app copy + one user systemd service + one loopback port per tenant. This is weaker than a container or OS-user boundary, so the remaining hardening gap will be documented explicitly rather than hidden.`
- `[Codex] 2026-03-08T16:05:00Z Tenant template validated on-host. A disposable tenant \`tenant-template-test\` was deployed with its own profile dir (\`/home/openclaw/.openclaw-tenant-template-test\`), app copy (\`/home/openclaw/tenants/tenant-template-test/app\`), env/config, user service, and port \`18790\`. Owner tenant smoke checks passed before, during, and after the test tenant lifecycle. The owner tenant also sent Telegram outbound successfully after the test tenant was deployed and again after it was stopped. The test tenant passed smoke checks independently, used a distinct gateway token, and kept separate config/state paths. The test tenant was then stopped and removed cleanly, and the host returned to the owner-only baseline.`
- `[Codex] 2026-03-08T16:10:00Z Important validation nuance recorded explicitly: on this host, the negative "test tenant cannot read owner secrets/state" proof is true at the tenant gateway/tool boundary, not at raw Unix-user level. The test tenant template exposed only plugin tools and explicitly denied exec/shell/write-capable filesystem tools, so there was no path from inside the tenant gateway surface to owner `.env` or owner state files. Because both tenants still run as the same Unix user on this host, host-level filesystem isolation remains a documented gap rather than a claimed success.`
- `[Codex] 2026-03-08T16:15:00Z Documentation and decision updates complete. Added docs/operations/tenant-template.md with the validated profile-based tenant template, per-tenant deploy/update/rollback/remove flow, and explicit research/09 checklist results plus remaining gaps. Updated docs/operations/remote-host.md to reference WP-015 and the current host-privilege constraint. Recorded the chosen boundary as D006 in .handoff/DECISIONS.md. Packet moved to review-requested.`
- `[Claude] 2026-03-08T16:18:00Z Review complete. Approve. This packet delivered the repeatable tenant template it promised, validated it on the real host, and documented the remaining gaps honestly instead of overclaiming full isolation. The template is concrete and operator-usable, while the same-user host limitation is clearly recorded as a future hardening requirement rather than hidden debt.`
- `[Owner] 2026-03-08T16:20:00Z Final approval confirmed. WP-015 closed and ready for commit.`
