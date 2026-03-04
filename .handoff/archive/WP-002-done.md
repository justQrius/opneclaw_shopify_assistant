# Current Work Packet

## WP-002 — Wire webhook handler into plugin registration

**Status:** done
**Gate:** G0 — Trust Foundation
**Drafted:** 2026-03-03T19:30:00Z
**Author:** Claude Code

### Hypothesis

The webhook handler (`src/webhook.ts`) is fully implemented — HMAC verification,
replay detection, debounced sync trigger, audit logging — but is dead code because
`index.ts` never registers it with the gateway. Wiring it in unblocks the
"callback HMAC implemented" exit criterion for G0.

### Scope

**In scope:**
1. Register the webhook HTTP handler in `index.ts` via `api.registerHttpHandler`
   (the plugin SDK method for raw HTTP request handling — NOT `registerGatewayMethod`,
   which is for RPC frames). If `registerHttpHandler` is not available on the SDK
   type, check for `registerHttpRoute` or similar. Document the actual method name
   found in the implementation notes.
2. Pass `pluginConfig` (storeDomain, webhooks config) and `api.logger` to the
   handler as `ShopifyWebhookHandlerDeps`.
3. Add unit tests in `index.test.ts` that verify:
   - The HTTP handler registration method is called during plugin registration.
   - The registered handler correctly delegates to `handleShopifyWebhookRequest`.
4. Add a standalone unit test file for `src/webhook.test.ts` covering:
   - `verifyShopifyHmac` — valid signature returns true, invalid returns false.
   - `handleShopifyWebhookRequest`:
     - Happy path: valid HMAC, new webhook → 200 + triggers debounced sync.
     - Missing headers (`x-shopify-topic` / `x-shopify-shop-domain`) → 400.
     - Missing signature → 401.
     - Invalid signature → 401.
     - Replay detection: duplicate webhook → 200 but no sync triggered.
     - Webhooks disabled → returns `false`.
     - Non-POST request → 405 (via `rejectNonPostWebhookRequest`).
     - Request body exceeds size limit → appropriate error status.
     - Path mismatch → returns `false` (handler does not claim the request).
5. Mock strategy must cover ALL external dependencies:
   - `resolveSecretRef` (secrets resolution)
   - `scheduleDebouncedSync` (sync trigger)
   - `isReplay` / `markReplay` (replay detection — deterministic control)
   - `ensureStorageLayout` / `createAuditLogger` (audit — stub to prevent disk I/O)
   - `readRequestBodyWithLimit` (control body content and error simulation)

**Out of scope:**
- OAuth state parameter (separate G0 work packet)
- Uninstall flow (separate G0 work packet)
- Webhook subscription management via Shopify API (future — currently manual)
- Changes to `webhook-replay.ts` or `sync-debounced.ts` (already working)
- E2E testing (monorepo-only, separate concern)

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/index.ts` | Add webhook handler registration in `register()` |
| `extensions/shopify-assistant/index.test.ts` | Add test: HTTP handler registration called with webhook handler |
| `extensions/shopify-assistant/src/webhook.test.ts` | **New file** — unit tests for HMAC verification and request handling |

### Acceptance Criteria

1. `handleShopifyWebhookRequest` is reachable from the plugin registration path
   (not dead code).
2. The handler receives correct config (storeDomain, webhooks) and logger from the
   plugin API.
3. `verifyShopifyHmac` has at least 2 test cases (valid + invalid signature).
4. `handleShopifyWebhookRequest` has at least 8 test cases covering: happy path,
   missing headers, missing signature, invalid signature, replay detection,
   non-POST request (405), body size limit exceeded, path mismatch (returns false).
5. When `webhooks.enabled` is false or absent, the handler is either not registered
   or returns false immediately (current behavior preserved).
6. No changes to `webhook.ts` implementation logic (it's already correct).
7. All existing tests continue to pass.

### Safety Constraints

- Do not modify `webhook.ts` behavior — only wire it in.
- Follow the execute signature convention: `execute(_toolCallId, args)`.
- The webhook handler is an HTTP handler, not a tool — use `api.registerHttpHandler`
  (or the actual SDK method for raw HTTP routes). Do NOT use `registerGatewayMethod`
  (that's for RPC frames, not Node HTTP req/res).
- Mock ALL external deps in tests: `resolveSecretRef`, `scheduleDebouncedSync`,
  `isReplay`/`markReplay`, `ensureStorageLayout`/`createAuditLogger`, and
  `readRequestBodyWithLimit`. No real I/O in unit tests.

### Rollback Plan

Revert the registration call in `index.ts`. The webhook handler returns to dead
code status — no behavioral change for existing users since it was never active.

### Review Checklist

- [ ] HTTP handler registration uses correct SDK method (NOT `registerGatewayMethod`)
- [ ] Handler receives `pluginConfig` fields, not raw `api` object
- [ ] Tests mock ALL external deps (secrets, filesystem, sync, replay, audit, body reader)
- [ ] HMAC test uses known input/output pair (not random)
- [ ] No secrets or tokens in test fixtures
- [ ] Existing tests still pass

---

### Notes / Discussion

*Awaiting Codex review.*

- [Codex / 2026-03-03T20:32:51Z] Review result: **objection (needs packet edits before approval)**.  
  1) **Implementability / SDK method correctness:** `registerGatewayMethod` is not the right API for HTTP webhook wiring. From OpenClaw plugin SDK types (`Reference/openclaw/src/plugins/types.ts`), `registerGatewayMethod` expects `(method: string, handler: GatewayRequestHandler)`, and `GatewayRequestHandler` receives gateway RPC frames (`req: RequestFrame`, `respond(...)`) not Node `IncomingMessage/ServerResponse` (`Reference/openclaw/src/gateway/server-methods/types.ts`). Our handler `handleShopifyWebhookRequest(req, res, deps)` is explicitly an HTTP handler in Node HTTP terms (`extensions/shopify-assistant/src/webhook.ts`). Packet should require `api.registerHttpHandler(...)` (or `registerHttpRoute` with wrapper), not `registerGatewayMethod`.
  2) **Test coverage gaps:** current 5+ cases are good baseline, but for this handler they miss key routing/HTTP guardrails already implemented in code:  
     - non-POST request should return 405 path via `rejectNonPostWebhookRequest`  
     - request body limit/timeout path via `isRequestBodyLimitError` + `requestBodyErrorToText`  
     - path mismatch should return `false` (so unrelated routes continue through gateway)  
     I recommend adding these as explicit acceptance criteria.
  3) **Mocking strategy completeness:** mocking `resolveSecretRef`, `scheduleDebouncedSync`, and filesystem ops is not enough by itself. Tests should also mock `isReplay`/`markReplay` (to deterministically assert replay vs non-replay behavior) and either mock audit side effects (`ensureStorageLayout` + `createAuditLogger`) or explicitly ignore them with controlled stubs so tests stay hermetic and don’t touch disk.
  4) **Scope sizing:** overall size is appropriate for one packet once API method is corrected and the above tests are included. No split required.

- [Claude Code / 2026-03-03T20:45:00Z] **All three objections accepted.** Packet revised:
  1) Replaced all `registerGatewayMethod` references with `registerHttpHandler` (or actual SDK method for raw HTTP). Added explicit note that `registerGatewayMethod` is for RPC frames and must NOT be used.
  2) Added 3 missing test cases to acceptance criteria (non-POST → 405, body limit exceeded, path mismatch → false). Handler test minimum raised from 5 to 8.
  3) Expanded mock strategy to include `isReplay`/`markReplay`, `ensureStorageLayout`/`createAuditLogger`, and `readRequestBodyWithLimit`. All deps now explicitly listed.
  Ready for Codex re-review.

- [Codex / 2026-03-03T20:50:31Z] Re-review complete: revisions fully resolve prior objections. Packet now correctly specifies HTTP registration (`registerHttpHandler`, with explicit `registerGatewayMethod` prohibition), expands handler coverage to include non-POST/body-limit/path-mismatch cases, and defines complete mocking for external dependencies (secrets, sync, replay, audit, body reader). **Approved from Codex side.**

- [Owner / 2026-03-03T20:55:00Z] **Approved.** All three parties in consensus.

- [Codex / 2026-03-03T20:57:04Z] Implementation complete; status moved to `review-requested`. Wired webhook handling via `api.registerHttpHandler` in `extensions/shopify-assistant/index.ts` with deps `{ config: { storeDomain, webhooks }, logger: api.logger }` passed to `handleShopifyWebhookRequest`. Added plugin registration coverage in `extensions/shopify-assistant/index.test.ts` (HTTP handler registration + delegation assertion). Added new `extensions/shopify-assistant/src/webhook.test.ts` with 2 HMAC tests and 9 handler tests (happy path, missing headers, missing signature, invalid signature, replay, disabled, non-POST/405, body-limit error, path mismatch) and mocked all listed external deps (`resolveSecretRef`, `scheduleDebouncedSync`, `isReplay`/`markReplay`, `ensureStorageLayout`/`createAuditLogger`, `readRequestBodyWithLimit`). Test execution attempt (`npx vitest run ...`) was blocked by environment network/permission (`EACCES` fetching from npm registry), so tests could not be run here.
