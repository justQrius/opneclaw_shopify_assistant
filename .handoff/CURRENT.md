# Current Work Packet

## WP-008 — Notification Policy Operator Flow (Dry-Run, Apply, Report)

**Status:** done
**Gate:** G2 (operator UX + user-facing behavior)
**Drafted:** 2026-03-05T01:32:08Z
**Author:** Codex (planner role by owner request)

---

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for project conventions and collaboration rules.

**What happened before this packet:**
- WP-002: Webhook route wired into plugin registration.
- WP-003: `app/uninstalled` routing and cleanup path added.
- WP-004: Test infrastructure stabilized.
- WP-005: Operational validation packet completed.
- WP-006: Webhook sync closure + webhook setup tool.
- WP-007: Notification policy Phase 1 (cron-aligned) implemented and accepted.

**Why WP-008 exists:**
- WP-007 added policy behavior, but operator ergonomics are still weak.
- Today, operators must infer policy effects indirectly (run `installCron`, inspect `status`, parse logs).
- We need a single safe operator path to preview, apply, and report policy rollout outcomes.

---

### Hypothesis

A dedicated operator workflow for policy management will reduce rollout mistakes and support safer production changes if we add:

1. A deterministic **dry-run** preview that shows effective policy + planned cron changes.
2. A guarded **apply** path with explicit confirmation and actionable result summary.
3. A bounded **report** view for last apply outcome and current drift indicators.

This should improve production safety without changing the dispatch primitive (`cron-announce`) or introducing plugin-side dispatch queues.

---

### Scope

#### Change 1 — Add `shopify.notificationPolicy` operator tool

Add a new tool in `index.ts`:
- Name: `shopify.notificationPolicy`
- Parameters:
  - `action: "dryRun" | "apply" | "report"` (default: `dryRun`)
  - `confirm?: boolean` (required true for `apply`)
  - `stateDir?: string` (optional override)

Behavior:
1. `dryRun`
   - Resolve effective policy from plugin config.
   - Resolve install target defaults (storeKey, chatId, channel, timezone).
   - Compute planned cron bindings and effective enable/cadence values.
   - Return summary only; no gateway writes.
2. `apply`
   - Requires `confirm === true`.
   - Recompute plan, then apply via the same internal cron path used by `shopify.installCron`.
   - Persist bounded last-apply report metadata under plugin state.
3. `report`
   - Read last-apply report metadata.
   - Return concise report + current drift hints against effective config.
   - `confirm: true` on `dryRun` or `report` is ignored and surfaced as a warning (non-fatal).

#### Change 1a — Shared helper boundary (explicit)

To avoid config-merge drift between tools:

1. Extract config->`InstallCronArgs` resolution into one shared helper (single source of truth).
2. Both paths must call that same helper:
   - `shopify.installCron` wrapper in `index.ts`
   - `shopify.notificationPolicy` (`dryRun` and `apply`)
3. Packet does **not** permit duplicated merge logic in two call sites.

#### Change 2 — Define deterministic response contract

Failure shape (all actions):
- `{ ok: false, action, error: string, warnings?: string[] }`

Success shape (`details`):
- `ok: true`
- `action: "dryRun" | "apply" | "report"`
- `dispatchPrimitive: "cron-announce"`
- `effectivePolicy` (canonical map)
- `resolvedTarget: { storeKey, chatId, channel?: string, timezone: string }`
- `plannedCronBindings`
  - `refresh: { enabled: true, everyHours: number, installed: boolean, existingJobId?: string }`
  - `dailyBrief: { enabled: boolean, atLocalTime: string, timezone: string, installed: boolean, existingJobId?: string }`
  - `alerts: { enabled: boolean, everyMinutes: number, installed: boolean, existingJobId?: string }`
- `warnings: string[]`

`apply` success must additionally include:
- `appliedAt` (ISO-8601 UTC)
- `appliedCronBindings`
  - `refresh: { jobId: string, name: string, enabled: true, everyHours: number }`
  - `dailyBrief: { jobId: string, name: string, enabled: boolean, atLocalTime: string, timezone: string }`
  - `alerts: { jobId: string, name: string, enabled: boolean, everyMinutes: number }`
- `changed: boolean` (see Change 4 algorithm)

`report` success must additionally include:
- `lastApply?: { appliedAt: string, changed: boolean }`
- `driftHints: Array<"no_prior_apply" | "config_changed_since_last_apply" | "cron_state_missing" | "cron_job_ids_changed">`

#### Change 3 — Add safe apply guardrails

1. `apply` without `confirm: true` must fail with clear instruction.
2. Default action is `dryRun`.
3. No secrets/tokens in output.
4. If config invalid, return actionable validation error and no writes.
5. Unknown `action` values fail with `{ ok:false, error:\"...\" }`.

#### Change 4 — Persist bounded last-apply report

Add state file in store layout base dir:
- `notification-policy-last-apply.json`

Payload (bounded, no secrets):
- `version`
- `appliedAt`
- `storeKey`
- `planFingerprint` (sha256 of canonical JSON; see algorithm below)
- `bindings` (refresh/dailyBrief/alerts summary)
- `jobIds` (by kind)
- `changed`
- `warnings`

Write requirements:
- Use existing lock + atomic JSON patterns (`withLock`, `writeJsonFile`).
- Keep file bounded and overwrite-in-place (no unbounded history growth).

`changed`/drift algorithm (deterministic):
1. Build canonical plan object:
   - `effectivePolicy`
   - resolved target: `storeKey`, `chatId`, `channel`, `timezone`
   - planned bindings: refresh/dailyBrief/alerts enablement + cadence/time
2. Canonicalize by sorted-key JSON serialization and compute sha256 -> `planFingerprint`.
3. On `apply`:
   - Load prior report if present.
   - `changed = true` when:
     - no prior report, or
     - prior `planFingerprint` differs, or
     - prior `jobIds` differ from newly applied IDs.
   - Else `changed = false`.
4. On `report` drift hints:
   - `no_prior_apply` when report missing.
   - `config_changed_since_last_apply` when current `planFingerprint` != stored.
   - `cron_state_missing` when `cron-state.json` missing or unreadable.
   - `cron_job_ids_changed` when `cron-state.json` IDs differ from stored `jobIds`.

#### Change 5 — Status integration (minimal)

Extend `shopify.status` notifications section with optional:
- `lastPolicyApplyAt`
- `lastPolicyApplyChanged`

Source is `notification-policy-last-apply.json` when present.
If report file absent, both fields are omitted (not null placeholders).

#### Change 6 — Documentation + tests

1. Update `SKILL.md` with operator workflow:
   - dry-run first
   - explicit apply with confirm
   - report command for auditability
2. Add tests covering:
   - action routing and default action
   - confirm guard
   - dry-run/apply/report output contracts
   - persisted report read/write behavior
   - status exposure of last apply metadata

---

### Out of Scope

- New notification channels or fanout logic.
- Real-time per-webhook outbound notifications.
- Quiet-hours routing/personalization (deferred).
- UI surfaces outside tool + docs.
- OpenClaw core changes.

---

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/index.ts` | Register `shopify.notificationPolicy` and wire action handling |
| `extensions/shopify-assistant/src/notification-policy.ts` | Add plan/normalization helpers as needed |
| `extensions/shopify-assistant/src/cron.ts` | Expose reusable apply path if needed by policy tool |
| `extensions/shopify-assistant/src/notification-policy-ops.ts` | **NEW** shared helper(s) for config->args resolution, plan fingerprinting, and report I/O |
| `extensions/shopify-assistant/src/status.ts` | Add `lastPolicyApply*` fields in notifications details |
| `extensions/shopify-assistant/src/storage.ts` | Reuse lock/atomic helpers (no behavioral drift) |
| `extensions/shopify-assistant/openclaw.plugin.json` | Optional schema/help updates if tool-facing config hints are needed |
| `extensions/shopify-assistant/SKILL.md` | Document dry-run/apply/report operator flow |
| `extensions/shopify-assistant/index.test.ts` | Tool registration/action handling tests |
| `extensions/shopify-assistant/src/status.test.ts` | Last-apply metadata exposure tests |
| `extensions/shopify-assistant/src/notification-policy-ops.test.ts` | **NEW** tool-logic tests (plan/apply/report/guards) |

---

### Acceptance Criteria

**Operator flow**
1. `shopify.notificationPolicy` exists and defaults to `dryRun`.
2. `dryRun` returns deterministic plan details without writes.
3. `apply` requires `confirm: true` and applies policy via cron path.
4. `report` returns bounded last-apply metadata and deterministic drift hints.
5. `confirm: true` on non-apply actions is ignored with warning (no failure).

**Safety**
6. Invalid config blocks apply and reports actionable errors.
7. Tool failures use consistent `{ ok:false, error:string }` details shape.
8. No secret/token values appear in content/details.
9. Report metadata writes are lock-safe and atomic.

**Observability**
10. `shopify.status` exposes `lastPolicyApplyAt` / `lastPolicyApplyChanged` when report exists.
11. `shopify.status` omits those fields when no report exists.
12. Existing `notifications` status contract remains intact.

**Regression**
13. Existing tools (`installCron`, `status`, `setupWebhooks`, etc.) continue to work.
14. Full test suite passes.

---

### Safety Constraints

- Keep dispatch primitive unchanged (`cron-announce`).
- Do not add plugin-direct outbound dispatcher/queue.
- Do not change webhook HMAC/replay behavior.
- No OpenClaw core edits.
- Preserve backward compatibility of `shopify.installCron`.

---

### Rollback Plan

Before implementation:
```bash
PRE_WP008_HEAD=$(git rev-parse HEAD)
echo "Pre-WP008 HEAD: $PRE_WP008_HEAD"
```

If rollback is needed after merge:
```bash
# Non-destructive rollback path
git revert <WP008_COMMIT_SHA>
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

State rollback notes:
1. Remove `notification-policy-last-apply.json` if needed to clear stale report state.
2. Re-run `shopify.installCron` to regenerate expected cron bindings.

---

### Review Checklist

- [x] Tool contract (`dryRun|apply|report`) is explicit and testable
- [x] `apply` guard (`confirm: true`) enforced
- [x] Output contract deterministic and redaction-safe
- [x] Failure shape consistent (`{ ok:false, error:string }`)
- [x] Shared helper extracted and used by both `installCron` wrapper and `notificationPolicy` tool
- [x] Last-apply report file bounded + lock-safe
- [x] `changed` + drift hint algorithm implemented exactly as specified
- [x] `shopify.status` last-apply fields implemented and tested
- [x] Existing cron/policy behavior unchanged
- [x] Full tests pass

---

### Notes / Discussion

- [Owner / 2026-03-05T01:32:08Z] Requested: close WP-007 and start WP-008 draft.
- [Codex / 2026-03-05T01:32:08Z] WP-008 drafted for review; awaiting Claude review + owner approval before implementation.
- [Claude Code / 2026-03-05T01:40:00Z] Re-review verdict: No-Go pending packet clarifications (contract precision, shared-helper boundary, non-destructive rollback plan, deterministic drift/report algorithm).
- [Codex / 2026-03-05T01:48:36Z] Packet patched to resolve No-Go blockers: explicit success/failure schema, concrete binding contracts, required helper extraction boundary, deterministic `changed`/drift algorithms, non-destructive rollback guidance, and explicit status-field optionality.
- [Owner / 2026-03-05T01:57:08Z] Re-review complete with technical Go; final approval granted. WP-008 status set to `approved`.
- [Codex / 2026-03-05T02:13:34Z] Implementation complete; status moved to `review-requested`. Added `shopify.notificationPolicy` (`dryRun|apply|report` with confirm guard), extracted shared config->install args helper in `src/notification-policy-ops.ts` and wired both `shopify.installCron` wrapper and policy tool to it, added deterministic plan fingerprint/change/drift/report state logic, exposed optional `notifications.lastPolicyApplyAt`/`lastPolicyApplyChanged` in `shopify.status`, documented Step 6d operator flow in `SKILL.md`, and added/updated tests. `npm test` passes (12 files, 103 tests).
- [Codex / 2026-03-05T02:24:09Z] Addressed WP-008 follow-up review nits: (1) `shopify.status` now conditionally adds `notifications.lastPolicyApplyAt/lastPolicyApplyChanged` only when report exists, (2) removed `planFingerprint` from `shopify.notificationPolicy` success `details` to match packet contract, and (3) added tool-level apply/report success-shape tests in `index.test.ts`. Re-ran full suite: `npm test` passes (12 files, 105 tests).
- [Owner / 2026-03-05T02:27:46Z] Final approval granted.
- [Codex / 2026-03-05T02:27:46Z] Packet closed and archived as `.handoff/archive/WP-008-done.md`.
