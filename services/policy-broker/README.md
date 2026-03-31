# Policy Broker Service

This module will mediate risky or side-effectful requests from the runtime
surface.

Expected role in `WP-032`:

- initial allow/deny/write gating
- structured audit event production
- durable-action handoff toward workflows

The policy broker is a trust boundary, not a UX layer.

Current first slice:

- `POST /v1/policy/execute`
- local-only bind on `127.0.0.1:8788`
- `shopify.status` is forwarded when allowed
- `shopify.syncNow` returns `pending` until the Temporal-backed flow exists
