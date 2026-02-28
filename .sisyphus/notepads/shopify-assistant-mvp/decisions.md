## 2026-02-28

- Implemented secret resolution with only built-in Node modules (`node:fs/promises`, `node:child_process`, `node:util`) and a custom `SecretResolutionError` that carries the failing ref and optional `cause`.
- In MVP, per-product revenue is approximated by prorating each order's total revenue across line items by units (no line-item pricing fetched).
- Snapshot writes are serialized with `withLock(meta.json)` and committed via `writeJsonFile()` atomic writes.
- Kept existing tool logic untouched by adapting registrations in `extensions/shopify-assistant/index.ts` to SDK-compliant execute signatures, instead of refactoring each tool module to a new context model.
