# Current Work Packet

## WP-006 — Webhooks: Close Sync Execution Gap, Idempotent Subscription Setup, Docs, and Tests

**Status:** complete
**Gate:** G1 (new persistent runtime behavior + external API mutation)
**Drafted:** 2026-03-04T17:49:44Z
**Revised:** 2026-03-04T19:39:21Z
**Author:** Codex (planner role by owner request)

---

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for full project conventions and collaboration rules.

**What happened before this packet:**
- WP-002: Wired webhook route into plugin registration
- WP-003: Added `app/uninstalled` topic routing + tenant cleanup
- WP-004: Test infrastructure stabilized
- WP-005: Live operational validation completed; confirmed webhook route wiring works, but webhooks were not enabled in live config during that run

---

### Hypothesis

Webhook ingestion is implemented but incomplete as a usable feature:

1. `scheduleDebouncedSync` persists `sync-schedule.json` after webhook receipt, but there is no automatic poller invoking `executeScheduledSync`, so webhook-triggered sync execution can stall.
2. No plugin tool exists to register webhook subscriptions in Shopify.
3. Docs do not explain webhook setup/config/testing.
4. Prior proposal did not define sufficient test coverage, idempotency behavior, or external-state rollback.

Completing these gaps makes webhooks functional, safe to re-run, and operable.

---

### Scope

#### Change 1 — Add webhook schedule consumer poller (`index.ts`)

Implement a guarded poller that calls `executeScheduledSync(storeKey, { pluginConfig })`.

Requirements:
1. Poller starts only when `webhooks.enabled === true` and `storeDomain` is valid.
2. Guard against duplicate timers (single active timer per plugin instance).
3. Poller errors are caught and logged (`warn`) and do not crash gateway/plugin.
4. Poller is cleaned up on gateway shutdown lifecycle (`api.on("gateway_stop", ...)`) and before re-initialization if needed.

#### Change 2 — Add idempotent Shopify webhook setup module (`src/webhook-setup.ts`)

Create module that:
1. Lists existing webhook subscriptions from Shopify.
2. Normalizes target callback URL from config (`webhookPublicUrl` + configured webhook path).
3. For required topics, skips creation when matching subscription already exists (`topic + callbackUrl` match).
4. Creates only missing topics via `webhookSubscriptionCreate`.
5. Returns per-topic structured result:
   - `{ topic, ok, action: "existing" | "created" | "failed", id?, error? }`

Target topics:
- `PRODUCTS_UPDATE`
- `ORDERS_CREATE`
- `ORDERS_UPDATED`
- `APP_UNINSTALLED`

Failure behavior:
- Do not throw for per-topic failures; report in result entries.
- Only throw for unrecoverable initialization issues (for example malformed base config), and sanitize secrets in thrown messages.

#### Change 3 — Add `shopify.setupWebhooks` tool (`index.ts`)

Register new tool with signature `execute(_toolCallId: string, _args: unknown)`.

Tool responsibilities:
1. Validate config preconditions:
   - `webhooks.enabled === true`
   - `webhooks.secret` configured
   - `webhookPublicUrl` set and valid
2. Validate URL rules at tool-time (not startup):
   - absolute URL
   - `https:` required
   - normalized without trailing slash before composing callback URL
3. Resolve admin API token via `resolveSecretRef`.
4. Call `setupWebhookSubscriptions`.
5. Return summary including counts (`created`, `existing`, `failed`) and per-topic results.
6. Redact token from any surfaced error text.

Optional argument allowed if useful for safe ops:
- `dryRun?: boolean` (plan-only: list/compare, do not create)

#### Change 4 — Config schema update (`openclaw.plugin.json` + type)

Add optional `webhookPublicUrl?: string` to `ShopifyConfig` and to schema `properties` + `uiHints`.

Constraints:
1. Must NOT be added to `required`.
2. Keep startup compatibility (`additionalProperties: false` still satisfied by adding the property).
3. Validation of URL strictness remains tool-time in `shopify.setupWebhooks`.

#### Change 5 — Documentation (`SKILL.md`)

Add webhook section covering:
1. What webhook mode changes operationally vs periodic refresh.
2. Required scope: `write_webhook_subscriptions`.
3. Secret generation and env/config wiring.
4. Public URL setup (including Tailscale funnel example).
5. Calling `shopify.setupWebhooks`.
6. Local signed curl smoke test.
7. Idempotency note: rerun should report existing subscriptions.
8. Troubleshooting.

#### Change 6 — Test coverage expansion

Add/extend tests beyond registration assertions:

1. `src/webhook-setup.test.ts` (new)
   - callback URL composition and normalization
   - existing-subscription detection
   - create-missing-only behavior
   - per-topic `userErrors`
   - transport/HTTP error mapping
2. `index.test.ts`
   - `shopify.setupWebhooks` tool registration and config-precondition failures
   - poller start condition (`webhooks.enabled === true`) and no-start condition
   - duplicate timer guard and cleanup hook behavior
3. Existing suites remain green (`npm test`).

---

### Out of Scope

- End-to-end webhook delivery from Shopify production traffic during this packet.
- New alert semantics or query/reporting logic.
- Auto-renewal/reconciliation against arbitrary historical subscription drift beyond exact `topic + callbackUrl` idempotency policy.
- Changing OpenClaw core/gateway code.

---

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/index.ts` | Poller lifecycle + `shopify.setupWebhooks` tool + `ShopifyConfig` type update |
| `extensions/shopify-assistant/src/webhook-setup.ts` | **NEW** idempotent Shopify subscription orchestration |
| `extensions/shopify-assistant/src/webhook-setup.test.ts` | **NEW** coverage for listing/skip/create/error flows |
| `extensions/shopify-assistant/openclaw.plugin.json` | Add optional `webhookPublicUrl` property and UI hints |
| `extensions/shopify-assistant/SKILL.md` | Add webhook setup/ops section |
| `extensions/shopify-assistant/index.test.ts` | Poller + new tool behavior tests |

---

### Acceptance Criteria

**Polling execution gap**
1. A single poller is active only when `webhooks.enabled === true`.
2. Poller invokes `executeScheduledSync` on interval and catches/logs errors.
3. Poller is disposed on gateway stop and not duplicated across repeated init paths.

**Idempotent setup behavior**
4. `shopify.setupWebhooks` can be run repeatedly without creating duplicate subscriptions for same `topic + callbackUrl`.
5. Tool output distinguishes `created` vs `existing` vs `failed` per topic.
6. Required topics are all processed (`PRODUCTS_UPDATE`, `ORDERS_CREATE`, `ORDERS_UPDATED`, `APP_UNINSTALLED`).

**Validation + safety**
7. Tool returns actionable config errors when webhooks are disabled/misconfigured.
8. `webhookPublicUrl` is validated as absolute HTTPS URL at tool-time.
9. No token value appears in returned errors/logs/details.

**Schema/docs**
10. `webhookPublicUrl` exists in schema and UI hints, but is not required.
11. `SKILL.md` includes complete webhook setup + troubleshooting flow.

**Tests**
12. New webhook setup tests exist and pass.
13. Index tests cover poller lifecycle and setup tool preconditions.
14. Full test suite passes after implementation.

---

### Safety Constraints

- Never commit secrets (Shopify token, webhook secret, chat IDs, store identifiers).
- Do not modify OpenClaw core code.
- Do not make startup depend on `webhookPublicUrl`.
- Preserve tool execute signature contract (`_toolCallId, args`).
- Poller must be bounded (single timer) and cleanup-aware.
- Tool/network errors must sanitize token values.

---

### Rollback Plan

Before implementation:
```bash
PRE_WP006_HEAD=$(git rev-parse HEAD)
echo "Pre-WP006 HEAD: $PRE_WP006_HEAD"
```

If code changes need rollback:
```bash
git reset --hard "$PRE_WP006_HEAD"
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

External Shopify state rollback (if subscriptions were created):
1. Use IDs returned by `shopify.setupWebhooks` results to remove created subscriptions (via Shopify Admin or GraphQL delete mutation).
2. If IDs were not captured, list webhook subscriptions in Shopify admin and remove callback URLs for this gateway.
3. Re-run `shopify.setupWebhooks` only after code/config is corrected.

---

### Review Checklist

- [ ] Poller has explicit single-timer guard and lifecycle cleanup
- [ ] Poller runs only when `webhooks.enabled === true`
- [ ] `shopify.setupWebhooks` is idempotent against existing subscriptions
- [ ] `webhookPublicUrl` is absolute HTTPS and normalized correctly
- [ ] Token redaction verified in tool failure paths
- [ ] `openclaw.plugin.json` updated without adding required-key regression
- [ ] `SKILL.md` webhook section added and accurate
- [ ] `src/webhook-setup.test.ts` added with list/skip/create/error cases
- [ ] `index.test.ts` includes poller + tool precondition coverage
- [ ] Full tests pass

---

### Notes / Discussion

- [Codex / 2026-03-04T17:49:44Z] Previous WP-006 draft review found six blockers: insufficient tests, missing idempotency policy, rollback ignored external Shopify state, interval lifecycle under-specified, missing URL validation rules, and inconsistent status labeling.
- [Codex / 2026-03-04T17:49:44Z] This revised draft resolves those blockers and keeps status as `draft` pending Claude + Owner approval before implementation.
- [Codex / 2026-03-04T17:54:37Z] Final approval-readiness pass: packet is implementation-ready with no blocking gaps found. Non-blocking hardening suggestion: add a rollback precheck (`git status --porcelain`) before `git reset --hard` to avoid accidental loss of unrelated local edits.
- [Codex / 2026-03-04T17:54:37Z] Suggested sign-off wording:
  - Claude reviewer line: `[Claude Code / <UTC-ISO>] Re-review complete. No blocking objections. WP-006 is approved from Claude side.`
  - Owner approval line: `[Owner / <UTC-ISO>] Final approval granted. WP-006 status set to approved. Codex may begin implementation.`
- [Owner / 2026-03-04T17:58:15Z] Final approval granted. WP-006 status set to approved. Codex may begin implementation.
- [Codex / 2026-03-04T18:05:59Z] Implementation complete; status moved to `review-requested`. Delivered changes:
  - Runtime gap fix: added guarded webhook poller in `index.ts` that runs `executeScheduledSync` every 2 minutes only when `webhooks.enabled === true`, with duplicate-timer protection, warning-level error handling, and `gateway_stop` cleanup.
  - New tool + integration module: added `shopify.setupWebhooks` tool in `index.ts` and new `src/webhook-setup.ts` for idempotent Shopify subscription setup (list existing HTTP webhooks, skip existing `topic + callbackUrl`, create only missing topics, structured per-topic results).
  - Config/schema sync: added optional `webhookPublicUrl?: string` to `ShopifyConfig`; added `webhookPublicUrl` to `openclaw.plugin.json` `properties` + `uiHints` (not required).
  - Documentation: added SKILL.md section `Step 6b: Enable Near-Real-Time Webhooks (Optional)` with scope requirement, config/env, registration flow, signed curl smoke test, idempotency note, and troubleshooting.
  - Tests: replaced/expanded `index.test.ts` to cover `shopify.setupWebhooks`, poller start/no-start/lifecycle, and token redaction path; added new `src/webhook-setup.test.ts` covering URL normalization, existing-subscription skip behavior, list-failure handling, GraphQL `userErrors`, and transport/GraphQL mutation errors.
  - Verification: `npm test` passes (`8` files, `76` tests, all green).
- [Codex / 2026-03-04T18:18:32Z] Follow-up verification after external review/fix:
  - Reproduced/validated final test state on current tree: `npm test` now passes (`8` files, `76` tests).
  - Confirmed concurrent-overlap guard in `src/sync-debounced.ts` resolves the previously failing overlap test.
  - Remaining notes are non-blocking scope decisions: `dryRun` remains optional/unimplemented; poller start condition checks non-empty `storeDomain` (full config validity is enforced at tool-time paths).
- [Codex / 2026-03-04T18:24:07Z] Addressed the two follow-up gaps:
  - Added `dryRun` support to `shopify.setupWebhooks` (`index.ts` parameters + execution path) and `setupWebhookSubscriptions` (`src/webhook-setup.ts`) so missing topics are returned as `action: "planned"` without Shopify mutations.
  - Tightened poller startup gate in `index.ts`: poller now requires `webhooks.enabled === true` **and** `storeDomain` ending in `.myshopify.com`.
  - Added tests for both changes: dry-run behavior (`src/webhook-setup.test.ts`, `index.test.ts`) and invalid-storeDomain poller no-start (`index.test.ts`).
  - Re-verified: `npm test` passes (`8` files, `79` tests).
- [Codex / 2026-03-04T19:27:18Z] Live deployment validation executed on this host after implementation:
  - Enabled webhook config in live OpenClaw plugin entry (`~/.openclaw/openclaw.json`) and added `SHOPIFY_WEBHOOK_SECRET` to `~/.openclaw/.env` (with timestamped backups created before edits), then restarted gateway with required tsx cache clear.
  - Verified gateway + tool loading live:
    - `shopify.ping` => HTTP 200 `pong`
    - `shopify.setupWebhooks` dry-run => HTTP 200 (`planned: 4`)
  - Ran `shopify.setupWebhooks` apply mode => HTTP 200 (`created: 4`, `failed: 0`) and then dry-run idempotency => HTTP 200 (`existing: 4`, `planned: 0`, `failed: 0`).
  - Sent signed local `orders/create` webhook requests to `/webhooks/shopify`:
    - first request => HTTP 200 `ok`, audit `processed:true`
    - immediate replay => HTTP 200 `ok`, audit `processed:false`
  - Confirmed poller execution gap is closed in real runtime:
    - `sync-schedule.json` created with due timestamp
    - later consumed automatically by poller (file removed)
    - `meta.json.lastRefreshAt` advanced from `2026-03-04T19:21:53.962Z` to `2026-03-04T19:25:53.963Z`.
- [Codex / 2026-03-04T19:39:21Z] Packet closed and archived as complete by owner direction; next packet promotion moved to WP-007.
- [Codex / 2026-03-04T19:50:20Z] WP-006 review addendum: `webhookPublicUrl` strictness is intentionally enforced at tool-time (`shopify.setupWebhooks` / `buildWebhookCallbackUrl`), not schema-time; scheduled-sync overlap control is implemented via in-process in-flight guard logic in `extensions/shopify-assistant/src/sync-debounced.ts`.
