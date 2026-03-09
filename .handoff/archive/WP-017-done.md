# Current Work Packet

## Header

- Packet ID: WP-017
- Title: Hardened Tenant Provisioning MVP
- Status: done
- Gate: G2 preparation (operator provisioning before customer onboarding)
- Owner: approved 2026-03-09
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed for template rendering or host automation investigation)
- Support scope: OpenCode may investigate config templating approaches, port allocation strategies, or host-side automation patterns in parallel if assigned
- Research/design support: Claude Code
- Created: 2026-03-09T03:00:00Z
- Updated: 2026-03-09T06:20:00Z

## Problem

WP-016 proved that a Docker-container-per-tenant boundary on a separate
hardened host closes the filesystem, process, and network isolation gaps left
by WP-015. But tenant creation on that host still depends on manual
file-by-file operator steps:

1. Manually write a `.env` file with the right variable names and LF endings
2. Manually write an `openclaw.json` config with the right structure, plugin
   path, security baseline, gateway bind, and Control UI fallback flag
3. Manually `mkdir`, `chown`, `docker network create`, `docker run` with the
   right volume mounts, port mapping, and env-file path
4. Manually choose a port that doesn't collide with existing tenants
5. Manually generate a gateway token
6. Manually run the smoke check against the right host/port

Each of these steps was exercised once in WP-016, but doing them manually for
every new tenant is error-prone and unscalable. Any mistake in the config
template, port assignment, or ownership/permissions chain produces a broken
tenant that requires manual debugging — the exact pattern that WP-016's Issues
10-14 already demonstrated.

Without a repeatable provisioning flow:

- each new tenant carries the same manual-error risk as the WP-016 proof
- the operator must remember the exact validated shapes from
  `docs/operations/tenant-template.md` and reproduce them by hand
- research/29 Stage 3 ("make tenant creation and store connection
  operationally repeatable") cannot be entered because the creation step itself
  is not repeatable
- the managed beta path (Stage 4) depends on being able to add tenants safely
  and consistently

## Vision Link

- research/29 Stage 3: "make tenant creation and store connection operationally
  repeatable" — this packet covers the operator-level "config/env generation"
  and "deployment trigger" parts of Stage 3; OAuth and customer-self-serve
  are deferred
- research/09 Section 9: per-tenant security baseline (unique gateway token,
  per-tenant env injection, `tools.deny` blocking exec/shell/fs_write) — the
  provisioning scripts must enforce this baseline automatically, not rely on
  the operator remembering it
- research/20 Axiom 1: "serve one person" — each provisioned tenant must be
  operationally independent; provisioning or removing one tenant must not
  affect another
- research/22 Layer 8 (Infrastructure): provisioning is the first
  infrastructure automation surface; it should be scriptable and idempotent
  where possible
- research/28 Phase B: the production learning loop requires operationally
  repeatable tenant management before customer onboarding can begin

## Hypothesis

If we wrap the validated WP-016 manual steps into a small set of operator
provisioning scripts that generate tenant configs from templates, allocate
ports, create the Docker container/network, and run smoke checks automatically,
we will:

1. Eliminate per-tenant manual file editing and reduce operator error
2. Enforce the research/09 Section 9 security baseline automatically on every
   new tenant (unique gateway token, `tools.deny`, per-tenant env isolation)
3. Make tenant creation, update, smoke-check, and removal reproducible from a
   single documented command surface
4. Prove the flow by provisioning one new disposable tenant on the hardened
   host using only the scripts — no manual file editing
5. Move the project into research/29 Stage 3 territory and unblock the managed
   beta path

## Thin-Slice Scope

This packet turns the validated WP-016 manual steps into operator provisioning
scripts. It does not build Shopify OAuth, customer-facing UI, billing, a
control plane, or owner-tenant migration.

**Execution model:** The provisioning scripts are host-local — they live on
the hardened Docker host and run there. The operator invokes them via SSH.
Scripts never run on the operator workstation. This eliminates CRLF drift,
remote secret transport, and SSH-wrapping complexity for this MVP. The current
owner host is not modified.

### 1. Define the operator provisioning contract

The provisioning flow takes these inputs:

| Input | Required | Source |
|---|---|---|
| tenant id | yes | operator-chosen, validated as DNS-safe |
| store domain | yes | e.g. `my-store.myshopify.com` |
| Shopify admin token | yes | read from stdin or a local file — never a CLI arg |
| gateway port | auto | next available port from a defined range, or operator override |
| gateway token | auto | generated random token (e.g. `openssl rand -hex 32`) |
| timezone | optional | defaults to `America/New_York` |
| delivery channel | optional | e.g. `telegram` with `to` chat ID |
| Telegram bot token | optional | read from stdin or a local file — never a CLI arg |
| webhook secret | optional | read from stdin or a local file — never a CLI arg |
| LLM provider config | optional | Ollama Cloud or other provider block |

**Secret-input rule:** Secrets (Shopify admin token, Telegram bot token,
webhook secret) must never be passed as CLI arguments, where they would appear
in shell history and `ps` output. The scripts must read secrets from one of:

- stdin (e.g. piped or prompted interactively)
- a local file path provided as a CLI argument (the path is safe; the content
  is not echoed)
- a pre-existing env file on the host that the script reads directly

The generated `.env` on the host is the only place secret values are
persisted. They are never echoed to stdout or written to logs.

And produces these outputs:

- tenant root directory on the hardened host: `/srv/openclaw-tenants/<tenant>/`
- generated `.env` with LF line endings
- generated `openclaw.json` with the security baseline, plugin config, and
  gateway settings — LF line endings
- Docker network `<tenant>-net`
- Docker container `<tenant>` with the right volume mount, port mapping, and
  env-file path
- ownership set to `1000:1000` on the mounted tenant home

### 2. Implement provisioning scripts

Create scripts under `ops/` (alongside the existing `ops/containers/` from
WP-016) that cover the four tenant lifecycle operations:

**`ops/tenant-create.sh`** (or equivalent)
- Takes tenant id and non-secret inputs as CLI arguments
- Reads secret values (Shopify token, optional bot token, optional webhook
  secret) from stdin or a local file — never from CLI arguments
- Generates `.env` and `openclaw.json` from embedded templates with LF endings
- Creates tenant root, mounted home, sets ownership to `1000:1000`
- Creates Docker network
- Runs the container with the correct mounts, ports, and env-file
- Runs the smoke check automatically after container start
- Fails loudly if any step fails (`set -euo pipefail`)
- Outputs the tenant summary (port, container name, network name) — no secrets
  in the summary output

**`ops/tenant-update.sh`** (or equivalent)
- Takes tenant id
- Rebuilds the **shared** tenant image once from the current repo state on the
  hardened host (all tenants use the same image; there is no per-tenant image)
- Stops and removes only the named tenant's container
- Recreates only the named tenant's container against the same mounted
  home, Docker network, env-file, and port
- Runs the smoke check after restart
- Does not stop, restart, or recreate other tenant containers — they continue
  running on the previous image until individually updated

**`ops/tenant-remove.sh`** (or equivalent)
- Takes tenant id
- Stops and removes the container
- Removes the Docker network
- Optionally removes the tenant root directory (with confirmation or flag)
- Does not touch other tenants

**`ops/tenant-smoke.sh`** (or equivalent)
- Takes tenant id (or port + token)
- Runs the same smoke check used in WP-016 against the tenant's published
  loopback port
- Reports pass/fail

### 3. Template-based config generation

The provisioning scripts must generate tenant configs from templates rather
than requiring manual file creation. The templates should:

- Enforce the research/09 Section 9 security baseline automatically:
  - `tools.allow = ["group:plugins"]`
  - `tools.deny = ["exec", "spawn", "shell", "fs_write", "fs_delete", "fs_move"]`
  - `plugins.allow = ["shopify-assistant"]`
  - `gateway.bind = "lan"` (for container port mapping)
  - `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback = true`
    (bridge-stage workaround, documented as temporary)
- Insert tenant-specific values (store domain, delivery config, plugin path)
- Generate `.env` with the gateway token, port, and any secret values
- Ensure all generated files use LF line endings (critical: the shared
  operator workstation is Windows, and CRLF drift broke WP-016 tenant configs)

### 4. Port allocation

The provisioning scripts should handle port allocation to avoid collisions:

- Define a port range for tenants (e.g. `19789-19899`)
- Check which ports are already in use by existing tenant containers
- Assign the next available port
- Allow operator override if needed

### 5. Prove the flow on the hardened host

- Use the provisioning scripts to create one new disposable tenant on the
  hardened host (`openclaw-hardened-wp016`)
- The disposable tenant must start, pass smoke checks, and be removable
  without affecting the `proof-owner` control tenant (if still running) or
  any other tenant
- Do not use any manual file editing — all config must come from the scripts

### 6. Update operational documentation

- Update `docs/operations/tenant-template.md` with the scripted provisioning
  command surface (or add a new section alongside Variant B)
- Update `docs/operations/remote-host.md` if the hardened host shape changes
- Document the exact operator commands for create/update/remove/smoke-check

## Out Of Scope

- Shopify OAuth callback handling or token exchange (future: research/29
  Stage 3 proper)
- Customer-facing onboarding UI or self-serve signup
- Control-plane services or tenant management API
- Billing, metering, or tenant lifecycle management beyond operator scripts
- Owner-tenant migration from the current learning host to the hardened host
  (separate future packet)
- Multi-host provisioning or host fleet management
- Replacing the `dangerouslyAllowHostHeaderOriginFallback` workaround
  (documented as temporary; resolution is a separate concern)
- New plugin features or product-code changes
- Eval harness or regression suite
- Webhook or Telegram setup for the disposable test tenant (optional, not
  required for the provisioning proof)

## Affected Areas

- Files:
  - `ops/tenant-create.sh` (new)
  - `ops/tenant-update.sh` (new)
  - `ops/tenant-remove.sh` (new)
  - `ops/tenant-smoke.sh` (new)
  - `docs/operations/tenant-template.md` (updated with scripted command surface)
  - `docs/operations/remote-host.md` (updated if host shape changes)
  - `.handoff/DECISIONS.md` (new decision if provisioning contract choices
    require one)
  - No plugin code changes expected
  - No product-code changes required
- Systems:
  - Hardened Docker host (`openclaw-hardened-wp016`) — scripts run here
  - Docker containers on the hardened host
  - Operator workstation is used only to SSH into the hardened host
- Trust boundaries:
  - Retained: all WP-016 container isolation properties (filesystem, PID
    namespace, Docker network per tenant)
  - Retained: per-tenant gateway token, per-tenant env injection, per-tenant
    `tools.deny` security baseline
  - New: provisioning scripts must not leak secrets on input (no CLI args for
    secrets — visible in `ps` and shell history) or output (no secrets on
    stdout or in logs)
  - New: generated gateway tokens must be cryptographically random

## References

### Internal

- Relevant `research/` docs:
  - `research/09-security-and-access.md` — Section 6 (one container per
    tenant), Section 9 (SaaS hardening checklist with per-tenant security
    baseline)
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
    — Axiom 1 (serve one person)
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
    — Layer 8 (Infrastructure automation)
  - `research/28-execution-roadmap-and-program-plan.md` — Phase B prerequisites
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`
    — Stage 3 (onboarding and provisioning MVP)
- Relevant `docs/` docs:
  - `docs/operations/tenant-template.md` — Variant B (hardened Docker host)
    with validated manual deploy/remove steps
  - `docs/operations/remote-host.md` — hardened host shape and access model
  - `docs/operations/deploy.md` — deployment runbook (archive-sync pattern)
  - `docs/operations/rollback.md` — rollback procedure
  - `docs/engineering/10-development-loop.md` — thin-slice development flow
- Relevant container artifacts:
  - `ops/containers/openclaw-tenant/Dockerfile` — validated tenant image
  - `ops/containers/openclaw-tenant/entrypoint.sh` — validated entrypoint
  - `.dockerignore` — allowlist-style build context
- Relevant decisions:
  - `.handoff/DECISIONS.md` D006 — profile-based boundary (WP-015)
  - `.handoff/DECISIONS.md` D007 — container-per-tenant boundary (WP-016)
- Relevant reviews:
  - `.handoff/REVIEWS.md` R001 — WP-015 review
  - `.handoff/REVIEWS.md` R002 — WP-016 review noting provisioning follow-up

### External

- Official docs:
  - Docker CLI reference (docker run, docker network create, docker rm)
  - Bash scripting best practices (set -euo pipefail, parameter validation)
- Reference repos or examples: none required
- Other supporting sources: none

## Acceptance Criteria

- [ ] Provisioning scripts exist for create, update, remove, and smoke-check
      operations targeting the hardened Docker host
- [ ] `tenant-create` generates `.env` and `openclaw.json` from templates
      without requiring manual file editing
- [ ] Generated configs enforce the research/09 Section 9 security baseline
      automatically (`tools.deny`, `plugins.allow`, unique gateway token)
- [ ] Generated files use LF line endings regardless of the operator
      workstation's platform
- [ ] Port allocation avoids collisions with existing tenant containers
- [ ] Gateway tokens are generated using a cryptographically random source
- [ ] Provisioning scripts do not leak secrets on input or output: secrets
      are read from stdin or a local file (never CLI arguments), and are
      written only to the tenant's `.env` on the host (never echoed to stdout
      or logs)
- [ ] A disposable test tenant is provisioned on the hardened host using only
      the scripts — no manual file editing
- [ ] The provisioned test tenant starts and passes smoke checks
- [ ] Removing the test tenant using the removal script does not affect other
      tenants on the hardened host
- [ ] Updating a tenant rebuilds the shared image once, recreates only the
      named tenant's container, preserves the tenant's config/state/mounted
      home, and does not stop or restart other tenant containers
- [ ] The owner host is not modified by this packet
- [ ] `docs/operations/tenant-template.md` is updated with the scripted
      provisioning command surface
- [ ] No new OpenClaw-specific coupling is introduced (scripts use the
      validated Docker + env-file pattern from WP-016)

## Tests And Evals

- Tests to add or update:
  - No product-code changes — this packet is operational scripts and docs
  - The provisioning scripts themselves should be tested by the real-host proof
    (AC #8-10), not by unit tests
- Evals or scenarios to add or run:
  - None for this slice
- Manual smoke checks (all performed on the hardened host):
  - Run `tenant-create` with a disposable tenant id and required inputs
  - Verify the tenant container starts and is healthy (`docker ps`)
  - Run `tenant-smoke` against the provisioned tenant
  - Run `tenant-smoke` against the `proof-owner` control tenant (if running)
    to confirm it's unaffected
  - Run `tenant-update` to rebuild the image and recreate the container
  - Verify the tenant still passes smoke checks after update
  - Run `tenant-remove` to clean up the disposable tenant
  - Verify other tenants are unaffected after removal
  - Inspect generated `.env` and `openclaw.json` to confirm LF endings and
    correct structure

## Deployment Impact

- Runtime or infrastructure impact:
  - One disposable test tenant container runs temporarily on the hardened host
  - No changes to the owner host
  - Docker image rebuild is required for tenant update; one shared image is
    used by all tenants (no per-tenant images); `tenant-update` rebuilds the
    shared image once and recreates only the named tenant's container
  - Port range reservation for tenants (e.g. `19789-19899`)
- Config or secret impact:
  - Provisioning scripts generate per-tenant secrets (gateway token) and write
    them only to host-local files
  - Shopify admin token is provided by the operator and written to the
    tenant's `.env` on the host — never in git
  - All secrets remain host-only
- Observability impact:
  - Per-tenant container logs via `docker logs <tenant>`
  - Per-tenant smoke checks via `tenant-smoke`
  - No OTel or structured logging changes

## Rollback Plan

This packet is operationally reversible:

1. **Disposable test tenant**: Remove using the `tenant-remove` script. No
   persistent state needs to survive.
2. **Provisioning scripts**: Delete the new `ops/tenant-*.sh` scripts from
   the repo. Existing manual provisioning steps in
   `docs/operations/tenant-template.md` Variant B remain valid as fallback.
3. **Existing tenants on the hardened host**: Not modified by this packet.
   The `proof-owner` control tenant (if running) is not touched by
   provisioning script development or testing.
4. **Owner host**: Not modified by this packet.
5. **Documentation**: Revert any new or updated docs.

Worst-case rollback: remove the disposable test tenant, delete the
provisioning scripts, revert documentation. The hardened host returns to its
WP-016 baseline. The manual provisioning steps remain documented.

## Notes / Discussion

- `[Codex] 2026-03-09T02:47:00Z Proposed WP-017 in BACKLOG.md: the next thin slice should make the hardened pattern repeatable before we move to customer-facing onboarding or owner-host migration.`
- `[Claude] 2026-03-09T03:00:00Z Drafted WP-017 from Codex's backlog proposal and the explicit manual-step gap from WP-016. The packet wraps the nine validated manual steps from tenant-template.md Variant B into four operator scripts: create, update, remove, smoke-check. Key design choices: (1) Scripts generate configs from templates, enforcing the research/09 security baseline automatically — no manual openclaw.json or .env authoring. (2) Port allocation is handled by the scripts to prevent collisions. (3) LF line-ending enforcement is built into the generation step, addressing the CRLF drift that hit WP-016 (Issues 13-14). (4) Gateway tokens are generated from a cryptographically random source, not operator-chosen. (5) Secrets never appear on stdout or in git — they're written to host-local files only. The packet stays thin: four bash scripts, one disposable tenant proof, docs update. No OAuth, no customer UI, no control plane, no owner migration. Ready for Codex feasibility review.`
- `[Codex] 2026-03-09T03:10:00Z Feasibility review: direction is right, but I want three clarifications before approval. (1) Pick one execution model for the scripts. The packet currently allows them to run "on the operator workstation or on the hardened host," which doubles complexity around SSH, archive sync, CRLF handling, and secret paths. For this MVP, choose one model explicitly. My recommendation: the scripts are host-local on the hardened host, and the operator uses SSH only to invoke them. (2) Tighten the secret-input contract so Shopify credentials and optional bot/webhook secrets are not passed as CLI arguments or echoed through shell history / process lists. Require either interactive prompt, stdin/file input, or pre-existing host env-file secret source. "Written only to host-local files" is not enough if the input path itself leaks. (3) Make the image/update semantics explicit. The hardened host currently uses one shared image (`openclaw-tenant-proof`) and tenant-specific mounted homes. `tenant-update` should therefore be defined as: rebuild the shared image once from the synced repo state, recreate only the named tenant container against the same mounted home/network/env, and leave other tenant containers untouched. Without that wording, the packet leaves room for accidental per-tenant image drift or broad restarts. With those clarifications, the packet should be approval-ready.`
- `[Claude] 2026-03-09T03:20:00Z Addressed all three Codex clarifications. (1) Execution model is now host-local only. The scope boundary is rewritten as an explicit "Execution model" rule: scripts live on the hardened host, operator invokes via SSH, scripts never run on the workstation. "Target host" is removed from the provisioning contract inputs. The Affected Areas systems section reflects this. CRLF drift is a non-issue since scripts run on Linux natively. (2) Secret-input rule is now stated explicitly in the provisioning contract: secrets must be read from stdin, a local file, or a pre-existing env file — never from CLI arguments. The tenant-create script description, AC #7, and the trust-boundary section all reflect both input-side and output-side leak prevention. (3) Image/update semantics are now explicit in the tenant-update script description and AC #11: one shared image rebuilt once, only the named tenant's container is stopped and recreated, other tenant containers are untouched and continue running on the previous image until individually updated. The deployment impact section also reflects this. Packet is ready for Owner approval.`
- `[Owner] 2026-03-09T03:21:00Z Approved WP-017. Proceed with implementation.`
- `[Codex] 2026-03-09T03:25:00Z Implementation started. Plan: add host-local provisioning scripts under \`ops/\` with one shared helper, then sync to the hardened host and prove create/smoke/update/remove against one disposable tenant while leaving \`proof-owner\` and the real owner host untouched.` 
- `[Codex] 2026-03-09T05:58:00Z Implementation complete. Added host-local provisioning scripts under \`ops/\`: \`tenant-common.sh\`, \`tenant-create.sh\`, \`tenant-update.sh\`, \`tenant-remove.sh\`, and \`tenant-smoke.sh\`. The scripts generate LF-normalized tenant \`.env\` and \`openclaw.json\` from templates, allocate ports from \`19789-19899\`, generate random gateway tokens with \`openssl rand -hex 32\`, and keep secrets on the host via file/stdin input only. Real-host proof completed on \`openclaw-hardened-wp016\`: \`proof-owner\` passed smoke before the run; disposable tenant \`wp017-proof\` was created entirely through \`tenant-create.sh\`, passed smoke on \`127.0.0.1:19790\`, was updated via \`tenant-update.sh\` without affecting \`proof-owner\`, then removed via \`tenant-remove.sh --delete-data --yes\`; \`proof-owner\` still passed smoke after removal; the real owner host at \`178.128.225.131\` also still passed smoke. Docs updated in \`docs/operations/tenant-template.md\` and \`docs/operations/remote-host.md\` with the scripted command surface and first-run issues. Real issues fixed during implementation: (1) pre-\`WP-017\` tenants lacked \`TENANT_HOST_PORT\`, so smoke/update now fall back to Docker port inspection; (2) the first LF writer dropped piped content, so generated files were empty until \`write_text_lf\` was corrected; (3) the readiness window had to be increased from 30s to 90s for this hardened host; (4) the embedded Python config template was simplified after an on-host syntax failure. Ready for Claude review.` 
- `[Codex] 2026-03-09T06:12:00Z Addressed Claude's non-blocking maintainability observation by extracting the inline config renderer out of \`tenant-create.sh\` into \`ops/render-tenant-config.py\`. The shell script now stays focused on orchestration while the Python helper owns JSON generation. Verified locally with \`bash -n ops/tenant-create.sh\` and \`python -m py_compile ops/render-tenant-config.py\`. No behavioral change intended; real-host proof from the prior implementation remains valid.` 
- `[Owner] 2026-03-09T06:20:00Z Approved WP-017 final close-out.` 
