# Current Work Packet

## Header

- Packet ID: WP-018
- Title: Operator Onboarding / Provisioning Flow MVP
- Status: done
- Gate: G2 preparation (workstation-side provisioning before customer onboarding)
- Owner: approved 2026-03-09
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed for SSH transport or secret-handoff investigation)
- Support scope: OpenCode may investigate secure secret transport patterns, SSH multiplexing, or workstation-side wrapper approaches in parallel if assigned
- Research/design support: Claude Code
- Created: 2026-03-09T07:00:00Z
- Updated: 2026-03-09T09:05:00Z

## Problem

WP-017 delivered host-local provisioning scripts that automate tenant creation,
update, removal, and smoke-checking on the hardened Docker host. But the
operator must still:

1. SSH into the hardened host manually
2. Stage secret files on the host before running `tenant-create.sh`
   (e.g., write `shpat_...` to a file, `chmod 600`)
3. Ensure the repo is synced on the host before running `tenant-update.sh`
4. Remember the correct SSH target, user, and key path from
   `docs/operations/remote-host.md`
5. Run the correct `ops/tenant-*.sh` command with the right flags

Each of these steps is documented in `docs/operations/tenant-template.md`, but
the operator must compose them manually for every tenant lifecycle action. This
is operationally better than the pre-WP-017 manual file editing, but it is
still a multi-step SSH-based workflow that requires the operator to hold context
across the workstation and the host.

Without a workstation-side provisioning flow:

- each tenant lifecycle action requires multiple manual steps across two
  machines (workstation and hardened host)
- secret handoff from the workstation to the host is ad hoc (operator writes
  files on the host by hand or pipes through SSH)
- repo sync before tenant update is a separate manual step
- research/29 Stage 3 requires "operationally repeatable" tenant creation, and
  the current flow still depends on operator SSH session management
- the managed beta path (Stage 4) depends on provisioning being a single
  operator action, not a multi-step SSH session

## Vision Link

- research/29 Stage 3: "make tenant creation and store connection
  operationally repeatable" — this packet lifts the WP-017 host-local scripts
  to a single workstation-side operator command; Shopify OAuth and
  product-assisted setup are deferred
- research/09 Section 9: per-tenant security baseline enforcement —
  the workstation-side flow must preserve the same automatic baseline that
  WP-017's host-local scripts enforce
- research/20 Axiom 1: "serve one person" — each provisioned tenant is
  operationally independent; the workstation flow must not create cross-tenant
  dependencies
- research/22 Layer 8 (Infrastructure): workstation-side provisioning is the
  first operator-facing automation surface above the host-local scripts
- research/28 Phase B: the production learning loop requires that tenant
  management not depend on ad hoc SSH session management

## Hypothesis

If we build a thin workstation-side wrapper that coordinates SSH, secret
transport, repo sync, and host-local script invocation into a single operator
command per tenant lifecycle action, we will:

1. Reduce each tenant lifecycle action to one operator command from the
   workstation — no manual SSH session management
2. Handle secret handoff securely from the workstation to the host without
   requiring the operator to manually stage files on the host
3. Handle repo sync before tenant updates automatically
4. Preserve all WP-017 host-local guarantees (security baseline, LF
   normalization, port allocation, container isolation)
5. Prove the flow by provisioning one disposable tenant on the hardened host
   using only the workstation-side command
6. Move the project closer to research/29 Stage 3 completion

## Thin-Slice Scope

This packet builds a workstation-side operator provisioning wrapper that
invokes the validated WP-017 host-local scripts over SSH. It does not build
Shopify OAuth, customer-facing UI, billing, a control plane, or owner-tenant
migration.

**Execution model:** The workstation-side wrapper is a PowerShell script
(`.ps1`) that runs natively on the shared Windows operator workstation. It
calls `ssh` and `scp` directly (both are available as built-in Windows OpenSSH
commands). It does not require Git Bash, WSL, or any other shell layer. It
connects to the hardened host via SSH using the documented key and target from
`docs/operations/remote-host.md`. The host-local WP-017 scripts remain the
execution layer — the workstation wrapper orchestrates them over SSH, it does
not replace them.

**Design rule:** The wrapper must be thin. It handles SSH transport, secret
handoff, and repo sync. All tenant lifecycle logic stays in the host-local
scripts. If the wrapper grows beyond orchestration into tenant logic, it has
gone too far.

### 1. Define the workstation-side operator command surface

One workstation-side script (or a small set) that supports these operations:

| Operation | What it does |
|---|---|
| `provision create` | Syncs repo to the hardened host, transports secrets securely, invokes `tenant-create.sh` on the host, reports the result |
| `provision update` | Syncs repo to the hardened host, invokes `tenant-update.sh` on the host |
| `provision smoke` | Invokes `tenant-smoke.sh` on the host |
| `provision remove` | Invokes `tenant-remove.sh` on the host |

### 2. Secure secret transport from workstation to host

The workstation wrapper must transport secrets (Shopify token, optional
Telegram bot token, optional webhook secret, optional Ollama API key) from the
operator's workstation to the hardened host without:

- passing secrets as SSH command-line arguments (visible in `ps`)
- leaving secrets in shell history on either machine
- committing secrets to git

The required approach:

- The operator provides secrets via local file paths on the workstation
  (e.g. `-ShopifyTokenFile C:\Users\shakt\secrets\tenant-foo-shopify.txt`)
- The wrapper creates one temporary directory on the host with restrictive
  permissions:
  ```bash
  ssh $SshTarget "umask 077 && mktemp -d /tmp/provision-secrets-XXXXXXXX"
  ```
- The wrapper copies secret files into that temp directory via `scp`
- The wrapper invokes `tenant-create.sh --shopify-token-file /tmp/provision-secrets-.../shopify-token.txt`
  on the host
- The wrapper **always** cleans up the temporary directory on the host after
  the host-local script finishes, regardless of success or failure. In
  PowerShell, this is a `try/finally` block that runs
  `ssh $SshTarget "rm -rf $TempDir"` in the `finally` path
- No secret files persist in temporary locations on the host after any
  operation

### 3. Repo sync before create and update

The workstation wrapper must ensure the repo on the hardened host is up to date
before invoking `tenant-create.sh` or `tenant-update.sh`.

**Source-of-truth rule:** The sync transfers the **current working tree**, not
`git archive HEAD`. This matches the real operator workflow proven in WP-013
and WP-017 — the operator may have intentional local modifications (config
tweaks, script fixes) that are not yet committed. `git archive HEAD` would
silently drop those changes.

The validated pattern uses tar-over-SSH from the working tree:

```powershell
tar -cf - -C $RepoRoot . | ssh $SshTarget "rm -rf /root/openclaw_assistant_business && mkdir -p /root/openclaw_assistant_business && tar -xf - -C /root/openclaw_assistant_business"
```

The `.dockerignore` and `.gitignore` may be used to exclude unnecessary files
from the tar if needed, but the default should be the full working tree.

The sync step should:

- Be automatic (the operator does not need to remember to sync)
- Use the working-tree tar-over-SSH pattern (not `git archive`, not
  `git clone`)
- Handle CRLF normalization if needed (though the host-local scripts already
  handle LF generation for tenant config files)

### 4. SSH connection management

The wrapper must use the documented SSH access model from
`docs/operations/remote-host.md`:

- SSH key: `C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519`
- Hardened host: `root@143.110.219.117`
- SSH flags: `-F NUL` (skip config on Windows), `-i <key-path>`

The wrapper should define the SSH target and key path in one place (not
repeated across every command). The operator should be able to override the
target if needed (e.g., for a different hardened host).

### 5. Prove the flow on the hardened host

- Use the workstation-side wrapper to provision one new disposable tenant on
  the hardened host
- The disposable tenant must be created, smoke-checked, updated, and removed
  entirely from the workstation — no manual SSH session
- The `proof-owner` control tenant must remain unaffected
- The real owner host must remain unaffected

### 6. Update operational documentation

- Update `docs/operations/tenant-template.md` with the workstation-side
  operator workflow
- Update `docs/operations/remote-host.md` if the access model or SSH
  target shape changes
- Document the exact workstation commands for create/update/smoke/remove

## Out Of Scope

- Shopify OAuth callback handling or token exchange
- Customer-facing onboarding UI or self-serve signup
- Control-plane services or tenant management API
- Billing, metering, or tenant lifecycle management beyond operator scripts
- Owner-tenant migration from the current learning host to the hardened host
- Multi-host provisioning or host fleet management
- Replacing the `dangerouslyAllowHostHeaderOriginFallback` workaround
- New plugin features or product-code changes
- Eval harness or regression suite
- Webhook or Telegram setup for the disposable test tenant (optional)
- Replacing or refactoring the WP-017 host-local scripts (this packet wraps
  them, it does not rewrite them)

## Affected Areas

- Files:
  - `ops/provision.ps1` (new — PowerShell workstation-side wrapper)
  - `docs/operations/tenant-template.md` (updated with workstation workflow)
  - `docs/operations/remote-host.md` (updated if access model changes)
  - `.handoff/DECISIONS.md` (new decision if provisioning architecture choices
    require one)
  - No changes to `ops/tenant-*.sh` host-local scripts unless minor
    compatibility fixes are needed
  - No plugin code changes
  - No product-code changes
- Systems:
  - Operator workstation (wrapper runs here)
  - Hardened Docker host (`openclaw-hardened-wp016`) — host-local scripts run
    here, invoked by the wrapper over SSH
  - SSH transport between workstation and hardened host
- Trust boundaries:
  - Retained: all WP-016/WP-017 container isolation properties
  - Retained: per-tenant security baseline enforced by host-local scripts
  - New: secret transport from workstation to host must not leak secrets in
    transit (no CLI args on either side, no shell history, no git)
  - New: temporary secret files on the host are staged in a `mktemp -d`
    directory with `umask 077`, and always cleaned up in a `try/finally` path
    on both success and failure

## References

### Internal

- Relevant `research/` docs:
  - `research/09-security-and-access.md` — Section 6 (one container per
    tenant), Section 9 (SaaS hardening checklist)
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
    — Axiom 1 (serve one person)
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
    — Layer 8 (Infrastructure automation)
  - `research/28-execution-roadmap-and-program-plan.md` — Phase B prerequisites
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`
    — Stage 3 (onboarding and provisioning MVP)
- Relevant `docs/` docs:
  - `docs/operations/tenant-template.md` — Variant B hardened host template,
    WP-017 scripted command surface
  - `docs/operations/remote-host.md` — hardened host shape, SSH access model
  - `docs/operations/deploy.md` — archive-sync deployment pattern
  - `docs/operations/rollback.md` — rollback procedure
  - `docs/engineering/10-development-loop.md` — thin-slice development flow
- Relevant provisioning scripts:
  - `ops/tenant-create.sh` — host-local tenant creation (WP-017)
  - `ops/tenant-update.sh` — host-local tenant update (WP-017)
  - `ops/tenant-remove.sh` — host-local tenant removal (WP-017)
  - `ops/tenant-smoke.sh` — host-local tenant smoke check (WP-017)
  - `ops/tenant-common.sh` — shared host-local helpers (WP-017)
  - `ops/render-tenant-config.py` — config template renderer (WP-017)
- Relevant decisions:
  - `.handoff/DECISIONS.md` D007 — container-per-tenant boundary (WP-016)
- Relevant reviews:
  - `.handoff/REVIEWS.md` R003 — WP-017 review noting onboarding follow-up

### External

- Official docs:
  - Windows OpenSSH (`ssh`, `scp`) documentation
  - PowerShell scripting documentation (`try/finally`, parameter handling)
  - `tar` command documentation (working-tree sync)
- Reference repos or examples: none required
- Other supporting sources: none

## Acceptance Criteria

- [ ] A workstation-side wrapper script exists that supports create, update,
      smoke, and remove operations targeting the hardened host
- [ ] The wrapper invokes the validated WP-017 host-local scripts over SSH —
      it does not duplicate tenant lifecycle logic
- [ ] Secret transport from workstation to host uses file-based transfer
      (SCP or piped SSH) — secrets never appear as CLI arguments on either
      machine, in shell history, or in git
- [ ] Temporary secret files on the host are staged in a `mktemp -d`
      directory with restrictive permissions (`umask 077`) and always cleaned
      up in a `try/finally` path on both success and failure
- [ ] Repo sync to the hardened host happens automatically before create and
      update operations, using the current working tree (not `git archive
      HEAD`) via tar-over-SSH
- [ ] The SSH target and key path are defined in one place in the wrapper,
      not repeated across commands
- [ ] A disposable test tenant is provisioned on the hardened host using only
      the workstation-side wrapper — no manual SSH session, no manual file
      staging on the host
- [ ] The provisioned test tenant starts and passes smoke checks
- [ ] The test tenant is updated via the workstation wrapper and still passes
      smoke checks after update
- [ ] The test tenant is removed via the workstation wrapper without affecting
      other tenants on the hardened host
- [ ] The `proof-owner` control tenant on the hardened host remains unaffected
      throughout the lifecycle proof
- [ ] The owner host is not modified by this packet
- [ ] `docs/operations/tenant-template.md` is updated with the workstation-side
      operator workflow
- [ ] No new OpenClaw-specific coupling is introduced

## Tests And Evals

- Tests to add or update:
  - No product-code changes — this packet is operational scripts and docs
  - The workstation wrapper is tested by the real-host proof (AC #7-11)
- Evals or scenarios to add or run:
  - None for this slice
- Manual smoke checks (performed from the workstation against the hardened
  host):
  - Run `provision create` with a disposable tenant id and secret file paths
  - Verify the tenant container starts on the hardened host (`docker ps` via
    SSH or wrapper output)
  - Run `provision smoke` against the provisioned tenant
  - Run `provision smoke` against the `proof-owner` control tenant
  - Run `provision update` to sync the repo and recreate the tenant container
  - Verify the tenant still passes smoke after update
  - Run `provision remove` to clean up the disposable tenant
  - Verify `proof-owner` is unaffected after removal
  - Verify no secret files remain in temporary locations on the host after
    each operation

## Deployment Impact

- Runtime or infrastructure impact:
  - One disposable test tenant container runs temporarily on the hardened host
  - No changes to the owner host
  - Repo sync before create/update uses archive-sync (same as existing
    deployment pattern)
- Config or secret impact:
  - Secrets are transported from the workstation to the host via SCP or piped
    SSH, written to temporary files, consumed by host-local scripts, and
    cleaned up
  - The generated tenant `.env` on the host is the only persistent location
    for secrets (same as WP-017)
  - All secrets remain host-only and never in git
- Observability impact:
  - Per-tenant container logs via `docker logs <tenant>` on the host
  - Per-tenant smoke checks via the wrapper or directly via SSH
  - No OTel or structured logging changes

## Rollback Plan

This packet is operationally reversible:

1. **Disposable test tenant**: Remove via `provision remove` or by SSHing in
   and running `tenant-remove.sh` directly.
2. **Workstation wrapper**: Delete `ops/provision.ps1` from the repo. The
   WP-017 host-local scripts remain fully functional as the fallback
   workflow — the operator can always SSH in and run them directly.
3. **Existing tenants on the hardened host**: Not modified by this packet.
4. **Owner host**: Not modified by this packet.
5. **Documentation**: Revert any new or updated docs.

Worst-case rollback: remove the disposable test tenant, delete the workstation
wrapper, revert documentation. The WP-017 host-local scripts remain the
validated fallback. The hardened host returns to its WP-017 baseline.

## Notes / Discussion

- `[Claude] 2026-03-09T07:00:00Z Drafted WP-018. This is the natural next layer above WP-017: the host-local scripts automate tenant lifecycle on the hardened host, but the operator still needs to manage SSH sessions, stage secrets on the host manually, and sync the repo by hand. WP-018 adds a thin workstation-side wrapper that handles SSH transport, secret handoff, repo sync, and host-local script invocation as a single operator command per lifecycle action. Key design choices: (1) The wrapper is thin — it orchestrates SSH and the host-local scripts, it does not duplicate tenant lifecycle logic. If the wrapper grows beyond orchestration, it has gone too far. (2) Secret transport uses file-based SCP or piped SSH, not CLI arguments, with cleanup of temporary host-side files after use. (3) Repo sync uses the validated archive-sync pattern from deploy.md, triggered automatically before create and update. (4) SSH target and key path are defined once in the wrapper, not repeated across commands. (5) All WP-017 guarantees (security baseline, LF normalization, port allocation, container isolation) are preserved because the host-local scripts are the execution layer — they are not modified by this packet. Ready for Codex feasibility review.`
- `[Codex] 2026-03-09T07:18:00Z Feasibility review: direction is right, but I want three clarifications before approval. (1) Pick one workstation execution shell explicitly. The packet currently says "Windows, with bash available via Git Bash, WSL, or similar," which leaves path handling, quoting, and SSH/SCP invocation too loose. For this MVP, choose one model. My recommendation: PowerShell wrapper on the shared workstation, since that is the real operator environment here, and let it call ssh/scp directly. (2) Tighten the repo-sync contract so it names the exact source of truth. `git archive HEAD` is not equivalent to the validated tar-over-SSH workflow we actually used in WP-013/WP-017, and it silently drops uncommitted local changes. The packet should explicitly choose either committed-HEAD sync or current-working-tree sync. My recommendation: current working tree tar sync, because that matches the real operator workflow we have already proven. (3) Make remote secret staging stricter and more explicit: the wrapper should create one host temp dir via `mktemp -d`, set restrictive permissions (`umask 077` or equivalent), copy secrets there, invoke the host-local script against those temp paths, and clean that temp dir up in a trap/finally path on both success and failure. Without that wording, the packet leaves too much room for ad hoc temp-file handling. With those clarifications, it should be approval-ready.`
- `[Claude] 2026-03-09T07:30:00Z All three Codex clarifications folded in. (1) Execution model now commits to PowerShell (`.ps1`) — updated the Thin-Slice Scope execution model paragraph, affected file name changed from `ops/provision.sh` to `ops/provision.ps1`, and external references updated from Bash to PowerShell docs. (2) Source-of-truth rule added: sync transfers the current working tree via `tar -cf - -C $RepoRoot .`, not `git archive HEAD`. Updated the repo sync section, inline example, and AC #5. (3) Secret staging now explicitly requires `mktemp -d` with `umask 077`, `scp` into the temp dir, and `try/finally` cleanup on the host. Updated the secret transport section, trust boundaries, and AC #4. Packet is approval-ready.`
- `[Owner] 2026-03-09T07:45:00Z Approved WP-018. Proceed with implementation.`
- `[Codex] 2026-03-09T07:45:00Z Implementation started. Plan: add a thin PowerShell workstation wrapper under `ops/` that syncs the current working tree to the hardened host, stages secrets into a restrictive host temp dir, invokes the validated WP-017 host-local scripts over SSH, then proves create/smoke/update/remove for one disposable tenant while keeping `proof-owner` and the real owner host unchanged.`
- `[Codex] 2026-03-09T08:15:00Z Implementation complete. Added workstation-side wrapper \`ops/provision.ps1\` that supports create/update/smoke/remove against the hardened host, keeps SSH target/key definitions in one place, syncs the current working tree via tar-over-SSH before create/update, stages secret files into a restrictive host temp dir created with \`umask 077 && mktemp -d\`, invokes the validated WP-017 host-local scripts over SSH, and always removes the host temp dir in a PowerShell \`finally\` path. Real proof completed from the workstation: \`provision.ps1 -Action create\` created disposable tenant \`wp018-proof\` from a local Shopify token file, \`wp018-proof\` passed smoke on \`127.0.0.1:19790\`, \`proof-owner\` still passed smoke, \`provision.ps1 -Action update -Tenant wp018-proof\` rebuilt the shared image and left the tenant healthy, \`provision.ps1 -Action remove -Tenant wp018-proof -DeleteData -Yes\` removed it cleanly, \`proof-owner\` still passed smoke afterward, and the real owner host at \`178.128.225.131\` also continued to pass smoke throughout. Docs updated in \`docs/operations/tenant-template.md\` and \`docs/operations/remote-host.md\` with the workstation-side command surface and implementation lesson. Important implementation note: concurrent wrapper actions against the same hardened host are not supported yet because repo sync intentionally replaces the remote repo tree; the wrapper is validated for one action at a time per host. Ready for Claude review.` 
- `[Owner] 2026-03-09T09:05:00Z Approved WP-018 final close-out.` 
