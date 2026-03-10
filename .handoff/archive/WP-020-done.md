# Current Work Packet

## Header

- Packet ID: `WP-020`
- Title: Hardened Host Origin And Control UI Hardening
- Status: done
- Gate: `research/29` Stage 2–3 hardening — close the remaining bridge-stage
  security workaround before broader customer-facing use
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — OpenClaw gateway config
  investigation if useful)
- Support scope: isolated investigation only; does not own the main code path
- Research/design support: `Claude Code`
- Created: `2026-03-10T05:00:00Z`
- Updated: `2026-03-10T13:24:29Z`

## Problem

Every hardened-host tenant config includes
`gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true`. This
workaround was introduced in `WP-016` (Issue 12) because the containerized
gateway must bind `lan` (`0.0.0.0`) for Docker port mapping to reach it, which
triggers OpenClaw's Control UI origin validation. The fallback trusts whatever
`Host` header arrives, which is a weaker security posture than an explicit
allowed-origin list or a disabled Control UI.

The workaround has been flagged as "required follow-up before customer-facing
use" in every review since R002 (WP-016), through R003 (WP-017), R004
(WP-018), and R005 (WP-019). With a real merchant tenant (`cleveruseful-beta`)
now running on the hardened host, this is the right time to close it.

## Vision Link

- `research/09` § security invariants: the hosted model should not trust
  spoofable headers for origin validation when a stronger alternative exists
- `research/20` § trust boundaries: "agentic at the product surface,
  deterministic at the trust boundary" — the Control UI binding is a trust
  boundary that should be explicit, not fallback-based
- `research/29` Stage 2–3: hardened-host tenant isolation should be tightened
  before broader beta rollout
- `research/28`: Phase A→B transition requires closing known security gaps

## Hypothesis

If we replace the `dangerouslyAllowHostHeaderOriginFallback` workaround with
an explicit allowed-origin list or a disabled Control UI, we can close the last
documented security gap on the hardened host without breaking existing tenants
or the onboarding flow.

## Thin-Slice Scope

### 1. Validate `allowedOrigins` On The Real Hardened Host

OpenClaw's documented config surface supports
`gateway.controlUi.allowedOrigins` as the explicit origin list for non-loopback
Control UI deployments. This is the default implementation path.

Before updating tenant configs, validate on the real hardened host that a tenant
starts and passes smoke checks with `allowedOrigins` set and
`dangerouslyAllowHostHeaderOriginFallback` removed. If the documented config
key does not work on the actual deployed OpenClaw version, fall back to
disabling the Control UI entirely (see fallback below).

### 2. Default Implementation Path: Explicit Allowed Origins

Each tenant's config generator emits an explicit `allowedOrigins` list using
the tenant's known published loopback port (`TENANT_HOST_PORT`):

```json
{
  "gateway": {
    "controlUi": {
      "allowedOrigins": [
        "http://127.0.0.1:<published-port>",
        "http://localhost:<published-port>"
      ]
    }
  }
}
```

Both `127.0.0.1` and `localhost` are included because operators may use either
form when SSH-tunneling to the tenant's published loopback port. Including both
avoids surprising "origin rejected" behavior depending on how the operator
constructs the tunnel or types the URL.

`dangerouslyAllowHostHeaderOriginFallback` is removed entirely — it must not
appear alongside `allowedOrigins`.

This preserves Control UI access for operator debugging over SSH tunnel while
eliminating Host-header trust.

**Fallback — Disable Control UI:**
Only if the real hardened host disproves the documented `allowedOrigins`
behavior (e.g., the deployed OpenClaw version is too old or the key is
rejected), disable the Control UI entirely for hardened-host tenant containers.
The gateway's core functionality (tools, webhooks, agent, token auth) is
unaffected — only the browser-based web interface is removed.

### 3. Update Config Generator

Modify `ops/render-tenant-config.py` to emit the chosen replacement instead of
the current workaround. The change is in the `gateway.controlUi` block
(currently line 16).

The generator needs access to the tenant's published loopback port for the
origin URLs. This is already available as `TENANT_HOST_PORT` in the tenant env,
which `tenant-create.sh` sets. The generator may need a new env var input or
the port can be derived from the existing env context.

### 4. Update Existing Tenant Configs On The Hardened Host

The two existing hardened-host tenants need their configs updated:

- `proof-owner` — current config has the workaround
- `cleveruseful-beta` — current config has the workaround

For each tenant:
1. Generate a new `openclaw.json` with the replacement config
2. Replace the existing config in the mounted tenant home
3. Restart the tenant container
4. Run smoke checks

### 5. Verify End-To-End

After the change:

- Both existing tenants pass smoke checks
- A new disposable tenant can be provisioned with the new config (no workaround)
  and passes smoke checks
- The onboarding flow still works (newly onboarded tenants get the safe config)
- If explicit origins were chosen: the Control UI is accessible over SSH tunnel
  to the published loopback port
- The real owner host on the learning host is unaffected (it does not use
  containers or the workaround)

### 6. Documentation

- Update `docs/operations/tenant-template.md`:
  - Replace the `dangerouslyAllow...` section with the chosen model
  - Document how the origin/binding model works for new tenants
- Update `docs/operations/remote-host.md`:
  - Update Issue 12 resolution to reference the new model
  - Or add a new issue entry for the resolution
- Record the chosen model in `.handoff/DECISIONS.md`

## Out Of Scope

- Owner-tenant migration from the learning host to the hardened boundary
- Broader onboarding automation beyond what WP-019 delivered
- Changes to the learning host (it doesn't use containers or this workaround)
- OpenClaw gateway or plugin code changes
- Changing the `--bind lan` strategy (the container still binds `lan` for port
  mapping — only the origin validation changes)
- Full Control UI redesign or access-control overhaul
- Changes to the onboarding service (`ops/onboarding/`)
- Changes to host-local provisioning scripts beyond `render-tenant-config.py`

## Affected Areas

- Files:
  - Modified: `ops/render-tenant-config.py` — replace `controlUi` block
  - Modified: `docs/operations/tenant-template.md` — update origin/binding
    section
  - Modified: `docs/operations/remote-host.md` — update or extend Issue 12
  - Modified: `.handoff/DECISIONS.md` — record chosen model
- Systems:
  - hardened host: existing tenant configs regenerated and containers restarted
- Trust boundaries:
  - Control UI origin validation moves from Host-header fallback to explicit
    origins or disabled UI — this is a trust boundary tightening, not a
    relaxation

## References

### Internal

- `research/09-security-and-access.md` — security invariants, trust boundaries
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md` —
  trust boundary doctrine
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md` —
  platform layers
- `research/28-execution-roadmap-and-program-plan.md` — Phase A→B transition
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` —
  Stage 2–3 hardening
- `docs/operations/tenant-template.md` — current workaround at lines 476–492
- `docs/operations/remote-host.md` — Issue 12 (lines 296–306)
- `docs/operations/deploy.md` — deployment baseline
- `docs/operations/rollback.md` — rollback procedures
- `.handoff/DECISIONS.md` — D007 container-per-tenant boundary
- `.handoff/REVIEWS.md` — R002 (line 46), R003 (line 63), R004 (line 81),
  R005 (line 132) — all flag this as required follow-up
- `.handoff/RELEASES.md` — REL-001 follow-up (line 38)
- `ops/render-tenant-config.py` — current config generator (line 16)
- `ops/containers/openclaw-tenant/entrypoint.sh` — container bind strategy

### External

- OpenClaw gateway documentation for `gateway.controlUi.allowedOrigins` config
  key (documented as required for non-loopback Control UI deployments)

## Acceptance Criteria

1. `dangerouslyAllowHostHeaderOriginFallback` is removed from
   `ops/render-tenant-config.py` and does not appear in any newly generated
   tenant config
2. The replacement config uses `gateway.controlUi.allowedOrigins` with both
   `http://127.0.0.1:<port>` and `http://localhost:<port>` for each tenant's
   published loopback port. If this does not work on the real host, the
   fallback is a disabled Control UI. The choice is documented with rationale
   in `.handoff/DECISIONS.md`
3. Existing tenant `proof-owner` on the hardened host passes smoke checks after
   the config update and container restart
4. Existing tenant `cleveruseful-beta` on the hardened host passes smoke checks
   after the config update and container restart
5. A new disposable tenant provisioned via `provision.ps1` receives the safe
   config (no workaround) and passes smoke checks
6. The disposable proof tenant is removed after verification without affecting
   existing tenants
7. **Positive proof:** the generated tenant config for each active hardened-host
   tenant contains `allowedOrigins` with the correct origin values (or disabled
   UI), and the Control UI responds correctly over SSH tunnel at
   `http://127.0.0.1:<published-port>` when explicit origins are used
8. **Negative proof:** `dangerouslyAllowHostHeaderOriginFallback` does not
   appear in any active hardened-host tenant's `openclaw.json` after config
   regeneration — verified by explicit grep/inspection of every tenant config
   on the host
9. The real owner host on the learning host is unaffected and passes smoke
   checks
10. The onboarding flow on the hardened host remains functional (public
    `/onboard` page, OAuth callback, pending queue) — the onboarding service
    container is not modified
11. Updated `docs/operations/tenant-template.md` replaces the workaround
    section with the chosen model
12. Updated `docs/operations/remote-host.md` records the resolution of Issue 12
13. Rollback: reverting `render-tenant-config.py` and regenerating tenant
    configs re-enables the old workaround without data loss or tenant
    disruption

## Tests And Evals

- Tests to add or update: none (no plugin code changes)
- Evals or scenarios to add or run: none
- Manual smoke checks:
  - `proof-owner` smoke passes after config update and restart
  - `cleveruseful-beta` smoke passes after config update and restart
  - Disposable proof tenant provisioned with new config passes smoke
  - Disposable proof tenant removed cleanly
  - If explicit origins: Control UI responds over SSH tunnel at
    `http://127.0.0.1:<published-port>` for at least one tenant
  - Real owner host smoke passes (unaffected)
  - Onboarding service `/onboard` page loads
  - Onboarding service `/onboard/pending` accessible on host loopback only
  - Positive: inspect each active tenant `openclaw.json` and confirm it
    contains `allowedOrigins` with the correct port-specific values (or
    disabled UI if fallback was used)
  - Negative: grep all active tenant `openclaw.json` files on the hardened
    host and confirm `dangerouslyAllowHostHeaderOriginFallback` appears in
    none of them

## Deployment Impact

- Runtime or infrastructure impact:
  - Existing tenant containers on the hardened host are restarted (brief
    downtime per tenant during restart)
  - No new containers or infrastructure added
- Config or secret impact:
  - Tenant `openclaw.json` files are regenerated with the new Control UI model
  - No new secrets required
- Observability impact:
  - None beyond existing container logs

## Rollback Plan

- Revert `ops/render-tenant-config.py` to emit
  `dangerouslyAllowHostHeaderOriginFallback: true`
- Regenerate tenant configs for affected tenants on the hardened host
- Restart tenant containers
- Run smoke checks to confirm they pass
- The workaround is restored with no data loss — tenant state, env files, and
  onboarding pending/provisioned entries are unaffected by config-only changes

## Notes / Discussion

- `[Claude] 2026-03-10T05:00:00Z` Initial draft. This packet closes the last
  documented security workaround on the hardened host, flagged as required
  follow-up in every review since R002. The scope is deliberately narrow: only
  the Control UI origin validation changes. The container still binds `lan` for
  Docker port mapping; the gateway API, token auth, webhooks, and plugin tools
  are all unaffected. The two acceptable strategies are (a) explicit allowed
  origins using the already-known published loopback port, or (b) disabling
  the Control UI entirely. Strategy (a) is preferred because it preserves
  operator debugging access over SSH tunnel, but (b) is acceptable if OpenClaw
  doesn't support explicit origins. The investigation step at the start of
  implementation determines which strategy is viable. The change surface is
  small — one line in `render-tenant-config.py` plus config regeneration for
  two existing tenants — but the proof requires real-host verification for all
  existing tenants plus a disposable proof tenant to confirm new provisioning
  generates the safe config.
- `[Claude] 2026-03-10T05:30:00Z` Folded all three Codex feasibility
  clarifications into the packet body. (1) `allowedOrigins` is now the default
  implementation path, not a conditional. The investigation step (Section 1)
  is now a validation of the documented `allowedOrigins` behavior on the real
  host, with disable-UI as fallback only if the real host disproves it.
  Updated Sections 1 and 2, acceptance criterion 2, and external references.
  (2) The exact operator origin is now explicit: both `http://127.0.0.1:<port>`
  and `http://localhost:<port>` are included in the generated allowlist so
  operators don't get surprising "origin rejected" behavior depending on tunnel
  construction. Updated Section 2, acceptance criterion 2, and the test section.
  (3) Acceptance criterion 7 is now split into positive proof (config contains
  `allowedOrigins` with correct values + Control UI responds over tunnel) and
  negative proof (criterion 8: `dangerouslyAllowHostHeaderOriginFallback` does
  not appear in any active tenant config, verified by explicit grep). The tests
  section now also includes both positive and negative inspection steps. Total
  acceptance criteria moved from 12 to 13.
- `[Codex] 2026-03-10T05:18:00Z` Feasibility review: direction is right and the packet is close, but I want three clarifications folded in before approval. (1) The investigation result should now be reflected in the packet itself: current OpenClaw docs explicitly document `gateway.controlUi.allowedOrigins` and say it is required by default for non-loopback Control UI deployments. That means the packet should treat explicit allowed origins as the default implementation path, and treat “disable Control UI” only as a fallback if the real hardened host disproves the documented behavior. (2) The packet should make the exact operator origin explicit in scope and acceptance criteria so the implementation doesn’t drift between `127.0.0.1` and `localhost`. Since the intended operator path is SSH tunneling to the tenant’s published loopback port, the clean default is `http://127.0.0.1:<published-port>` for each tenant. If we think operators may use `http://localhost:<port>` interchangeably, that should be stated explicitly and added to the generated allowlist. (3) Acceptance criterion 7 is too weak as written because “Control UI is accessible over SSH tunnel” could still accidentally pass with the dangerous fallback left on. The packet should require a positive proof that the generated tenant config contains only the explicit safe model (`allowedOrigins` or disabled UI), and a negative proof that `dangerouslyAllowHostHeaderOriginFallback` is absent from all active hardened-host tenant configs after regeneration. With those clarifications, it should be approval-ready.`
- `[Owner] 2026-03-10T05:45:00Z` Approved.`
- `[Codex] 2026-03-10T05:50:00Z` Starting implementation. Plan: switch the hardened-host config generator from `dangerouslyAllowHostHeaderOriginFallback` to explicit `allowedOrigins`, regenerate existing tenant configs using their published loopback ports (including a host-port backfill path for pre-WP-017 tenants like `proof-owner`), verify smoke/onboarding still pass, then prove the safe model with a disposable tenant and document the resolution.`
- `[Codex] 2026-03-10T06:15:00Z` Implementation complete. Replaced the hardened-host config generator fallback with explicit `gateway.controlUi.allowedOrigins` in `ops/render-tenant-config.py`, and passed `TENANT_HOST_PORT` into the renderer from `ops/tenant-create.sh` so new tenants get the safe model automatically. On the hardened host, backfilled `TENANT_HOST_PORT=19789` into `proof-owner`'s env, regenerated `proof-owner` and `cleveruseful-beta` configs through the shared renderer, restarted both containers, and re-ran smoke checks successfully. Positive proof: all active hardened-host tenant configs now contain `allowedOrigins` with both `http://127.0.0.1:<port>` and `http://localhost:<port>` for their published loopback ports, and an actual SSH tunnel from the workstation to `proof-owner` returned `200` for both `http://127.0.0.1:29789/` and `http://localhost:29789/`. Negative proof: explicit grep on `/srv/openclaw-tenants/*/home/.openclaw/openclaw.json` returned no remaining `dangerouslyAllowHostHeaderOriginFallback`. Disposable proof: provisioned `wp020-proof` via `provision.ps1`, verified it received the safe config and passed smoke on `127.0.0.1:19791`, then removed it cleanly without affecting `proof-owner` or `cleveruseful-beta`. Safety checks also passed: the onboarding flow on the hardened host still returned `200` on `/onboard` with an empty pending queue, and the real owner host remained healthy.`
- `[Codex] 2026-03-10T13:21:20Z` Follow-up for R006 non-blocking observation: re-ran the workstation SSH tunnel proof using the published loopback port itself (`ssh -L 19789:127.0.0.1:19789 ...`) instead of an alternate local port. Confirmed `proof-owner` returns `200` at both `http://127.0.0.1:19789/` and `http://localhost:19789/`, and also returns `200` when the requests carry matching `Origin` headers for those same-port URLs. This removes the ambiguity in the earlier `29789` check and aligns the durable proof with the documented operator tunnel model.`
- `[Owner] 2026-03-10T13:24:29Z` Final approval granted. Close and archive WP-020.`
