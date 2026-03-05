# Current Work Packet

## WP-008 — Notification Policy Operator Flow (Dry-Run, Apply, Report)

**Status:** draft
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

#### Change 2 — Define deterministic response contract

Tool `details` payload must include:
- `ok: boolean`
- `action: "dryRun" | "apply" | "report"`
- `dispatchPrimitive: "cron-announce"`
- `effectivePolicy` (canonical map)
- `resolvedTarget: { storeKey, chatId, channel?, timezone }`
- `plannedCronBindings: { refresh, dailyBrief, alerts }`
- `appliedCronBindings?` (for apply)
- `warnings: string[]`
- `errors?: string[]`

For `apply`, include:
- installed/updated job IDs by kind
- `changed: boolean`
- `appliedAt` (ISO-8601 UTC)

#### Change 3 — Add safe apply guardrails

1. `apply` without `confirm: true` must fail with clear instruction.
2. Default action is `dryRun`.
3. No secrets/tokens in output.
4. If config invalid, return actionable validation error and no writes.

#### Change 4 — Persist bounded last-apply report

Add state file in store layout base dir:
- `notification-policy-last-apply.json`

Payload (bounded, no secrets):
- `version`
- `appliedAt`
- `storeKey`
- `effectivePolicyDigest` (or stable serialized map)
- `bindings` (refresh/dailyBrief/alerts summary)
- `jobIds` (by kind)
- `changed`
- `warnings`

Write requirements:
- Use existing lock + atomic JSON patterns (`withLock`, `writeJsonFile`).
- Keep file bounded and overwrite-in-place (no unbounded history growth).

#### Change 5 — Status integration (minimal)

Extend `shopify.status` notifications section with optional:
- `lastPolicyApplyAt`
- `lastPolicyApplyChanged`

Source is `notification-policy-last-apply.json` when present.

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
4. `report` returns bounded last-apply metadata when present.

**Safety**
5. Invalid config blocks apply and reports actionable errors.
6. No secret/token values appear in content/details.
7. Report metadata writes are lock-safe and atomic.

**Observability**
8. `shopify.status` exposes `lastPolicyApplyAt` / `lastPolicyApplyChanged` when report exists.
9. Existing `notifications` status contract remains intact.

**Regression**
10. Existing tools (`installCron`, `status`, `setupWebhooks`, etc.) continue to work.
11. Full test suite passes.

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

If rollback is needed:
```bash
if [ -n "$(git status --porcelain)" ]; then
  echo "Dirty worktree — stash or commit first" >&2
else
  git reset --hard "$PRE_WP008_HEAD"
  rm -rf /tmp/tsx-1000
  systemctl --user restart openclaw-gateway
fi
```

State rollback notes:
1. Remove `notification-policy-last-apply.json` if needed to clear stale report state.
2. Re-run `shopify.installCron` to regenerate expected cron bindings.

---

### Review Checklist

- [ ] Tool contract (`dryRun|apply|report`) is explicit and testable
- [ ] `apply` guard (`confirm: true`) enforced
- [ ] Output contract deterministic and redaction-safe
- [ ] Last-apply report file bounded + lock-safe
- [ ] `shopify.status` last-apply fields implemented and tested
- [ ] Existing cron/policy behavior unchanged
- [ ] Full tests pass

---

### Notes / Discussion

- [Owner / 2026-03-05T01:32:08Z] Requested: close WP-007 and start WP-008 draft.
- [Codex / 2026-03-05T01:32:08Z] WP-008 drafted for review; awaiting Claude review + owner approval before implementation.
