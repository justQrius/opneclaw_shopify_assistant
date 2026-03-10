# Review Log

Use this file to record durable review outcomes for active and completed work.

## Entry Format

### RXXX - Title (UTC timestamp)

- Packet:
- Reviewer:
- Review type:
- Outcome:
- Key findings:
- Required follow-up:

## Entries

### R001 - WP-015 tenant template review (2026-03-08T16:18:00Z)

- Packet: `WP-015`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered a repeatable tenant template validated on the real host
  - tenant template docs are concrete and operator-usable
  - remaining same-user host isolation gap is documented honestly instead of overclaimed
  - no code changes or new OpenClaw-specific coupling were introduced
- Required follow-up:
  - future hardening packet for stronger host-level isolation
  - future onboarding/provisioning work should build on `docs/operations/tenant-template.md`

### R002 - WP-016 host-level isolation hardening review (2026-03-09T02:44:35Z)

- Packet: `WP-016`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet closed the primary same-user filesystem isolation gap documented in `WP-015` and `D006`
  - separate hardened Docker host proved stronger filesystem, process, and network isolation without touching the working owner host
  - container artifacts stayed minimal and fail-fast, with hardened-host issues 10-14 documented in `docs/operations/remote-host.md`
  - remaining gaps are recorded honestly, especially the temporary `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true` workaround
  - non-blocking image-size observation was addressed by tightening `.dockerignore` to an allowlist-style runtime context
- Required follow-up:
  - replace the hardened-host Control UI host-header fallback with explicit allowed origins or a different network binding strategy before customer-facing use
  - turn the validated hardened boundary into repeatable onboarding / provisioning work for future tenants

### R003 - WP-017 hardened tenant provisioning review (2026-03-09T06:10:00Z)

- Packet: `WP-017`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet turned the validated WP-016 manual hardened-host lifecycle into reusable operator scripts for create, update, remove, and smoke-check
  - real-host proof succeeded for disposable tenant `wp017-proof` without affecting `proof-owner` or the real owner host
  - the scripts enforce the per-tenant security baseline automatically, including generated gateway tokens, `tools.deny`, and LF-normalized file generation
  - the review observation about the inline config template was addressed by extracting config rendering into `ops/render-tenant-config.py`
  - four new real-host provisioning issues were documented in the ops docs instead of being hidden
- Required follow-up:
  - build the next packet around onboarding / provisioning beyond operator-only SSH workflows
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before customer-facing use

### R004 - WP-018 operator onboarding / provisioning flow review (2026-03-09T08:45:00Z)

- Packet: `WP-018`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered a thin PowerShell workstation-side wrapper that reduces each tenant lifecycle action to a single operator command — no manual SSH sessions, no manual secret staging on the host
  - the wrapper is genuinely thin (257 lines of pure orchestration) — it contains zero tenant lifecycle logic; all config generation, port allocation, container management, and security baseline enforcement stay in the WP-017 host-local scripts
  - secure secret transport uses `mktemp -d` with `umask 077`, `scp` into the temp dir, and `try/finally` cleanup — no secrets appear as CLI arguments on either machine
  - repo sync transfers the current working tree (not `git archive HEAD`) via tar-over-SSH with `.git` exclusion, matching the validated WP-013/WP-017 operator workflow
  - real workstation-to-host lifecycle proof succeeded for `wp018-proof` (create, smoke, update, remove) without affecting `proof-owner` or the real owner host
  - SSH quoting uses the canonical `'"'"'` single-quote escape pattern for shell injection prevention
  - implementation lesson about serialized provisioning actions was documented honestly as Issue 19 in `docs/operations/remote-host.md`
  - no host-local scripts were modified; no plugin or product-code changes
- Required follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before customer-facing use
  - if new `ops/` scripts are added in future packets, the `Sync-RepoWorkingTree` chmod list in `provision.ps1` will need to be extended to cover them
