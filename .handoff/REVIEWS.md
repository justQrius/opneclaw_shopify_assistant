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

### R005 - WP-019 customer onboarding / store connection MVP review (2026-03-10T04:30:00Z)

- Packet: `WP-019`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered the first customer-facing onboarding seam: a minimal
    Node.js service (388 lines, zero external dependencies) that handles
    Shopify OAuth token exchange, post-exchange verification, and secure
    per-merchant token storage on the hardened host
  - the onboarding service runs as an isolated Docker container with its own
    Caddyfile for HTTPS termination; it shares no networks or state with
    tenant containers
  - security implementation is strong: timing-safe HMAC validation, 24-byte
    random CSRF state with TTL and one-time-use consumption, strict
    `*.myshopify.com` domain validation preventing open redirects, safe path
    sanitization, and HTML escaping on all user-facing output
  - post-exchange token verification (scope-set check + shop identity API
    call) prevents storing unusable or mis-scoped tokens, as required by
    Codex feasibility clarification 3
  - the `/onboard/pending` operator endpoint has two independent privacy
    boundaries: Caddy path allowlist excludes it (404), and Docker publishes
    it only on `127.0.0.1:19801`
  - the `shpat_` token stays server-side throughout the entire chain (OAuth
    callback → pending directory → `tenant-create.sh` → tenant `.env`),
    as required by Codex feasibility clarification 1 and `D008`
  - the `-RemoteShopifyTokenPath` addition to `provision.ps1` is clean and
    minimal: one new parameter, mutual exclusivity guard, conditional token
    path selection (~5 lines additive in the create block)
  - real end-to-end proof succeeded: OAuth for `cleveruseful.myshopify.com`,
    verified pending token with all four read scopes, provisioning from
    host-side path, smoke on `127.0.0.1:19790`, first Telegram message
    (`messageId 28`), `proof-owner` and real owner host both healthy
  - three new real-host operational issues (20–22) were documented honestly
    in `docs/operations/remote-host.md`: Partners app redirect URL release,
    Docker loopback vs in-container remote address, PowerShell tar pipeline
    corruption
  - the tar-over-pipe sync in `Sync-RepoWorkingTree` was also refactored to
    temp-file-plus-scp to fix Issue 22 (binary corruption on real path);
    this goes slightly beyond the scoped `-RemoteShopifyTokenPath` change
    but is a necessary bug fix, well-documented, and does not change
    provisioning semantics
  - `buildAuthorizeUrl` does not include `grant_options[]=offline` as the
    packet scope specified; functionally correct since Shopify defaults to
    offline tokens, but adding it explicitly would be a useful safety belt
  - no OpenClaw plugin changes, no host-local provisioning script changes
- Required follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback`
    workaround before broader customer-facing use
  - consider adding `grant_options[]=offline` to the OAuth URL as an
    explicit safety belt for permanent access tokens
  - if the sslip.io hostname changes (host IP change), the Shopify Partners
    app redirect URL must be updated and released before OAuth will work
    again (Issue 20)
