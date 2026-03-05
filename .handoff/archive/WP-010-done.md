# Current Work Packet

## WP-010 - Alerts Quiet-Hours Suppression and Deferred Flush (Cron-Aligned)

**Status:** done
**Gate:** G2 (user-facing behavior + persistent policy/state)
**Drafted:** 2026-03-05T14:15:30Z
**Completed:** 2026-03-05T15:43:26Z
**Author:** Codex (planner role by owner request)

---

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for project conventions and collaboration rules.

**What happened before this packet:**
- WP-001 through WP-008 are completed and archived.
- WP-009 is completed and archived (`.handoff/archive/WP-009-done.md`).
- WP-009 added routed delivery profiles and daily-brief quiet-hours adjustment.
- WP-009 explicitly deferred alerts quiet-hours suppression/queueing.

**Why WP-010 exists:**
- Routed alerts currently run on fixed cadence even during quiet hours.
- Operators need per-profile control to suppress nighttime alert announcements and optionally get a deterministic post-quiet flush.

---

### Hypothesis

We can add predictable alerts quiet-hours behavior without introducing a plugin-side outbound dispatcher by:

1. Extending routed profile policy with explicit alerts quiet mode.
2. Enforcing suppression/defer semantics inside `shopify.evaluateAlerts` (tool-level policy guard).
3. Keeping cron as the dispatch primitive and preserving WP-009 routing/state contracts.

---

### Scope

#### Change 1 - Add per-profile alerts quiet mode

Extend `notifications.routing.profiles[]` with:

```json
{
  "id": "ops-day",
  "to": "123456",
  "timezone": "America/Toronto",
  "quietHours": { "startLocalTime": "22:00", "endLocalTime": "07:00" },
  "alertsQuietMode": "ignore"
}
```

Rules:
1. `alertsQuietMode` enum: `"ignore" | "suppress" | "defer_flush"`.
2. Default is `"ignore"` for backward compatibility.
3. `"suppress"` and `"defer_flush"` require `quietHours` to be configured on that profile.
4. Routing absent => unchanged non-routed behavior.

#### Change 2 - Resolve policy + planning metadata

Update policy resolution (`notification-policy.ts`) and policy planning (`notification-policy-ops.ts`) to include per-profile `alertsQuietMode` in resolved routing metadata and fingerprint inputs.

Required fingerprint additions:
- profile `alertsQuietMode`
- profile quiet-hours window
- effective alerts cadence per profile
- planned/applied flush bindings (`alertsFlushByProfile`) for `defer_flush` profiles

#### Change 3 - Quiet-hours enforcement in alerts evaluation

Extend `shopify.evaluateAlerts` args from current `{ stateDir?: string }` to:

```ts
{
  stateDir?: string,
  profileId?: string,
  timezoneOverride?: string,
  quietHours?: { startLocalTime: string; endLocalTime: string },
  quietMode?: "ignore" | "suppress" | "defer_flush"
}
```

Strict args rules:
1. Existing callers with only `stateDir` remain valid.
2. `quietMode` default: `"ignore"` when omitted.
3. If `quietMode` is `suppress` or `defer_flush`, both `profileId` and `quietHours` are required.
4. `timezoneOverride` defaults to config timezone when omitted.

Strict details output contract:

```ts
{
  ok: boolean,
  storeDomain?: string,
  timezone?: string,
  profileId?: string,
  quietPolicy?: {
    mode: "ignore" | "suppress" | "defer_flush",
    inQuietHours: boolean,
    action: "none" | "suppressed" | "queued" | "flushed"
  },
  quietQueue?: {
    queued: boolean,
    suppressedCount?: number,
    flushedCount?: number
  },
  evaluatedRules?: ("low_stock" | "sales_drop")[],
  triggered?: TriggeredAlert[],
  error?: string
}
```

Behavior:
1. `ignore`: current behavior unchanged.
2. `suppress`: if current local time is in quiet window, evaluate rules but do not emit alert message content; return `quietPolicy.action="suppressed"` and `quietQueue.suppressedCount`.
3. `defer_flush`: if in quiet window, evaluate rules and persist pending alert summary for that profile to on-disk queue; return `quietPolicy.action="queued"` and `quietQueue.suppressedCount`.
4. Outside quiet window:
   - normal evaluation behavior,
   - if queued pending summary exists for profile, prepend one deterministic flush line and clear that profile queue after successful emission; return `quietPolicy.action="flushed"` and `quietQueue.flushedCount`.

Queue storage (bounded):
- file: `alerts-quiet-queue.json` under store layout base dir.
- versioned shape with per-profile record:
  - `firstQueuedAt`, `lastQueuedAt`, `suppressedCount`, `rules` set, `sampleMessages` (max 3).
- retention: drop entries older than 48h.
- size bound: max 25 profiles (aligned with routing cap).
- lock-safe writes via existing storage lock pattern.

#### Change 4 - Routed cron payload wiring

In `cron.ts`, routed alerts job payload must include explicit deterministic profile context so the agent can call `shopify.evaluateAlerts` with args:
`{ profileId, timezoneOverride, quietMode, quietHours }`.

Strict cron naming contract:
1. Routed regular alerts job name remains: `shopify-assistant:{storeKey}:alerts:{profileId}`.
2. Routed flush job name: `shopify-assistant:{storeKey}:alerts-flush:{profileId}`.
3. Flush jobs are created only for `defer_flush` profiles.

Strict cron payload contract (testable):
1. Regular routed alerts payload must include profile ID, quiet mode, timezone, and quiet-hours window (if configured).
2. Flush payload must include same context and explicit flush intent language.
3. Tests assert these substrings are present in payload message text (no opaque NL-only contract).

For `defer_flush` profiles:
1. Keep cadence alerts job unchanged.
2. Add one daily flush job per profile at quiet-hours end:
   - name: `shopify-assistant:{storeKey}:alerts-flush:{profileId}`
   - payload asks agent to run `shopify.evaluateAlerts` once with same profile context (outside quiet window expected).
3. Persist flush job IDs in cron state v2.

State schema update (explicitly **v2 extension**, not v3):
- add optional `jobs.alertsFlushByProfile: Record<profileId, jobId>` to existing v2 shape.
- reader compatibility rules:
  1. v2 files without `alertsFlushByProfile` parse as empty map.
  2. writer includes `alertsFlushByProfile` only when non-empty.
  3. v1 behavior remains unchanged.

Migration/transition:
1. Routing-on apply creates/updates flush jobs only for `defer_flush` profiles.
2. Switching profile mode away from `defer_flush` disables existing flush job for that profile.
3. Routing-off transition disables all routed alerts and alerts-flush jobs found via full paginated scan.

#### Change 5 - Notification policy outputs and status

`shopify.notificationPolicy` dryRun/apply/report must include:
1. planned/applied `alertsFlushByProfile` bindings where relevant,
2. explicit quiet mode per profile,
3. warnings when `defer_flush` is configured without valid quiet-hours (validation error path).

Strict policy output shape additions:
1. `details.plannedCronBindings.alertsFlushByProfile?: Record<profileId,{enabled:boolean,installed:boolean,existingJobId?:string,atLocalTime:string,timezone:string}>`
2. `details.appliedCronBindings.alertsFlushByProfile?: Record<profileId,{jobId:string,name:string,enabled:boolean,atLocalTime:string,timezone:string}>`
3. `details.routing.alertsQuietModesByProfile?: Record<profileId,"ignore"|"suppress"|"defer_flush">`

`shopify.status.notifications` must include optional alerts quiet summary when routing exists:
- `alertsQuietModesByProfile`
- `alertsQuietQueue` summary (`queuedProfiles`, `oldestQueuedAt`, `totalSuppressed`)

Strict status shape:
```ts
notifications: {
  ...,
  alertsQuietModesByProfile?: Record<string, "ignore" | "suppress" | "defer_flush">,
  alertsQuietQueue?: {
    queuedProfiles: string[],
    oldestQueuedAt?: string,
    totalSuppressed: number
  }
}
```

Omission rules:
1. No routing configured => both keys omitted.
2. Routing configured and queue empty => include `alertsQuietModesByProfile`, include `alertsQuietQueue` with empty `queuedProfiles` and `totalSuppressed: 0`.

#### Change 6 - Schema, docs, tests

1. Update `openclaw.plugin.json` schema + UI hints for `alertsQuietMode`.
2. Update `SKILL.md` with suppression vs defer_flush behavior and operational examples.
3. Add/extend tests for:
   - profile validation for `alertsQuietMode`
   - `evaluateAlerts` suppression and queue/flush behavior
   - cron routed flush job install/migration/disable behavior
   - notificationPolicy details/report changes
   - status queue summary fields

---

### Out of Scope

- Plugin-side direct message dispatcher.
- Delivery-channel specific batching/retry mechanics.
- Webhook-triggered alert delivery.

---

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/src/notification-policy.ts` | Add `alertsQuietMode` config/validation/resolution |
| `extensions/shopify-assistant/src/notification-policy-ops.ts` | Add quiet-mode fingerprint/planning + bindings |
| `extensions/shopify-assistant/src/alerts.ts` | Add suppress/defer-flush tool-time behavior + queue file handling |
| `extensions/shopify-assistant/src/cron.ts` | Add alerts-flush routed jobs + v2 state extension |
| `extensions/shopify-assistant/index.ts` | Wire updated args/contracts into wrappers/tools |
| `extensions/shopify-assistant/src/status.ts` | Add queue summary fields |
| `extensions/shopify-assistant/openclaw.plugin.json` | Add schema/uiHints for alerts quiet mode |
| `extensions/shopify-assistant/SKILL.md` | Document configuration and operations |
| `extensions/shopify-assistant/src/*.test.ts` | Add/adjust tests for all above behavior |

---

### Acceptance Criteria

**Policy + validation**
1. `alertsQuietMode` validates with enum and default behavior.
2. `suppress`/`defer_flush` fail validation when profile quiet-hours are absent.
3. Fingerprint/report drift changes when quiet mode changes.

**Runtime behavior**
4. In-quiet with `suppress`: no alert message content emitted; suppression details recorded.
5. In-quiet with `defer_flush`: queue file updated with bounded per-profile summary.
6. Out-of-quiet with queued data: one deterministic flush summary emitted and profile queue cleared.
7. `ignore` mode preserves current alerts behavior.

**Cron + state**
8. `defer_flush` profiles install one flush job at quiet end with deterministic naming.
9. Removing `defer_flush` disables flush jobs idempotently.
10. Routing-off disables routed alerts and alerts-flush jobs via full paginated scan.
11. `cron-state.json` v2 can read/write `alertsFlushByProfile` without breaking existing v1/v2 transitions.

**Status + policy tools**
12. `notificationPolicy` dryRun/apply/report include quiet mode + flush bindings when present.
13. `status.notifications` shows quiet mode/queue summaries only when routing exists.
14. `evaluateAlerts` returns strict `quietPolicy`/`quietQueue` details contracts for suppress/defer/flush actions.

**Regression**
15. Existing non-routing and WP-009 routing behavior remains functional when quiet mode is `ignore`.
16. Full test suite passes.

---

### Safety Constraints

- Keep dispatch primitive as `cron-announce`.
- Do not leak tokens/secrets in queue/status/tool output.
- Queue file must be bounded, lock-safe, and garbage-collected.
- Preserve backward compatibility when quiet mode config is absent.

---

### Rollback Plan

Before implementation:
```bash
PRE_WP010_HEAD=$(git rev-parse HEAD)
echo "Pre-WP010 HEAD: $PRE_WP010_HEAD"
```

If rollback is needed after merge:
```bash
git revert <WP010_COMMIT_SHA>
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

State note:
- Revert restores code only.
- If queue files remain, clear `alerts-quiet-queue.json` manually per store if needed.

---

### Review Checklist

- [ ] `alertsQuietMode` schema + runtime validation aligned
- [ ] `evaluateAlerts` quiet suppression/queue semantics deterministic
- [ ] queue file lock/retention/bounds implemented and tested
- [ ] routed alerts flush job creation/disable idempotent
- [ ] v2 state/report extensions backward compatible
- [ ] explicit args/details/payload contracts implemented exactly as packet
- [ ] status and policy tool contracts updated and tested
- [ ] full tests pass

---

### Notes / Discussion

- [Owner / 2026-03-05T14:15:30Z] Requested to continue with WP-010.
- [Codex / 2026-03-05T14:15:30Z] Drafted WP-010 packet focused on cron-aligned alerts quiet-hours suppression and deferred flush behavior, based on WP-009 completed scope and codebase constraints.
- [Reviewer / 2026-03-05T14:15:30Z] Requested stronger packet contract precision: explicit `evaluateAlerts` args/details shape, deterministic cron payload + flush naming/cleanup, explicit v2 state extension compatibility, and pinned status/policy output keys for testability.
- [Codex / 2026-03-05T14:15:30Z] Revised WP-010 draft to add strict args/details contracts, deterministic cron payload requirements, explicit `cron-state.json` v2 extension rules, and exact status/policy output schema additions. Status remains `draft` pending approval.
- [Codex / 2026-03-05T14:56:52Z] Re-review complete: the revised packet closes all five previously flagged contract gaps (tool args/details, cron payload/naming, state v2 extension rules, policy/status output schemas, and AC/checklist alignment). Kept status as `draft` per workflow; packet is now approval-ready.
- [Owner / 2026-03-05T14:15:30Z] Final approval granted for WP-010.
- [Codex / 2026-03-05T14:15:30Z] Status moved to `in-progress`; implementation started.
- [Codex / 2026-03-05T15:16:10Z] WP-010 implementation completed and validated. Added `alertsQuietMode` policy/schema support, routed `alerts-flush` cron jobs + v2 state extension, strict quiet-mode args/queue/flush behavior in `shopify.evaluateAlerts`, status quiet-mode/queue summaries, notification-policy planned/applied/report flush bindings, and docs updates. Test result: `npm test` passed (13 files, 124 tests). Status moved to `review-requested`.
- [Codex / 2026-03-05T15:26:25Z] Live gateway/runtime validation on host deployment completed: cache clear + restart (`/tmp/tsx-1000`, `systemctl --user restart openclaw-gateway`), health gate passed (`active`). Tool checks via `/tools/invoke` all returned HTTP 200: `shopify.ping`, `shopify.status`, `shopify.notificationPolicy` (`report`), and `shopify.evaluateAlerts` (default args). WP-010 quiet-mode runtime checks executed against a controlled temp `stateDir` with deterministic snapshots: (a) strict args validation (`quietMode=suppress` without profileId => expected error), (b) `suppress` in-quiet returned `quietPolicy.action=\"suppressed\"` with no alert body emission, (c) `defer_flush` in-quiet created `alerts-quiet-queue.json` with profile record, (d) `defer_flush` out-of-quiet returned `quietPolicy.action=\"flushed\"` and queue file was cleared (`profiles: {}`). No runtime blocker observed.
- [Owner / 2026-03-05T15:43:26Z] Final approval confirmed and packet closed.

*Archived.*
