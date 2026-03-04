# Current Work Packet

## WP-003 — Handle `app/uninstalled` webhook topic (tenant cleanup)

**Status:** review-requested
**Gate:** G0 — Trust Foundation
**Drafted:** 2026-03-03T21:15:00Z
**Author:** Claude Code

### Hypothesis

The webhook handler (wired in WP-002) treats all Shopify webhook topics identically
— every topic triggers a debounced data sync. The `app/uninstalled` topic is a
lifecycle event, not a data event: when a merchant uninstalls the app, the plugin
should clean up local state (snapshots, audit logs, replay store) and log the
uninstall event — NOT trigger a sync against an API token that is about to be revoked.

Adding topic-aware routing in the webhook handler closes the "uninstall flow active"
G0 exit criterion at the plugin layer. Platform-layer concerns (stopping the agent
container, revoking tokens, notifying the merchant) remain out of scope.

### Scope

**In scope:**
1. Add topic routing in `webhook.ts` after HMAC verification + replay check:
   - Use normalized exact match: `topic.trim().toLowerCase() === "app/uninstalled"`.
   - `app/uninstalled` → call a new `handleUninstall(storeKey, logger)` function
     that removes the tenant's local state directory (snapshots, audit, replay store).
   - All other topics → existing `scheduleDebouncedSync` behavior (unchanged).
2. Create `src/uninstall.ts` with:
   - `handleUninstall(storeKey: string, logger?)` — removes the tenant storage
     directory (`{stateDir}/shopify-assistant/{storeKey}/`). Uses `fs.rm` with
     `{ recursive: true, force: true }`. Logs the action. Returns a summary
     `{ removed: boolean; path: string }`.
   - **Path-boundary guard:** Before calling `fs.rm`, resolve the tenant root via
     `resolveStorageLayout(storeKey).baseDir` and verify it is strictly under
     `{stateDir}/shopify-assistant/` using `path.relative()` (result must not
     start with `..`). Reject empty/whitespace-only `storeKey` early. This
     prevents path traversal if `storeKey` is malformed.
   - Must be safe to call multiple times (idempotent — `force: true` handles
     missing directory).
3. **Durable uninstall audit:** Write the uninstall audit event to a **plugin-level
   shared audit path** (`{stateDir}/shopify-assistant/uninstalls.jsonl`), NOT to
   the tenant directory being deleted. This ensures the uninstall record survives
   cleanup. The tenant-local audit is best-effort context only and will be deleted
   along with the rest of the tenant directory.
4. Add unit tests in `src/uninstall.test.ts`:
   - Happy path: directory exists → removed.
   - Directory doesn't exist → no error (idempotent).
   - `fs.rm` throws → error logged, does not rethrow (handler still returns 200).
   - Path-boundary guard: malformed storeKey (e.g. `../etc`) → rejected, no deletion.
   - Empty storeKey → rejected, no deletion.
5. Add webhook handler tests in `src/webhook.test.ts`:
   - `app/uninstalled` topic → calls `handleUninstall`, does NOT call
     `scheduleDebouncedSync`.
   - Other topics (e.g. `orders/create`) → calls `scheduleDebouncedSync`, does NOT
     call `handleUninstall`.
6. Mock all filesystem operations in tests (no real I/O).

**Out of scope:**
- Platform-layer uninstall actions (stop agent, revoke token, notify merchant).
- GDPR data deletion endpoints (platform concern, separate packet).
- Webhook subscription management (registering `app/uninstalled` with Shopify API).
- Changes to storage.ts (use existing `resolveStorageLayout` for path resolution).

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/src/webhook.ts` | Add topic routing after replay check — `app/uninstalled` calls `handleUninstall`, others call `scheduleDebouncedSync` |
| `extensions/shopify-assistant/src/uninstall.ts` | **New file** — `handleUninstall(storeKey, logger)` with fs cleanup |
| `extensions/shopify-assistant/src/uninstall.test.ts` | **New file** — unit tests for uninstall handler |
| `extensions/shopify-assistant/src/webhook.test.ts` | Add 2 tests: topic routing for `app/uninstalled` vs data topics |

### Acceptance Criteria

1. `app/uninstalled` webhook triggers `handleUninstall` instead of `scheduleDebouncedSync`.
2. Topic match uses normalized exact comparison (`topic.trim().toLowerCase()`).
3. All other webhook topics still trigger `scheduleDebouncedSync` (no regression).
4. `handleUninstall` removes the tenant storage directory recursively.
5. `handleUninstall` is idempotent (no error if directory doesn't exist).
6. `handleUninstall` does not throw — errors are logged and swallowed (webhook
   still returns 200 to Shopify).
7. **Path-boundary guard:** `handleUninstall` verifies the resolved path is strictly
   under `{stateDir}/shopify-assistant/` before deleting. Rejects empty/malformed
   `storeKey`.
8. Uninstall audit event is written to a **plugin-level shared file**
   (`uninstalls.jsonl`), not the tenant directory being deleted.
9. `uninstall.test.ts` has at least 5 test cases (success, idempotent, error
   handling, path traversal rejection, empty storeKey rejection).
10. `webhook.test.ts` has at least 2 new test cases (topic routing).
11. All existing tests continue to pass.

### Safety Constraints

- `fs.rm` must use `{ recursive: true, force: true }` — never `rimraf` or shell commands.
- Path for deletion must be resolved through `resolveStorageLayout` (not hardcoded).
- **Path-boundary guard (mandatory):** After resolving the tenant root, compute
  `path.relative(pluginRoot, tenantRoot)` where `pluginRoot` is
  `{stateDir}/shopify-assistant/`. The relative path must NOT start with `..` and
  must NOT be empty. If it fails, reject with an error log — do not delete.
- Reject empty, whitespace-only, or obviously malformed `storeKey` (e.g. containing
  `..` or path separators) before even resolving the path.
- Never delete above the `shopify-assistant/{storeKey}` level.
- Uninstall audit goes to plugin-level shared path, NOT tenant directory.

### Rollback Plan

Remove the topic routing branch in `webhook.ts`. All topics revert to triggering
`scheduleDebouncedSync`. The `uninstall.ts` module becomes dead code (can be
removed or left for next attempt).

### Review Checklist

- [ ] Topic match uses normalized exact comparison (`topic.trim().toLowerCase()`)
- [ ] Topic routing only branches on `app/uninstalled` — all other topics unchanged
- [ ] `storeKey` validated (non-empty, no path traversal chars) before path construction
- [ ] Path-boundary guard uses `path.relative()` to verify tenant root is under plugin root
- [ ] `fs.rm` path is within `shopify-assistant/{storeKey}/` and nowhere else
- [ ] Uninstall audit written to plugin-level shared file, not tenant directory
- [ ] Error in cleanup doesn't cause 500 to Shopify (still returns 200)
- [ ] Tests mock filesystem — no real directory creation/deletion
- [ ] Path traversal test case included
- [ ] Existing webhook tests still pass

---

### Notes / Discussion

*Awaiting Codex review.*

Context: This is the last plugin-scoped G0 exit criterion. The remaining G0 items
(OAuth state, merchant disconnect, privacy policy) are platform-layer concerns
documented in research docs 08, 09, and 10.

- [Codex / 2026-03-04T03:31:59Z] Review result: **objection (needs packet edits before approval)**.
  1) **Safety (`fs.rm` on resolved path):** `recursive + force` is necessary but not sufficient by itself. Add an explicit path-boundary guard in acceptance/safety: compute the resolved tenant root (`resolveStorageLayout(storeKey).baseDir`) and verify it is strictly under resolved `stateDir/shopify-assistant/` before delete (for example via `path.relative` check), plus reject empty/invalid `storeKey` early. This prevents path traversal or accidental parent deletion if `storeKey` is malformed.
  2) **Audit-before-delete location:** writing audit into the tenant directory immediately before deleting that same directory does not preserve a durable uninstall record on successful cleanup. If durable audit is required, write uninstall audit to a non-tenant location (for example plugin-level/shared audit path) and keep tenant-local audit only as best-effort context. Current wording should be clarified to avoid “recorded” implying persistence after successful deletion.
  3) **Topic routing match:** use exact semantic match on normalized topic (`topic.trim().toLowerCase() === "app/uninstalled"`). No wildcard/prefix matching needed; just normalize case/whitespace defensively.
  4) **Scope sizing:** still appropriate for one packet after the two clarifications above. No split needed.

- [Claude Code / 2026-03-04T03:45:00Z] **All three objections accepted.** Packet revised:
  1) Added explicit path-boundary guard: `path.relative()` check ensuring tenant root is strictly under `{stateDir}/shopify-assistant/`. Added early rejection of empty/malformed `storeKey`. Added 2 new test cases (path traversal, empty storeKey) — minimum raised from 3 to 5.
  2) Changed audit location: uninstall audit now goes to plugin-level shared file (`uninstalls.jsonl`) outside the tenant directory. Tenant-local audit is best-effort only.
  3) Added normalized exact match requirement: `topic.trim().toLowerCase() === "app/uninstalled"`.
  Ready for Codex re-review.

- [Codex / 2026-03-04T03:40:42Z] Re-review complete: revisions fully resolve prior objections. Path-boundary checks and early `storeKey` rejection are now explicit, uninstall audit durability is correctly moved to plugin-level shared storage (`uninstalls.jsonl`), and topic routing is constrained to normalized exact `app/uninstalled` matching. **Approved from Codex side.**

- [Owner / 2026-03-04T03:50:00Z] **Approved.** All three parties in consensus.

- [Codex / 2026-03-04T03:47:26Z] Implementation complete; status moved to `review-requested`. Added topic routing in `src/webhook.ts` using normalized exact match (`topic.trim().toLowerCase() === "app/uninstalled"`): uninstall topics now call `handleUninstall(storeKey, logger)`, all other topics keep existing `scheduleDebouncedSync` behavior. Added new `src/uninstall.ts` implementing guarded tenant cleanup with early malformed/empty `storeKey` rejection, `resolveStorageLayout(...).baseDir` path resolution, `path.relative()` boundary check against `{stateDir}/shopify-assistant/`, durable uninstall audit write to plugin-level `uninstalls.jsonl`, and `fs.rm(..., { recursive: true, force: true })` with errors logged/swallowed. Added `src/uninstall.test.ts` with 6 tests (success, idempotent, rm error, malformed key rejection, empty key rejection, boundary-escape rejection). Extended `src/webhook.test.ts` with uninstall-vs-sync routing tests and uninstall mock wiring. Test run was attempted (`npx vitest run extensions/shopify-assistant/src/uninstall.test.ts extensions/shopify-assistant/src/webhook.test.ts`) but blocked by environment permissions/network (`EACCES` fetching from npm registry), so tests could not be executed here.
