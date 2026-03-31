# Shared Contracts

Typed cross-runtime contracts live here.

Purpose:

- keep Hermes/OpenClaw adapters and runtime-neutral services aligned
- define the first HTTP JSON seam without coupling it to either runtime
- provide a stable place for request, response, and audit event schemas

Rule:

Contracts may be imported by runtime adapters and services. They must not
depend on runtime-specific modules.

Current `WP-032` contract:

- `shopify-status.ts` defines the first read-only request/response shape used by
  Hermes and the local Shopify domain service
- `policy-broker.ts` defines the first mediation request/response shape used by
  Hermes and the local policy broker
