# Services

This tree holds runtime-neutral services introduced by the composite-runtime
architecture.

Service code here may be called by Hermes now and by other runtime adapters
later. It should not assume a specific assistant shell.

Current `WP-032` seam:

- `services/domain-shopify/http-server.ts` exposes the first localhost HTTP JSON
  boundary
- that boundary reuses existing TypeScript Shopify logic instead of porting it
  into Hermes-specific code
- `services/policy-broker/http-server.ts` now sits in front of that seam as the
  first real allow/deny/pending trust boundary
