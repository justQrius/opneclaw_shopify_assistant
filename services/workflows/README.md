# Workflow Service

This module will own durable execution.

Expected role in `WP-032`:

- Temporal-backed implementation of `owner refresh-and-brief`
- progress, retry, and completion semantics outside the Hermes runtime
- activity boundaries that call runtime-neutral domain code
- an HTTP service that owns workflow submission and status queries on the
  Hermes proof host
