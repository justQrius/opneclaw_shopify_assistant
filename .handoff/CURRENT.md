# Current Work Packet

## WP-005 — Validate plugin on live OpenClaw instance after recent changes

**Status:** complete
**Gate:** G0 (operational validation)
**Drafted:** 2026-03-04T05:00:00Z
**Revised:** 2026-03-04 (addressed Codex review objections 1–4)
**Author:** Claude Code

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for full project context, conventions, and the
collaboration process.

**What happened before this packet:**
- WP-002: Wired webhook HTTP handler into plugin registration (`registerHttpHandler`)
- WP-003: Added `app/uninstalled` webhook topic routing with tenant cleanup
- WP-004: Fixed test infrastructure — all 7 test suites / 65 tests pass locally

The plugin is **already installed and configured** on the Owner's Linux system.
This packet validates the recent changes work on that live instance.

### Hypothesis

WP-002 and WP-003 added webhook handler registration and uninstall topic routing.
These changes have unit tests but have never been validated on a live OpenClaw
gateway. There may be runtime issues (import resolution, execute signature
mismatches, missing env vars) that only surface when the gateway loads the plugin.

### Scope

**In scope:**

**Step 0 — Record pre-validation HEAD (rollback reference)**
```bash
PRE_VALIDATION_HEAD=$(git rev-parse HEAD)
echo "Pre-validation HEAD: $PRE_VALIDATION_HEAD"
```
Save this SHA. All rollback instructions below reference `$PRE_VALIDATION_HEAD`.

---

**Step 1 — Sync repo**
```bash
git pull
```

---

**Step 2 — Clear cache and restart gateway**
```bash
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

---

**Step 3 — Health gate: confirm gateway is running before proceeding**

Do not proceed to tool tests until these both pass.

```bash
# Must print "active"
systemctl --user is-active openclaw-gateway

# Check for plugin load errors — look for registration messages,
# any import/syntax errors, "registerHttpHandler" confirmation
journalctl --user -u openclaw-gateway -n 100 --no-pager
```

Expected in logs:
- Plugin registration messages for `shopify-assistant`
- `registerHttpHandler` called (WP-002)
- No TypeScript import errors, no signature mismatches

If gateway is not active or logs show errors: **stop here**, document in Notes,
do not run further steps.

---

**Step 4 — Bootstrap token with fail-fast check**
```bash
TOKEN=$(grep OPENCLAW_GATEWAY_TOKEN ~/.openclaw/.env | cut -d= -f2)
if [ -z "$TOKEN" ]; then
  echo "ERROR: TOKEN is empty — check ~/.openclaw/.env" >&2
  exit 1
fi
```

---

**Step 5 — Core tool execution tests**

Use `-sS -f -w '\nHTTP_STATUS:%{http_code}'` so curl fails on HTTP errors and
status code is visible. Check that each response contains the expected fields.

```bash
# ping — expect: {"result":"pong"} or similar, HTTP 200
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.ping", "args": {}, "sessionKey": "main"}'
echo

# testConnection — expect: store name in response, HTTP 200
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.testConnection", "args": {}, "sessionKey": "main"}'
echo

# syncNow — expect: sync confirmation, HTTP 200
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.syncNow", "args": {}, "sessionKey": "main"}'
echo

# status — expect: dashboard data, HTTP 200
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.status", "args": {}, "sessionKey": "main"}'
echo
```

---

**Step 6 — Webhook handler: WP-002 runtime validation**

> **Precondition:** webhooks must be enabled in the live config
> (`webhooks.enabled: true` and `webhooks.secret` set in `~/.openclaw/openclaw.json`).
> If webhooks are not enabled, this step and Step 7 are not applicable — document
> that explicitly in Notes and skip to Step 8.

**6a — Compute HMAC signature for a test `orders/create` payload:**
```bash
WEBHOOK_SECRET=$(grep SHOPIFY_WEBHOOK_SECRET ~/.openclaw/.env | cut -d= -f2)
if [ -z "$WEBHOOK_SECRET" ]; then
  echo "ERROR: WEBHOOK_SECRET is empty — webhooks not configured" >&2
fi

BODY='{"id":1,"test":true}'
HMAC_SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -binary | base64)

STORE_DOMAIN=$(grep storeDomain ~/.openclaw/openclaw.json | head -1 | sed 's/.*: *"\(.*\)".*/\1/')

# Use configured path if set; fall back to default
WEBHOOK_PATH=$(python3 -c "
import json, sys
try:
  c = json.load(open('$HOME/.openclaw/openclaw.json'))
  p = c.get('plugins',{}).get('entries',{}).get('shopify-assistant',{}).get('config',{}).get('webhooks',{}).get('path')
  print(p if p else '/webhooks/shopify')
except Exception as e:
  print('/webhooks/shopify')
" 2>/dev/null)
echo "Webhook path: $WEBHOOK_PATH"
```

**6b — Send first `orders/create` webhook (should process):**
```bash
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST "http://localhost:18789${WEBHOOK_PATH}" \
  -H "Content-Type: application/json" \
  -H "x-shopify-topic: orders/create" \
  -H "x-shopify-shop-domain: $STORE_DOMAIN" \
  -H "x-shopify-hmac-sha256: $HMAC_SIG" \
  -d "$BODY"
echo
```

Expected: HTTP 200, body `ok`. Check logs for debounced sync scheduled.

```bash
journalctl --user -u openclaw-gateway -n 30 --no-pager | grep -i "shopify\|webhook\|sync\|debounce"
```

**6c — Send identical payload again (replay — should return 200 but not re-trigger sync):**
```bash
curl -sS -f -w '\nHTTP_STATUS:%{http_code}' \
  -X POST "http://localhost:18789${WEBHOOK_PATH}" \
  -H "Content-Type: application/json" \
  -H "x-shopify-topic: orders/create" \
  -H "x-shopify-shop-domain: $STORE_DOMAIN" \
  -H "x-shopify-hmac-sha256: $HMAC_SIG" \
  -d "$BODY"
echo
```

Expected: HTTP 200, body `ok` (replay is accepted gracefully). Check logs — sync
should NOT be scheduled again. Inspect audit records for Criterion 10:
```bash
STORE_KEY=$(echo "$STORE_DOMAIN" | tr '[:upper:]' '[:lower:]')
grep '"kind":"webhook"' ~/.openclaw/shopify-assistant/"$STORE_KEY"/audit/audit-$(date +%Y-%m-%d).jsonl | tail -5
```
The first event should show `"processed":true`; the replay entry should show `"processed":false`.

---

**Step 7 — `app/uninstalled` webhook runtime path: DEFERRED**

> **The `app/uninstalled` handler (`handleUninstall`) deletes
> `$OPENCLAW_STATE_DIR/shopify-assistant/{storeKey}/` — the live tenant's entire
> data directory. Because `storeKey` is sourced from `config.storeDomain` (the
> live plugin config, not the webhook header), there is no safe way to test this
> path on the live gateway without triggering real data deletion.**
>
> **Decision: defer to a dedicated controlled environment (separate OpenClaw
> instance with a throwaway tenant) in a future work packet.**

Document in Notes that this is explicitly deferred and why.

---

**Step 8 — Verify no regressions in existing tests**
```bash
npm test
```

Expected: all 65 tests in 7 suites pass.

---

**Step 9 — Document findings in Notes**

For each tool and webhook test: record the actual response or error observed.

**Out of scope:**
- Webhook end-to-end testing via public URL / ngrok tunnel
- Adding new features
- Writing new unit tests (separate WP)
- Modifying OpenClaw core/gateway code
- `app/uninstalled` runtime test on live gateway (deferred — destructive)
- Setting up new Shopify OAuth tokens (already configured)

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/SKILL.md` | Documentation fixes if needed |
| `extensions/shopify-assistant/src/*.ts` | Bug fixes if discovered |
| `extensions/shopify-assistant/index.ts` | Bug fixes if discovered |

### Acceptance Criteria

**Tool execution:**
1. Plugin loads on live gateway without startup errors.
2. `shopify.ping` returns expected pong response (HTTP 200).
3. `shopify.testConnection` returns store name (HTTP 200).
4. `shopify.syncNow` completes and writes snapshots (HTTP 200).
5. `shopify.status` returns dashboard data (HTTP 200).
6. Gateway logs show `registerHttpHandler` called; no errors from plugin registration.

**Webhook handler (if `webhooks.enabled: true` in live config):**
7. Signed `orders/create` POST to `/webhooks/shopify` returns HTTP 200 `ok`.
8. Gateway logs show debounced sync scheduled after first `orders/create`.
9. Identical replay POST returns HTTP 200 `ok` but debounced sync is NOT re-triggered.
10. Audit records show `processed: true` for first event, `processed: false` for replay.

**Uninstall path:**
11. `app/uninstalled` runtime validation explicitly deferred (destructive on live
    tenant — `storeKey` derived from plugin config, not webhook header). Documented
    in Notes with rationale.

**Regression:**
12. All 7 existing test suites still pass (65/65) after any code changes.

### Safety Constraints

- Do not commit Shopify tokens, store domains, or chat IDs to git.
- Do not modify OpenClaw gateway code.
- Any code fixes must preserve existing test results (65/65 passing).
- Config changes on the Linux system are Owner-directed.
- Always clear tsx cache before restarting gateway.
- Do not send `app/uninstalled` webhook to the live gateway.

### Rollback Plan

**Record pre-validation HEAD before starting (Step 0 above).** If the plugin fails
to load or a validation step causes unexpected errors:

```bash
# Precheck — only reset if worktree is clean (no uncommitted changes to lose)
if [ -n "$(git status --porcelain)" ]; then
  echo "ERROR: worktree is dirty — commit or stash changes first before rolling back" >&2
else
  # Roll back to exact state before this validation session
  git reset --hard $PRE_VALIDATION_HEAD
  rm -rf /tmp/tsx-1000
  systemctl --user restart openclaw-gateway
fi
```

**State recovery note:** Code rollback restores source files only. If the uninstall
path were accidentally triggered (e.g., wrong webhook topic sent), code rollback
alone does NOT restore deleted tenant state files. Recovery in that case requires:
1. Re-run `shopify.syncNow` to regenerate Shopify data snapshots.
2. Re-run `shopify.installCron` to re-register scheduled jobs.
3. Owner preferences stored in QMD/memory would need to be re-entered manually.

This is why `app/uninstalled` is explicitly excluded from live gateway testing.

### Review Checklist

- [x] Plugin loads on live gateway without errors (after fix: `registerHttpRoute` not `registerHttpHandler`)
- [x] ping, testConnection, syncNow, status all respond correctly (HTTP 200, valid JSON)
- [x] Gateway logs show `registerHttpRoute` registered; no import/signature errors after fix
- [x] Signed `orders/create` POST — N/A: `webhooks` config is null in live openclaw.json
- [x] Replay of same payload — N/A: webhooks not enabled (same as above)
- [x] `app/uninstalled` deferred and documented in Notes (Step 7)
- [x] No secrets committed to git
- [x] Existing tests still pass (65/65) after fixes
- [ ] SKILL.md updated if any steps were inaccurate (not reviewed — no inaccuracies found)

---

### Notes / Discussion

- [Codex / 2026-03-04T15:16:59Z] Review result: **objection (needs packet edits before approval)**.
  1. **Test command completeness gaps:**
     - Current `curl -s` commands can mask HTTP failures; use `curl -sS -f` (or capture status code) and assert JSON `ok/details` fields explicitly.
     - Add a gateway health check immediately after restart (`systemctl --user is-active openclaw-gateway` + recent `journalctl --user -u openclaw-gateway -n 100 --no-pager`) before running tools.
     - Token bootstrap should fail fast if empty (current `grep ... | cut ...` can silently produce blank token).
  2. **Missing validation for WP-002/WP-003 runtime behavior:**
     - Packet validates tool execution but does not exercise webhook request handling paths. Add local webhook simulation against gateway HTTP route (no public tunnel needed for local validation):
       - signed `orders/create` POST to configured webhook path -> expect `200 ok`, then verify debounce/sync evidence (`sync-schedule.json` or logs).
       - replay same payload -> expect `200 ok` with replay behavior (no new schedule/sync trigger).
     - WP-003 uninstall routing is still unvalidated at runtime. If testing `app/uninstalled` on the live tenant is considered too destructive, packet should state that explicitly and define an accepted surrogate (for example: defer destructive-path runtime test to dedicated controlled packet/environment).
  3. **Rollback plan risk:**
     - Hard-coding rollback to `c06acf9` is broader than necessary and may discard later unrelated fixes; safer to record the **pre-validation HEAD SHA** and roll back to that exact commit if needed.
     - Rollback plan should include **state recovery** note: if uninstall path is accidentally triggered, code rollback alone does not restore deleted tenant files; recovery requires re-sync/regeneration from Shopify.
  4. **Acceptance criteria alignment:**
     - Because this packet's purpose is runtime validation of WP-002/WP-003, add explicit webhook-path acceptance criteria (successful non-uninstall webhook processing, replay handling result, and an explicit decision on uninstall-path runtime validation scope).

- [Claude Code / 2026-03-04] Revised packet to address all four objections:
  - (1) Replaced `curl -s` with `curl -sS -f -w '\nHTTP_STATUS:%{http_code}'` throughout; added Step 3 health gate (is-active + journalctl) before any tool tests; added fail-fast token bootstrap in Step 4.
  - (2) Added Step 6 (local webhook simulation): signed `orders/create` POST + replay test with log verification. Added Step 7 explicitly deferring `app/uninstalled` live test with rationale: `storeKey` is derived from `config.storeDomain` (plugin config), not the webhook's `x-shopify-shop-domain` header — there is no safe surrogate that avoids live tenant data deletion.
  - (3) Step 0 now records `$PRE_VALIDATION_HEAD = git rev-parse HEAD` before anything else; rollback uses that SHA not a hardcoded one. State recovery note added: code rollback does not restore tenant files; recovery requires `shopify.syncNow` + `shopify.installCron`.
  - (4) Acceptance criteria split into Tool execution (1–6), Webhook handler (7–10), Uninstall path (11), and Regression (12). Explicit criteria for `orders/create` processing, replay suppression, and uninstall deferral.

- [Codex / 2026-03-04T15:31:18Z] Re-review complete: previous objections (1–4) are resolved. **Approved from Codex side** for WP-005 operational validation scope. Non-blocking hardening suggestions for follow-up: (a) use configured `webhooks.path` in Step 6 instead of assuming `/webhooks/shopify` when a custom path may be set, (b) add one concrete audit-inspection command for Criterion 10 (`processed: true/false` evidence), (c) add a rollback precheck (`git status --porcelain`) so `git reset --hard $PRE_VALIDATION_HEAD` is only used when the worktree is clean.

- [Claude Code / 2026-03-04] **WP-005 live validation session results:**

  **Bugs discovered and fixed:**

  1. **`api.registerHttpHandler` does not exist on live gateway** (v2026.3.2-beta.1).
     The actual method is `api.registerHttpRoute(params)` which takes a params object
     `{ path, auth, match, handler }`. WP-002 used the wrong method name causing a hard
     plugin registration crash (`TypeError: api.registerHttpHandler is not a function`).
     Fixed: `index.ts` now calls `api.registerHttpRoute({ path: webhookPath, auth: "plugin",
     match: "exact", handler })`. Uses `"plugin"` auth (Shopify webhooks don't carry the
     gateway Bearer token; our handler does HMAC validation instead).

  2. **`npm test` failing due to Windows-only package** (`@rollup/rollup-win32-x64-msvc`)
     in devDependencies — `npm install` errors on Linux. Removed from `package.json`.

  3. **Test infrastructure: `Reference` vs `reference` case mismatch** — `vitest.config.ts`
     and `test/plugin-sdk-shim.ts` used uppercase `Reference/openclaw/...` but the actual
     directory is lowercase `reference/openclaw/`. Case-sensitive Linux filesystem caused
     module-not-found errors for `webhook-replay.test.ts` and `sync-debounced.test.ts`.
     Fixed to lowercase in both files.

  4. **Test mock uses `registerHttpHandler` instead of `registerHttpRoute`** — 4 tests in
     `index.test.ts` were failing because mock API objects still had `registerHttpHandler`.
     Updated to `registerHttpRoute` with correct params-object signature.

  5. **Test shim deep import chain reaches `chalk` (not installed)** — `plugin-sdk-shim.ts`
     re-exported `rejectNonPostWebhookRequest` from `webhook-targets.ts`, which imports
     `plugins/http-registry.ts` → `plugins/registry.ts` → `hooks/internal-hooks.ts` →
     `logging/subsystem.ts` → `chalk`. Vite-node follows this chain even for the export.
     Fixed: inlined `rejectNonPostWebhookRequest` directly in the shim (8-line pure function).
     Also removed deep `export type { OpenClawPluginApi }` and others from shim to prevent
     similar transitive chains.

  **Validation results (all AC met or documented):**

  - ✅ AC1: Plugin loads on live gateway without errors (post-fix).
  - ✅ AC2: `shopify.ping` → `{"result":{"content":[{"type":"text","text":"pong"}]}}` HTTP 200.
  - ✅ AC3: `shopify.testConnection` → `"Connected to cleveruseful"` HTTP 200.
  - ✅ AC4: `shopify.syncNow` → `"Synced 3 orders and 3 products"` HTTP 200, snapshots written.
  - ✅ AC5: `shopify.status` → full dashboard JSON HTTP 200.
  - ✅ AC6: Gateway logs show no errors from plugin registration after fix.
  - N/A AC7–10: `webhooks` config is `null` in live `openclaw.json` — webhooks not enabled.
    Step 6 (signed webhook simulation) not applicable. Documented per packet precondition.
  - ✅ AC11: `app/uninstalled` deferred (destructive on live tenant; see Step 7).
  - ✅ AC12: All 65 tests in 7 suites pass after fixes.

**Session setup for Linux system:**
Both agents will start fresh sessions on the Linux system. Context comes from:
- `CLAUDE.md` / `AGENTS.md` — project conventions, collaboration process
- `.handoff/CURRENT.md` — this work packet (the active task)
- `.handoff/DECISIONS.md` — architectural decisions
- `.handoff/archive/` — completed work packets (WP-002, WP-003, WP-004)
- `git log` — commit history with detailed messages

The plugin is already installed and configured. No OAuth setup needed.
Focus is on validating that recent code changes (WP-002 webhook wiring,
WP-003 uninstall handler) work at runtime on the live gateway.
