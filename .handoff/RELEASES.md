# Release Log

Use this file to record meaningful deployable changes.

## Entry Format

### REL-XXX - Title (UTC timestamp)

- Version or identifier:
- Scope:
- Risk:
- Deploy notes:
- Rollback notes:
- Follow-up:

## Entries

### REL-001 - WP-019 onboarding MVP (2026-03-10T04:10:00Z)

- Version or identifier: `WP-019`
- Scope:
  - minimal Shopify OAuth onboarding service on the hardened host
  - host-side pending/provisioned token storage for merchant onboarding
  - additive `-RemoteShopifyTokenPath` support in `ops/provision.ps1`
  - operator docs for onboarding -> provision -> first-message flow
- Risk:
  - moderate, because it adds a new public HTTPS OAuth surface on the hardened host
  - low impact on existing tenants, which remain isolated from the onboarding service
- Deploy notes:
  - onboarding requires a Shopify Partners app with the hardened-host onboarding URL and callback URL released in app config
  - onboarding service runs in its own Docker container on the hardened host
  - `/onboard/pending` must remain host-loopback only; public access stays blocked through Caddy routing
- Rollback notes:
  - stop/remove the onboarding and onboarding-caddy containers
  - existing tenants remain unaffected
  - pending entries can be removed or left in place on the hardened host
- Follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before broader customer-facing use
  - plan the next reduction in operator mediation without breaking the server-side token boundary
