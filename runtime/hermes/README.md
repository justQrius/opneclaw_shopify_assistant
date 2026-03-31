# Hermes Runtime

Hermes-specific runtime code lives here.

Scope:

- Hermes plugins
- Telegram and runtime-surface wiring
- Hermes-side policy hook integration
- assistant-surface configuration that does not belong in shared services
- Hermes-native persona templates and host-local service clients

Non-scope:

- Shopify business logic
- durable workflow ownership
- cross-runtime shared contracts

Rule:

Hermes adapters may call runtime-neutral services and contracts, but those
services must not import back into `runtime/hermes`.

Current `WP-032` slices here:

- `SOUL.owner-template.md` defines the Hermes-native owner persona
- `shopify_status_client.py` is the first Hermes-side client for the local
  brokered Shopify status path
- `shopify_sync_client.py` submits the brokered `owner refresh-and-brief` flow
  and can optionally poll the workflow service until completion
