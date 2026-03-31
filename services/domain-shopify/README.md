# Shopify Domain Service

This module will own runtime-neutral Shopify capability extracted from the
current bridge implementation.

Expected role in `WP-032`:

- expose the first owner-facing boundary used by `owner refresh-and-brief`
- keep Shopify/domain logic out of Hermes-specific Python code
- run locally on the Hermes proof host behind the typed HTTP JSON seam

Current first slice:

- `POST /v1/shopify/status`
- local-only bind on `127.0.0.1:8787`
- implementation reuses `extensions/shopify-assistant/src/status.ts`
