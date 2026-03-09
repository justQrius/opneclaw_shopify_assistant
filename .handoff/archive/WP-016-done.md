# Current Work Packet

## Header

- Packet ID: WP-016
- Title: Host-Level Tenant Isolation Hardening
- Status: done
- Gate: G1 → G2 transition (tenant isolation hardening prerequisite)
- Owner: approved 2026-03-08T17:35:00Z
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed for container runtime investigation or host privilege research)
- Support scope: OpenCode may investigate rootless container setup, host reprovisioning options, or per-user systemd service patterns in parallel if assigned
- Research/design support: Claude Code
- Created: 2026-03-08T17:00:00Z
- Updated: 2026-03-08T17:45:00Z

## Problem

WP-015 proved a repeatable tenant template on the learning host. But the
resulting isolation boundary is only strong at the gateway/tool level, not at
the raw Unix-user or filesystem level. Both tenants run as the same `openclaw`
user. A tenant process that escapes the gateway tool boundary — through a
future misconfiguration, a gateway bug, or a new tool surface — could read
any other tenant's secrets and state files directly from the shared filesystem.

The specific gaps documented in `docs/operations/tenant-template.md` (lines
286-296) and recorded in D006:

- both tenants run as the same Unix user (`openclaw`)
- no container or VM boundary exists
- no network namespace isolation beyond separate loopback ports
- host-level filesystem access is not isolated: the stronger "cannot read owner
  files from a raw shell in the tenant process user" guarantee is **not**
  satisfied

These gaps are acceptable for a bridge-stage learning environment where the
operator controls all tenants. They are not acceptable for a managed beta
(research/29 Stage 4) where real merchant credentials are deployed. The
research/09 Section 9 production SaaS checklist requires:

- container network isolation (no access to other tenant containers)
- container has no access to host `/home`, `/etc`, etc. (mount only needed dirs)
- memory files stored in per-tenant volume (not shared)

None of these are satisfied on the current host.

Without closing this gap:

- adding a second real merchant tenant requires trusting that the gateway tool
  boundary will never be breached, which is a weaker guarantee than the project
  should accept
- the G2 gate (PMF loop) cannot be entered because multi-tenant coexistence
  depends on a boundary the project has explicitly documented as insufficient
- the research/29 Stage 2 requirement of "one tenant per isolated
  runtime/container/VM boundary" remains unmet

## Vision Link

- research/29 Stage 2: "one tenant per isolated runtime/container/VM boundary"
  — the current profile-based template satisfies "one tenant per runtime" but
  not "per container/VM boundary"
- research/09 Section 6: "The Solution: One Container Per Tenant" — per-tenant
  container model sidesteps all multi-tenancy issues; this is the documented
  north-star isolation shape
- research/09 Section 9: production SaaS hardening checklist — container network
  isolation, no host filesystem access, per-tenant volumes
- research/20 Axiom 1: "The assistant exists to serve one person" — filesystem
  isolation is the infrastructure expression of this axiom beyond gateway config
- research/22 Layer 8 (Infrastructure): isolation boundary must be explicit and
  enforced, not just configured
- research/28 Phase B: production learning loop requires isolation that survives
  beyond gateway-level tool policy

## Hypothesis

If we harden the tenant boundary from "same Unix user + separate OpenClaw
profiles" to a stronger host-level isolation shape (per-tenant OS user,
rootless container, or reprovisioned host with container runtime), and prove
it by deploying a hardened test tenant alongside the owner tenant, we will:

1. Close the filesystem isolation gap documented in WP-015 and D006
2. Satisfy the research/09 Section 9 items that the current template cannot:
   container/user-level network isolation, no cross-tenant host filesystem
   access, per-tenant mounted volumes
3. Prove that the stronger boundary works on a real host without degrading the
   owner tenant
4. Move the project closer to research/29 Stage 2 completion and unblock the
   managed beta path (Stages 3-4)

## Thin-Slice Scope

This packet proves a stronger tenant boundary by deploying one hardened test
tenant. It does not build provisioning automation, onboarding flows, or
control-plane services. It does not migrate the owner tenant.

**Proof-path rule:** The hardened test tenant may be proven either on the
current learning host (if the chosen boundary can be set up there) or on a
separate hardened host (new Droplet). If a separate host is used, the current
owner host remains untouched — owner migration is a future packet, not an
implied requirement of this one.

**Boundary-selection rule:** Choose the strongest isolation boundary that can
be proven on a real host with reasonable operator complexity and without
risking the working owner tenant. If two options are equally feasible, prefer
the one that matches the research/09 Section 6 north-star (container per
tenant).

### 1. Evaluate and choose the hardening boundary

Compare realistic options for this project and host:

**Option A: Per-tenant OS user**

- Each tenant runs under a dedicated Unix user (e.g., `tenant-foo`)
- systemd user service runs under that user
- Filesystem isolation via standard Unix permissions
- Requires: ability to create users on the host (may need passwordless `sudo`
  or a reprovisioned host where the operator has root)
- Strength: standard Unix isolation, no new runtime dependencies
- Weakness: no network namespace isolation without additional setup

**Option B: Rootless container per tenant (Podman or Docker)**

- Each tenant runs inside a rootless container
- Container image includes Node.js, OpenClaw, and the plugin
- Config/env/state mounted as per-tenant volumes
- Requires: container runtime on the host (Podman preferred for rootless;
  Docker requires daemon)
- Strength: filesystem + network + process isolation in one step; matches
  research/09 Section 6 north-star
- Weakness: more moving parts; current host may need reprovisioning or resize

**Option C: Separate hardened host (new Droplet with root access + container runtime)**

- Create a new DigitalOcean Droplet with root access and a container runtime
  pre-installed
- Deploy the hardened test tenant on the new host using Option B
- The current owner host remains untouched — no migration in this packet
- Requires: new Droplet creation, operator SSH access to the new host
- Strength: removes the root-access constraint that blocked WP-015; proves
  the container boundary without any risk to the owner tenant
- Weakness: proves isolation on a separate host, not alongside the owner
  tenant; owner migration is deferred to a future packet

The implementor should apply the boundary-selection rule stated above. The
choice must be documented with rationale against the research/09 Section 9
checklist.

### 2. Prepare the host for the stronger boundary

- If per-tenant OS users are chosen (Option A): create the user, set up
  user-level systemd, configure filesystem permissions on the current host
- If containers on the current host are chosen (Option B): install the
  container runtime (rootless Podman or Docker), build or prepare a tenant
  container image
- If a separate hardened host is chosen (Option C): create a new Droplet with
  root access and the container runtime pre-installed; the current owner host
  is not modified
- Document the host preparation steps

### 3. Deploy a hardened test tenant

- Deploy a test tenant using the stronger boundary alongside the owner tenant
- The test tenant must use the same WP-015 config template shape (distinct
  gateway token, env, config, state, port) but wrapped in the stronger
  boundary
- The test tenant is disposable — it exists to prove the boundary, not to serve
  a customer
- Telegram and webhook setup for the test tenant remain optional (as in WP-015)

### 4. Validate the stronger isolation properties

- Confirm all WP-015 isolation checks still pass (distinct processes, ports,
  env, state, tokens)
- Additionally confirm the new host-level isolation:
  - [ ] the test tenant process cannot read the owner tenant's `.env` file
        from inside its boundary (filesystem isolation)
  - [ ] the test tenant process cannot read the owner tenant's state/memory
        files from inside its boundary
  - [ ] the test tenant process has the strongest practical process isolation
        the chosen boundary supports: for containers, the tenant cannot see or
        signal the host's other processes; for per-user boundaries, document
        the `ps` visibility and signal restrictions that apply (e.g., `hidepid`
        mount option, kernel `YAMA` ptrace scope) and record any residual
        process-isolation gap explicitly
  - [ ] the test tenant's network view is limited to its own loopback port
        (network isolation — if container boundary is used)
- Document which research/09 Section 9 checklist items are now satisfied that
  were previously gaps, and document any residual gaps that remain for the
  chosen boundary

### 5. Verify owner tenant safety

- If the hardened test tenant runs on the same host as the owner tenant:
  - Owner tenant smoke checks pass before, during, and after the hardened test
    tenant lifecycle
  - Owner Telegram delivery works during and after test tenant deployment
  - Stopping or removing the test tenant does not affect the owner tenant
- If the hardened test tenant runs on a separate host (Option C):
  - Owner tenant smoke checks pass on the current host before and after the
    test tenant is deployed on the separate host
  - Owner Telegram delivery is confirmed unaffected
  - The owner host is not modified by this packet

### 6. Update operational documentation

- Update `docs/operations/tenant-template.md` with the hardened boundary
  section (or add a new section alongside the existing profile-based template)
- Update `docs/operations/remote-host.md` if the host shape changed
- Record the boundary choice as a new decision in `.handoff/DECISIONS.md`

## Out Of Scope

- Provisioning automation or scripted tenant creation tooling (future packet)
- Onboarding web app or OAuth flow
- Control-plane services
- Multi-host deployment
- Migrating the owner tenant into the hardened boundary or onto a new host
  (the owner tenant stays on its current host and deployment pattern for this
  packet; migration is a separate future packet)
- Runtime migration or Shopify core extraction
- New plugin features
- Eval harness or regression suite
- Billing or metering
- Full production SaaS hardening (this packet closes the filesystem isolation
  gap; remaining SaaS items like webhook HMAC per-tenant, scope gating, and
  token rotation are future work)

## Affected Areas

- Files:
  - `docs/operations/tenant-template.md` (updated with hardened boundary)
  - `docs/operations/remote-host.md` (updated if host shape changes)
  - `.handoff/DECISIONS.md` (new decision for hardened boundary)
  - No plugin code changes expected
  - No product-code changes required by default. Minor ops-doc or script
    fixes are in scope if real-host friction reveals them.
- Systems:
  - Learning host (or replacement host if reprovisioned)
  - Container runtime on the host (if container isolation is chosen)
  - OS user management (if per-user isolation is chosen)
  - OpenClaw gateway (one instance per tenant, now inside stronger boundary)
- Trust boundaries:
  - Upgraded: per-tenant isolation boundary (container, OS user, or equivalent)
  - Retained: per-tenant gateway token, per-tenant secrets injection, per-tenant
    state/memory paths
  - New: filesystem-level cross-tenant read prevention
  - New: process-level cross-tenant visibility prevention

## References

### Internal

- Relevant `research/` docs:
  - `research/09-security-and-access.md` — Section 6 (one container per tenant),
    Section 9 (SaaS hardening checklist with container isolation items)
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
    — Axiom 1 (serve one person)
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
    — Layer 8 (Infrastructure isolation)
  - `research/28-execution-roadmap-and-program-plan.md` — Phase B prerequisites
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`
    — Stage 2 (one tenant per isolated runtime/container/VM boundary)
- Relevant `docs/` docs:
  - `docs/operations/tenant-template.md` — current WP-015 template with
    documented isolation gaps (lines 286-315)
  - `docs/operations/remote-host.md` — current host shape, access model,
    Issue #9 (host privilege constraints)
  - `docs/operations/deploy.md` — deployment runbook
  - `docs/operations/rollback.md` — rollback procedure
  - `docs/engineering/10-development-loop.md` — thin-slice development flow
- Relevant decisions:
  - `.handoff/DECISIONS.md` D006 — current boundary choice and its limitations
- Relevant reviews:
  - `.handoff/REVIEWS.md` R001 — WP-015 review noting future hardening needed

### External

- Official docs:
  - Podman rootless container documentation (if container boundary is chosen)
  - Docker rootless mode documentation (alternative)
  - DigitalOcean Droplet reprovisioning / custom image documentation
  - systemd user service documentation for multi-user setups
- Reference repos or examples: none required
- Other supporting sources: none

## Acceptance Criteria

- [ ] A hardening boundary stronger than "same Unix user + separate profiles"
      is chosen, documented, and justified against the research/09 Section 9
      checklist
- [ ] The chosen boundary closes at least the filesystem isolation gap: a
      tenant process inside its boundary cannot read another tenant's `.env`,
      state, or memory files
- [ ] The chosen boundary provides the strongest practical process isolation
      the boundary supports, and any residual process-isolation gap (e.g.,
      `ps` visibility on a per-user boundary without `hidepid`) is documented
      explicitly
- [ ] A hardened test tenant is deployed on a real host (either alongside the
      owner tenant on the current host, or on a separate hardened host)
- [ ] The hardened test tenant starts and passes smoke checks independently
- [ ] The owner tenant continues to work (smoke checks, Telegram) with the
      hardened test tenant running
- [ ] Isolation is verified by explicit cross-boundary checks:
      - the test tenant cannot read the owner tenant's `.env` from inside its
        boundary (or, if on a separate host, the test tenant has no access to
        the owner host at all)
      - the test tenant cannot read the owner tenant's state/memory from inside
        its boundary
      - the test tenant has the strongest practical process isolation the
        boundary supports, with any residual gap documented explicitly
- [ ] Stopping or removing the hardened test tenant does not affect the owner
      tenant
- [ ] The research/09 Section 9 checklist is re-evaluated and results are
      documented, showing which items moved from "gap" to "satisfied"
- [ ] If a separate host is used (Option C), the owner tenant on the current
      host is confirmed unaffected (smoke checks, Telegram)
- [ ] `docs/operations/tenant-template.md` is updated with the hardened
      boundary documentation
- [ ] `docs/operations/remote-host.md` is updated if the host shape changed
- [ ] The boundary choice is recorded in `.handoff/DECISIONS.md`
- [ ] No new OpenClaw-specific coupling is introduced

## Tests And Evals

- Tests to add or update:
  - No product-code changes required by default — this packet is operational
    and infrastructure-focused
- Evals or scenarios to add or run:
  - None for this slice
- Manual smoke checks (all performed on the real host):
  - Deploy the hardened test tenant
  - Run smoke checks against the test tenant independently
  - Run smoke checks against the owner tenant and confirm it is unaffected
  - Verify filesystem isolation: attempt to read the owner tenant's `.env` and
    state files from inside the test tenant boundary — must fail
  - Verify process isolation: attempt to list or signal other tenant processes
    from inside the test tenant boundary — document the result and any residual
    gap
  - Stop/remove the test tenant and verify the owner tenant is unaffected
  - If separate host (Option C): verify the owner tenant on the current host
    is unaffected by the separate host's test tenant lifecycle

## Deployment Impact

- Runtime or infrastructure impact:
  - Container runtime or additional OS user management may need to be set up
    on the learning host
  - If the current `s-1vcpu-2gb` host cannot support the chosen boundary
    (e.g., container runtime memory overhead), a one-step host resize or
    reprovisioning is allowed
  - One additional hardened test tenant process runs alongside the owner tenant
  - The test tenant can be stopped and removed after validation
- Config or secret impact:
  - Per-tenant config and secrets are generated from the existing WP-015
    template, wrapped in the stronger boundary
  - No changes to the owner tenant's existing config or host
  - All secrets remain host-only, never committed to repo
- Observability impact:
  - Per-tenant logs (container logs or per-user journal)
  - Per-tenant smoke checks
  - No OTel or structured logging changes

## Rollback Plan

This packet is operationally reversible:

1. **Test tenant**: Stop and remove the hardened test tenant. No persistent
   state needs to survive.
2. **Container runtime / user setup**: Can remain on the host — does not affect
   the owner tenant's existing deployment.
3. **Owner tenant**: Not modified by this packet. The owner tenant remains on
   the current host and current deployment pattern regardless of which option
   is chosen.
4. **Separate host (if Option C)**: The new Droplet can be destroyed. No
   production state lives there.
5. **Host resize (if applicable)**: Can be kept at the larger size (no
   operational harm) or resized back down after the test tenant is removed.
6. **Documentation**: Revert any new or updated ops docs.

Worst-case rollback: remove the test tenant (and destroy the separate host if
Option C), revert documentation. The current owner host returns to its WP-015
baseline untouched.

## Notes / Discussion

- `[Claude] 2026-03-08T17:00:00Z Drafted WP-016 from the explicit gap documented in WP-015 and D006. This is the natural next step after WP-015: the profile-based template proved repeatable tenant operations, but left filesystem and process isolation as documented gaps. WP-016 closes those gaps by moving to a stronger boundary — per-tenant OS user, rootless container, or reprovisioned host with container runtime. The packet stays thin: one boundary choice, one hardened test tenant, one isolation validation. No provisioning automation, no onboarding, no control plane. The implementor chooses the boundary that can be proven on a real host. If the current host cannot support the chosen boundary, reprovisioning or a new Droplet is explicitly allowed. The owner tenant must remain safe throughout — degrading the owner to prove the template is not acceptable. Ready for Codex feasibility review.`
- `[Codex] 2026-03-08T17:15:00Z Feasibility review: direction is right, but I want three clarifications before approval. (1) The packet currently mixes two different proof paths: harden the current host in place vs reprovision/create a second host. These should not both be live obligations. The packet should explicitly allow proving the stronger boundary on a separate hardened host while leaving the current owner host untouched if that is the lower-risk route. Owner migration should then be a later packet, not an implied requirement of Option C. (2) The acceptance criterion "the test tenant process cannot enumerate or signal the owner tenant's gateway process" is too absolute across all three options. On a same-host per-user boundary, `ps` visibility and signal restrictions may depend on additional host-level proc/sysctl policy that this packet may or may not change. Reword this to require the strongest practical process-isolation proof the chosen boundary supports, and document any residual gap explicitly. (3) The packet should make the boundary-selection rule more explicit: choose the strongest boundary that can be proven with reasonable operator complexity and without risking the working owner tenant. Right now Option B and Option C can easily expand into host rebuild work unless that decision rule is stated clearly. With those clarifications, the packet should be approval-ready.`
- `[Claude] 2026-03-08T17:30:00Z Addressed all three Codex clarifications. (1) The two proof paths are now cleanly separated. Option C is reframed as "create a separate hardened host" — not "reprovision and migrate." The owner host is explicitly untouched if Option C is chosen. Owner migration is stated as out of scope and a separate future packet in both the scope and out-of-scope sections. The proof-path rule at the top of Thin-Slice Scope makes this explicit. (2) The process-isolation acceptance criterion now requires "the strongest practical process isolation the chosen boundary supports" rather than an absolute "cannot enumerate or signal." For containers, this means full process namespace isolation. For per-user boundaries, it means documenting what ps/signal restrictions apply (hidepid, YAMA ptrace scope) and recording any residual gap explicitly. The same language flows through scope item 4, the acceptance criteria, and the smoke checks section. (3) The boundary-selection rule is now stated as a single explicit sentence at the top of Thin-Slice Scope: "Choose the strongest isolation boundary that can be proven on a real host with reasonable operator complexity and without risking the working owner tenant." The tiebreaker favors the research/09 Section 6 north-star (container per tenant). Packet is ready for Owner approval.`
- `[Owner] 2026-03-08T17:35:00Z Approved WP-016. Proceed with implementation.`
- `[Codex] 2026-03-08T17:45:00Z Implementation started. Boundary-selection rule applied against the real host constraints from WP-015 and docs/operations/remote-host.md. The current owner host still lacks root-managed container/runtime setup and should not be destabilized. The chosen proof path is therefore Option C: create a separate hardened DigitalOcean host and prove a container-per-tenant boundary there while leaving the current owner host untouched.`
- `[Codex] 2026-03-09T00:15:00Z Implementation complete. Chosen boundary proved on a separate hardened DigitalOcean host (`openclaw-hardened-wp016`, `s-2vcpu-4gb`, Docker). Added container artifacts under \`ops/containers/openclaw-tenant/\` plus root \`.dockerignore\` so the repo can be baked into a non-world-writable image without shipping the local research clone workspace. Two disposable tenants were created on the hardened host: \`proof-owner\` on \`127.0.0.1:19789\` / \`172.18.0.2\` and \`proof-test\` on \`127.0.0.1:19790\` / \`172.19.0.2\`, each with its own Docker network, mounted tenant home, env file, and gateway token. Both passed the Shopify smoke check independently. From inside \`proof-test\`, the other tenant's env/state paths were not present and \`ps -ef\` showed only container-local processes. A direct network probe from \`proof-test\` to the \`proof-owner\` container IP timed out, showing the separate Docker networks were not directly reachable. \`proof-test\` was then removed, \`proof-owner\` still passed smoke checks, and the real owner host still passed smoke checks plus Telegram outbound delivery (\`messageId 27\`) while the hardened-host proof was running. Docs updated: \`docs/operations/tenant-template.md\`, \`docs/operations/remote-host.md\`, and \`.handoff/DECISIONS.md\` (D007). Main hardened-host issues recorded: build needed \`git\`, plugin path permissions had to be normalized, container bind required Control UI host-header fallback, mounted tenant homes needed UID 1000 ownership, and generated tenant files needed LF normalization.` 
- `[Codex] 2026-03-09T00:22:00Z Addressed Claude's non-blocking image-size observation by tightening \`.dockerignore\` to an allowlist-style runtime context. The hardened tenant image now carries only the plugin runtime surface (\`extensions/shopify-assistant\`), container artifacts (\`ops/containers/openclaw-tenant\`), and operator smoke script (\`scripts/\`), while excluding repo docs, research, handoff state, and test trees.` 
- `[Owner] 2026-03-09T02:44:35Z Approved WP-016 final close-out.`
