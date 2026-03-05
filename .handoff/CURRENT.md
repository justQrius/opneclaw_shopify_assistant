# Current Work Packet

## WP-009 — Per-User Quiet Hours and Channel Routing Rules (Cron-Aligned)

**Status:** review-requested
**Gate:** G2 (user-facing behavior + persistent policy config)
**Drafted:** 2026-03-05T02:45:44Z
**Author:** Codex (planner role by owner request)

---

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for project conventions and collaboration rules.

**What happened before this packet:**
- WP-001: test/config hygiene baseline.
- WP-002: webhook route wired into plugin registration.
- WP-003: `app/uninstalled` cleanup route added.
- WP-004: local test infrastructure stabilized.
- WP-005: live deployment validation on this Linux system.
- WP-006: webhook execution gap closed + setup tool + docs/tests.
- WP-007: notification policy phase 1 (cron-aligned, track-only webhooks).
- WP-008: operator flow for policy management (`dryRun` / `apply` / `report`).

**Why WP-009 exists:**
- Proactive notifications currently target one global destination (`delivery.channel` + `delivery.to`).
- Operators need controlled routing by recipient/channel and quiet-hours behavior without introducing a plugin-side dispatcher/queue.

---

### Hypothesis

Adding a deterministic routing layer in notification policy and cron installation will provide practical per-user delivery control while preserving existing architecture (`cron-announce`) if we:

1. Define explicit delivery profiles and topic-to-profile routing rules.
2. Enforce quiet hours for daily brief scheduling per profile.
3. Keep alerts routing deterministic per profile (with quiet-hours suppression for alerts explicitly out of scope in this phase).
4. Expose routing outcomes in `shopify.notificationPolicy` and `shopify.status`.

---

### Scope

#### Change 1 — Add routing config model under `notifications`

Extend `NotificationsConfig` with optional routing block:

```json
"notifications": {
  "routing": {
    "profiles": [
      {
        "id": "ops-day",
        "channel": "telegram",
        "to": "123456",
        "timezone": "America/New_York",
        "quietHours": { "startLocalTime": "22:00", "endLocalTime": "07:00" }
      }
    ],
    "topicRoutes": {
      "brief/daily": ["ops-day"],
      "alerts/evaluate": ["ops-day"]
    }
  }
}
```

Validation rules (deterministic):
1. `profiles` must be a non-empty array when `routing` is present.
2. `profiles[].id` unique, pattern `^[a-z0-9][a-z0-9-_]{1,31}$`.
3. `profiles[].to` required non-empty string.
4. `profiles[].channel` optional non-empty string.
5. `profiles[].timezone` optional; if missing, inherit root `timezone`; if provided, must be valid IANA timezone.
6. `quietHours` optional; if present both `startLocalTime`/`endLocalTime` required `HH:MM`, and cannot be equal.
7. `topicRoutes` is required when `routing` is present and must include both keys:
   - `brief/daily`
   - `alerts/evaluate`
8. `topicRoutes` supports only those two keys (no extras).
9. Each route list must be a non-empty array of valid profile IDs; duplicate IDs in a route list are config errors.
10. Unknown profile IDs in routes are config errors.
11. `profiles.length` max is 25 (hard cap for predictable cron fanout and bounded status payload size).

Backward compatibility:
- If `notifications.routing` is absent, existing single-target behavior remains unchanged.

Routing activation semantics:
1. Routing **supplements** existing global delivery config; it does not remove `delivery.to` requirement.
2. Root `delivery.channel` / `delivery.to` remains source-of-truth for non-routed baseline mode and the single refresh job.
3. When `notifications.routing` is present:
   - `shopify.notificationPolicy` operates in routing-aware mode.
   - `shopify.installCron` wrapper also operates in routing-aware mode.
4. To avoid ambiguity, `shopify.installCron` calls that pass explicit `chatId` or `channel` while routing is enabled must fail with actionable error (use routing profiles instead).

#### Change 2 — Resolve effective routing policy

Add normalized routing resolution helper(s) in `src/notification-policy.ts`:
1. Build `resolvedProfiles` with inherited timezone defaults.
2. Build `resolvedTopicRoutes` for `brief/daily` and `alerts/evaluate`.
3. Provide quiet-hours utility helpers:
   - local-time parse
   - "time-in-window" check (supports overnight windows)
   - daily-brief schedule adjustment to quiet end when needed

Determinism requirement:
- Routing resolution must be pure and stable for identical input.
- Canonical ordering rules are required:
  - profile maps emitted sorted by `profileId` ascending
  - route arrays preserved in operator-config order unless deduplicated for validation
  - status/tool output arrays should sort by `profileId` for stable snapshots/fingerprints

#### Change 3 — Cron installation supports routed profiles

Update cron job planning/install path so proactive jobs are profile-aware.

Rules:
1. Keep one `refresh` job per store (no routed fanout for refresh).
2. Create one `dailyBrief` job per routed profile in `topicRoutes["brief/daily"]`.
3. Create one `alerts` job per routed profile in `topicRoutes["alerts/evaluate"]`.
4. Job names include profile suffix:
   - `shopify-assistant:{storeKey}:daily-brief:{profileId}`
   - `shopify-assistant:{storeKey}:alerts:{profileId}`
5. Delivery for each routed job uses that profile's `channel`/`to`.
6. Daily brief quiet-hours enforcement:
   - if configured brief time is inside profile quiet-hours window,
   - schedule at quiet-hours end for that profile timezone.
7. Alerts quiet-hours suppression is **not** implemented in WP-009 (explicit deferral).
8. Job discovery must be store-scoped and complete:
   - use query prefix `shopify-assistant:{storeKey}:`
   - paginate until `hasMore === false` (no fixed `limit:200` assumption).
9. Job discovery can stop early once all target names for the current plan are resolved (bounded runtime) **only for routing-on target resolution**.

State + idempotency migration (required):
1. Introduce `cron-state.json` **version 2** shape for routed jobs:
   - `version: 2`
   - `jobs.refresh?: string`
   - `jobs.dailyBriefByProfile: Record<profileId, jobId>`
   - `jobs.alertsByProfile: Record<profileId, jobId>`
   - `updatedAt?: string`
2. On first routed apply when prior state is v1 (single `dailyBrief`/`alerts` IDs):
   - install/upsert routed jobs first,
   - then disable legacy non-profile jobs named:
     - `shopify-assistant:{storeKey}:daily-brief`
     - `shopify-assistant:{storeKey}:alerts`
   - persist v2 state atomically.
3. Do not delete legacy jobs in WP-009; disable to keep rollback safety.
4. Migration must be idempotent (re-applying routing does not duplicate jobs or re-enable legacy single jobs).
5. When routing is absent, installer stays in v1 behavior and must ignore disabled legacy routed jobs.

Routing OFF transition semantics (required):
1. If prior applied state is routed (v2) and current config removes `notifications.routing`:
   - disable all routed jobs matching:
     - `shopify-assistant:{storeKey}:daily-brief:{profileId}`
     - `shopify-assistant:{storeKey}:alerts:{profileId}`
   - upsert/re-enable legacy single jobs:
     - `shopify-assistant:{storeKey}:daily-brief`
     - `shopify-assistant:{storeKey}:alerts`
2. Routed-job disable pass must be driven by a **full paginated `cron.list` prefix scan** (`shopify-assistant:{storeKey}:`) and must not rely on `cron-state.json` routed maps being present/correct.
3. Routing-off disable pass must never use early-stop; it must read all pages and disable every matching routed job found.
4. Transition must be idempotent (re-applying non-routing config does not duplicate or flap jobs).
5. After successful routing-off apply, state file must downgrade to v1 shape (`version:1` with single `dailyBrief`/`alerts` IDs).

Routed `shopify.installCron` return contract (required):
1. `details.jobs[]` must support deterministic mapping back to routed bindings with fields:
   - `kind: "refresh" | "dailyBrief" | "alerts"`
   - `id: string`
   - `name: string`
   - `profileId?: string`
2. `profileId` must be present for routed `dailyBrief`/`alerts` entries and absent for `refresh`.
3. `shopify.notificationPolicy.apply` must use `(kind, profileId)` from this contract, not job-name parsing, to build routed job-id maps.

Implementation boundary:
- Reuse WP-008 shared helper approach; no duplicated config->plan logic across tools.

#### Change 4 — Extend `shopify.notificationPolicy` outputs for routing

`dryRun` / `apply` / `report` must include routed binding summaries:
1. Planned routed bindings grouped by kind/profile.
2. Applied routed bindings with job IDs per profile.
3. Warnings for daily-brief quiet-hours adjustments (when time shifted).

Persisted policy report v2 (required):
1. Keep file path `notification-policy-last-apply.json` but version payload for routing:
   - `version: 2`
   - `appliedAt`
   - `storeKey`
   - `planFingerprint`
   - `bindings.refresh`
   - `bindings.dailyBriefByProfile: Record<profileId,{enabled,atLocalTime,timezone}>`
   - `bindings.alertsByProfile: Record<profileId,{enabled,everyMinutes}>`
   - `jobIds.refresh?: string`
   - `jobIds.dailyBriefByProfile: Record<profileId,jobId>`
   - `jobIds.alertsByProfile: Record<profileId,jobId>`
   - `changed`
   - `warnings`
2. `planFingerprint` inputs must include:
   - effective policy map
   - resolved routing profiles (id/channel/to/timezone/quietHours)
   - resolved topic routes
   - quiet-hours-adjusted daily brief effective times by profile
   - alerts cadence by profile
3. `changed` must compare prior-v2 fingerprint + routed job-id maps.
4. Reading prior v1 report is allowed; first routed apply against v1 prior must set `changed: true`.
5. `report` drift comparison must use routed job-id maps (not single IDs).
6. v2 read behavior is required across tools:
   - `notification-policy-ops.ts` and `status.ts` must parse both v1 and v2 report/state shapes.
   - v1 data must not be treated as missing/unparseable during mixed-version transition.

No contract regression:
- Maintain existing top-level success/failure envelope.
- Do not leak secrets/tokens.

#### Change 5 — Status observability for routing

Extend `shopify.status` notifications details with optional routing summary block:

- `routingProfiles`: list of active profile IDs.
- `topicRoutes`: resolved route map for `brief/daily` and `alerts/evaluate`.
- `quietHoursAdjustedProfiles`: profile IDs whose daily-brief schedule is currently adjusted due to quiet hours.

These fields should be omitted when routing is not configured.
When routing is configured, status must read and expose v2 state/report without fallback loss.

#### Change 6 — Schema/docs/tests

1. Update `openclaw.plugin.json` schema + `uiHints` for `notifications.routing`.
2. Update `SKILL.md` with routing + quiet-hours configuration and examples.
3. Add/extend tests for:
   - config validation and normalization
   - job planning/install with routed profiles
   - quiet-hours daily-brief adjustment behavior
   - `notificationPolicy` detail shapes with routing
   - `status` routing fields presence/omission

---

### Out of Scope

- Plugin-side outbound dispatcher/queue.
- Webhook-triggered outbound notifications.
- Quiet-hours suppression/queueing for `alerts/evaluate` (defer to WP-010).
- OpenClaw core changes.

---

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/src/notification-policy.ts` | Add routing config types, validation, normalization, quiet-hours helpers |
| `extensions/shopify-assistant/src/notification-policy-ops.ts` | Extend planning/apply/report structures for routed bindings |
| `extensions/shopify-assistant/src/cron.ts` | Add profile-aware dailyBrief/alerts job planning/upsert |
| `extensions/shopify-assistant/index.ts` | Wire routing-aware policy resolution/install flow into tools |
| `extensions/shopify-assistant/src/status.ts` | Add optional routing summary details |
| `extensions/shopify-assistant/openclaw.plugin.json` | Add routing schema + ui hints |
| `extensions/shopify-assistant/SKILL.md` | Document routing and quiet-hours usage |
| `extensions/shopify-assistant/src/notification-policy.test.ts` | Routing + quiet-hours unit tests |
| `extensions/shopify-assistant/src/notification-policy-ops.test.ts` | Routed plan/apply/report tests |
| `extensions/shopify-assistant/src/status.test.ts` | Routing details presence/omission tests |
| `extensions/shopify-assistant/src/cron.test.ts` | Profile-aware job generation tests |
| `extensions/shopify-assistant/index.test.ts` | Tool output shape/regression tests |

---

### Acceptance Criteria

**Config + policy resolution**
1. Routing config validates strictly per rules above.
2. Invalid profile IDs, duplicate IDs, bad timezones, invalid quiet-hours times, and unknown route references fail with actionable errors.
3. `topicRoutes` must contain both keys (`brief/daily`, `alerts/evaluate`); missing either key is a config error.
4. Routing absent => behavior exactly matches WP-008 baseline.
5. Routing enabled + explicit `installCron` `chatId`/`channel` args fails with actionable error.

**Cron behavior**
6. `refresh` remains single-job behavior.
7. `dailyBrief` and `alerts` create/update one job per routed profile.
8. Job names are deterministic and include profile IDs.
9. Daily brief schedule shifts to quiet-hours end when base brief time is inside quiet window.
10. First routed apply from v1 cron state disables legacy single daily-brief/alerts jobs and persists v2 state.
11. Cron discovery is store-scoped and paginated (no fixed 200-job ceiling assumption).
12. Routing-off transition disables routed jobs, upserts legacy single jobs, and downgrades state back to v1.
13. Routing-off disable pass uses full paginated prefix scan and disables all routed jobs found even when `cron-state.json` is missing/incomplete.

**Tool contracts + observability**
14. `shopify.installCron` returns routed jobs with explicit `(kind, profileId)` mapping contract in `details.jobs[]`.
15. `shopify.notificationPolicy dryRun/apply/report` include routed binding details and quiet-hours adjustment warnings when applicable.
16. `shopify.notificationPolicy` report/apply changed logic is based on v2 routed fingerprint + routed job-id maps.
17. `shopify.status.notifications` includes routing summary only when routing config exists; omitted otherwise.
18. Existing `lastPolicyApplyAt` / `lastPolicyApplyChanged` behavior remains intact.
19. v1/v2 state/report are both readable during transition windows (no false “missing” state).

**Regression**
20. Existing non-routing installs and tools remain functional.
21. Full test suite passes.

---

### Safety Constraints

- Keep dispatch primitive as `cron-announce`.
- No plugin-side send queue/dispatcher in WP-009.
- Do not change webhook security behavior (HMAC/replay).
- Keep legacy single-target behavior when routing is absent.
- Avoid any secret/token values in tool details/logs.

---

### Rollback Plan

Before implementation:
```bash
PRE_WP009_HEAD=$(git rev-parse HEAD)
echo "Pre-WP009 HEAD: $PRE_WP009_HEAD"
```

If rollback is needed after merge:
```bash
git revert <WP009_COMMIT_SHA>
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

State rollback notes:
1. Re-run `shopify.notificationPolicy` `dryRun` then `apply` to regenerate expected cron routing state.
2. If routing config is removed, run `shopify.installCron` once to normalize back to single-target jobs.
3. If routed migration disabled legacy single jobs, rollback runbook must include explicitly re-enabling the expected legacy daily-brief/alerts jobs (or fresh `installCron` in non-routing mode).

---

### Review Checklist

- [ ] Routing schema is explicit and implementation-deterministic
- [ ] Validation errors are actionable and bounded
- [ ] Shared helper boundary preserved (no merge-logic drift)
- [ ] Routed cron job naming/upsert is deterministic
- [ ] Routing activation semantics with `delivery.to` and `installCron` args are explicit and enforced
- [ ] Daily brief quiet-hours adjustment logic is correct (including overnight windows)
- [ ] Alerts quiet-hours deferral is explicitly documented and tested as not implemented
- [ ] Cron state v2 migration rules are explicit and idempotent (legacy single jobs disabled on first routed apply)
- [ ] Routing-off transition semantics are explicit/idempotent (disable routed jobs, upsert legacy single jobs, downgrade state to v1)
- [ ] Routed `installCron` return contract includes `profileId` mapping for proactive jobs
- [ ] Notification policy report v2 schema + fingerprint/change/drift inputs are explicit for routed job maps
- [ ] Cron discovery is store-scoped and paginated (no fixed list ceiling)
- [ ] Routing-off disable pass explicitly requires full paginated scan independent of state-file completeness
- [ ] Deterministic ordering rules are explicit (profile map/order stability)
- [ ] v1/v2 read semantics are explicit across status + policy ops
- [ ] `notificationPolicy` output contracts remain stable
- [ ] `status` routing fields correctly present/omitted
- [ ] Backward compatibility without routing config verified
- [ ] Full tests pass

---

### Notes / Discussion

- [Owner / 2026-03-05T02:45:44Z] Requested to proceed to WP-009 planning.
- [Codex / 2026-03-05T02:45:44Z] Drafted WP-009 as cron-aligned routing + quiet-hours phase with explicit deferral of alerts quiet-hours suppression to keep architecture stable and implementation deterministic.
- [Reviewer / 2026-03-05T02:45:44Z] No-Go review: blocked on cron state migration/idempotency, report schema/versioning, routing activation semantics, deterministic route defaults, and cron discovery scalability assumptions.
- [Codex / 2026-03-05T02:45:44Z] Patched WP-009 draft to resolve blockers: added explicit cron-state v2 schema + migration behavior, report v2 + routed fingerprint/change/drift rules, routing activation semantics with `delivery.to` + `installCron` arg behavior, required topic-route keys/defaults, and store-scoped paginated cron discovery requirements.
- [Reviewer / 2026-03-05T02:45:44Z] Follow-up No-Go: blocked on routing-off transition semantics and routed `installCron` return mapping contract (`kind,profileId`), with non-blocking requests for ordering/read/pagination tighten-ups.
- [Codex / 2026-03-05T02:45:44Z] Patched WP-009 draft again: added explicit routing-off idempotent transition + v1 state downgrade rule, required routed `installCron` `details.jobs[]` mapping contract with `profileId`, explicit deterministic ordering rules, v1/v2 read semantics across status/policy ops, and early-stop guidance for paginated discovery.
- [Reviewer / 2026-03-05T02:45:44Z] Final No-Go note: routing-off must explicitly disable all routed jobs via full paginated prefix scan even when state is missing/incomplete; early-stop must be forbidden for routing-off cleanup.
- [Codex / 2026-03-05T02:45:44Z] Patched final blocker: routing-off cleanup now explicitly requires full paginated prefix scan independent of state maps and forbids early-stop; early-stop now scoped to routing-on target resolution only.
- [Reviewer / 2026-03-05T03:28:14Z] Re-review verdict: Go (implementation-ready). Routing-off full-scan cleanup and early-stop scoping are now explicit and deterministic.
- [Owner / 2026-03-05T03:28:14Z] Final approval granted; WP-009 status moved to `approved`.
- [Codex / 2026-03-05T03:46:46Z] Implementation completed for WP-009 and moved to `review-requested`. Added routing + quiet-hours policy resolution, routed cron install/state v2 + routing-off full-scan cleanup, routed notificationPolicy apply/report v2 persistence, status routing observability fields, config schema/uiHints, and SKILL.md docs. Validation: `npm test` passing (12 files, 117 tests).
- [Codex / 2026-03-05T04:33:16Z] Live deployment validation completed on this Linux OpenClaw instance: (1) baseline report OK with no routing, (2) temporary routing config applied with backup, gateway restarted, `shopify.notificationPolicy` dryRun/apply/report returned routed profile/topic details and quiet-hours adjustment warning, `cron-state.json` + `notification-policy-last-apply.json` moved to v2 with routed maps, `shopify.status` exposed routing summary fields, (3) routing removed and reapplied, apply/report returned legacy bindings, state/report downgraded to v1, status routing fields omitted, (4) original `~/.openclaw/openclaw.json` restored from backup and gateway restarted; post-restore `shopify.ping` OK and report shows expected `config_changed_since_last_apply` drift hint.
