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
