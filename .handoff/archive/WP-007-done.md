# Current Work Packet

## WP-007 — Notification Policy (Phase 1, Cron-Aligned)

**Status:** done
**Gate:** G2 (user-facing behavior + persistent policy config)
**Drafted:** 2026-03-04T19:39:21Z
**Revised:** 2026-03-05T01:32:08Z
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
- WP-006: Implemented and runtime-validated webhook sync closure + idempotent webhook setup tool.

**Why WP-007 was reworked:**
- Prior draft assumed plugin-direct dispatch/queueing that does not match current runtime.
- Current proactive delivery is primarily gateway cron delivery (`delivery.mode: "announce"`) from `cron.ts`.
- `webhook.ts` currently schedules sync only; it does not generate outbound notification payloads.

---

### Hypothesis

A deterministic notification policy can be delivered in Phase 1 only if it is aligned
with the existing dispatch primitive:

1. **Dispatch primitive:** gateway cron jobs with `delivery.mode: "announce"`.
2. **Content producers:** existing plugin tools (`shopify.dailyBrief`, `shopify.evaluateAlerts`).
3. **Webhook topics:** tracked as signals/observability only in this phase (no direct per-webhook message dispatch).

This provides customer-controlled cadence now, without introducing an unsupported
plugin-side send path.

---

### Scope

#### Change 1 — Define dispatch contract (source of truth + mechanism)

WP-007 Phase 1 uses this contract:

1. Outbound proactive messages are sent by gateway cron jobs (`announce` mode), not by plugin-direct send calls.
2. Delivery routing source of truth is plugin config `delivery.to` + optional `delivery.channel`.
3. Cron install/apply behavior is config-aligned (no ambiguous split between ad-hoc cron args and plugin config state).

Implementation direction:
- **Chosen path:** enhance existing `shopify.installCron` (no new tool in Phase 1).
- `shopify.installCron` remains backward compatible with existing required args.
- Add optional config-derived mode:
  - if `storeKey/chatId/channel` args are omitted in a policy-driven call path, derive from plugin config:
    - `storeKey := config.storeDomain.toLowerCase()`
    - `chatId := config.delivery.to`
    - `channel := config.delivery.channel` (optional)
- Wiring note (explicit): because `installCronTool` is currently registered directly and is pluginConfig-unaware, Phase 1 must change `index.ts` registration to a wrapper that merges config-derived defaults before delegating to `installCronTool.execute`.

#### Change 2 — Define normalized topic taxonomy + webhook mapping

Canonical policy topic keys (slash format):
- `brief/daily`
- `alerts/evaluate`
- `webhook/orders/create`
- `webhook/orders/updated`
- `webhook/products/update`
- `webhook/app/uninstalled`

Mapping rule from Shopify header `x-shopify-topic`:
- Normalize to lowercase + trim.
- `orders/create` -> `webhook/orders/create`
- `orders/updated` -> `webhook/orders/updated`
- `products/update` -> `webhook/products/update`
- `app/uninstalled` -> `webhook/app/uninstalled`
- Unknown topics: ignore for policy in Phase 1, but record in diagnostics as `webhook/unknown`.

#### Change 3 — Define policy model (Phase 1)

Add optional `notifications` policy config (schema + type + parser), with defaults preserving current behavior.

Exact config shape (deterministic):
```json
"notifications": {
  "topics": {
    "brief/daily": { "mode": "cron", "atLocalTime": "09:00" },
    "alerts/evaluate": { "mode": "cron", "everyMinutes": 60 },
    "webhook": {
      "defaultMode": "track",
      "topics": {
        "orders/create": "track",
        "orders/updated": "track",
        "products/update": "track",
        "app/uninstalled": "track",
        "unknown": "track"
      }
    }
  }
}
```

Schema/typing rules:
1. `notifications` is optional.
2. `notifications.topics` is optional; missing keys use defaults.
3. `notifications.topics.webhook.topics` allows only explicit keys:
   - `orders/create`, `orders/updated`, `products/update`, `app/uninstalled`, `unknown`.
4. No wildcard key (`webhook/*`) is stored in config; wildcard semantics apply only to effective normalized policy output.

Supported modes by topic in Phase 1:
- `brief/daily`: `off | cron`
- `alerts/evaluate`: `off | cron`
- `webhook/*`: `off | track` (track-only in this phase; no proactive dispatch)

Policy fields:
- `brief/daily` with optional `atLocalTime` override.
- `alerts/evaluate` with optional `everyMinutes` where value must be an integer between **5** and **720** (inclusive).
- `webhook/*` track toggle only.

Precedence rules (explicit):
1. `notifications.*` is authoritative when present.
2. `refresh.everyHours` remains authoritative for refresh job cadence (no `notifications` override in Phase 1).
3. Daily brief precedence:
   - if `notifications.brief/daily.mode = off` -> disable daily brief cron job.
   - if `notifications.brief/daily.mode = cron` and `atLocalTime` set -> use that time.
   - else fall back to `brief.atLocalTime`, then default `09:00`.
4. Alerts precedence:
   - if `notifications.alerts/evaluate.mode = off` -> disable alerts cron job.
   - if `notifications.alerts/evaluate.mode = cron` -> enable alerts cron job with cadence from `everyMinutes` when set, else 60m default.
   - `everyMinutes` outside [5, 720] is invalid and must fail policy parsing (no silent clamp).
   - if `alerts.enabled === false`, effective alerts mode is forced `off` (do not schedule alerts job) to avoid no-op announcements.
5. Webhook policy precedence:
   - `notifications.webhook/* = off` hides that topic from policy-derived status signal reporting.
   - `notifications.webhook/* = track` includes it in status signal reporting.

#### Change 4 — Define content source per topic

Explicitly lock content source to avoid ambiguity:

1. `brief/daily` content source: existing `shopify.dailyBrief` tool output.
2. `alerts/evaluate` content source: existing `shopify.evaluateAlerts` tool output.
3. `webhook/*` content source: **none in Phase 1** (track-only; no direct outbound message body generation).

No new alert logic or KPI logic in this packet.

#### Change 5 — State model (no plugin queue in Phase 1)

To resolve queue ambiguity:

1. **No plugin-side notification dispatcher queue** is introduced in WP-007 Phase 1.
2. Existing state sources remain authoritative:
   - `cron-state.json` for installed job IDs.
   - audit logs for webhook signal evidence.
3. If any new state file is added for policy metadata, it must use `withLock` + atomic JSON write patterns and bounded size.

#### Change 6 — Tight observability contract in `shopify.status`

Extend status details with a concrete contract:

- `notifications.dispatchPrimitive`: `"cron-announce"`
- `notifications.deliverySource`: `"config.delivery"`
- `notifications.effectivePolicy`: normalized topic->mode map
- `notifications.cronBindings`: installed/active bindings for `refresh`, `dailyBrief`, `alerts`
- `notifications.webhookSignals24h`: counts by normalized webhook topic key
- `notifications.webhookLastSeenAt`: last seen timestamp by normalized webhook topic key

Status aggregation source and bounds (explicit):
1. Source: `readAuditEvents(layout, { kind: "webhook", startDate: now-24h, endDate: now, limit: 5000 })` from `src/audit.ts`.
2. Topic normalization for aggregation uses the same mapping contract in Change 2.
3. `webhookSignals24h` counts only events with `ok === true` and `data.processed === true`.
4. `webhookLastSeenAt` tracks latest timestamp per normalized key from `ok === true` events (processed or replay-skipped).
5. Unknown/unmapped topics aggregate under single key `webhook/unknown` (no per-topic unbounded map growth).
6. If `readAuditEvents` hits the 5000-event limit, expose `notifications.webhookSignalsTruncated: true` in status details.

#### Change 7 — Documentation and tests

1. Update `SKILL.md` with Phase 1 behavior and explicit note that webhook topics are track-only in this packet.
2. Add tests for:
   - policy parser and bounds
   - topic normalization/mapping
   - cron policy application behavior
   - status observability contract
3. Keep full suite green.

---

### Out of Scope

- Plugin-direct send primitive or in-plugin dispatcher engine.
- File-backed notification queue for outbound message dispatch.
- Real-time per-webhook customer notifications (beyond cron-driven proactive flows).
- End-user UI for policy editing.
- Multi-channel fanout per topic.
- Quiet-hours personalization per contact.

---

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/index.ts` | Extend config typing/validation and wire policy parsing defaults into plugin registration |
| `extensions/shopify-assistant/openclaw.plugin.json` | Add `notifications` schema + UI hints |
| `extensions/shopify-assistant/src/notification-policy.ts` | **NEW** policy parser/normalizer + topic mapping helpers |
| `extensions/shopify-assistant/src/cron.ts` | Apply policy to job cadence/enabled state while preserving `announce` delivery primitive |
| `extensions/shopify-assistant/src/status.ts` | Add notification observability contract fields |
| `extensions/shopify-assistant/src/webhook.ts` | Add normalized topic mapping for tracking/diagnostics |
| `extensions/shopify-assistant/SKILL.md` | Document Phase 1 policy model + track-only webhook topics |
| `extensions/shopify-assistant/index.test.ts` | Tool registration/precondition coverage for policy apply path |
| `extensions/shopify-assistant/src/notification-policy.test.ts` | **NEW** policy parsing + mapping + bounds tests |
| `extensions/shopify-assistant/src/status.test.ts` | **NEW/UPDATED** observability contract tests |
| `extensions/shopify-assistant/src/cron.test.ts` | **NEW/UPDATED** policy-to-cron behavior tests |

---

### Acceptance Criteria

**Dispatch contract**
1. Packet defines and implementation uses `cron-announce` as the only proactive dispatch primitive.
2. Apply path is explicitly `shopify.installCron` enhancement (no parallel policy tool in Phase 1).
3. Delivery target source of truth is plugin config `delivery` (with explicit backward-compatible behavior documented for legacy `installCron` args).

**Topic model + mapping**
4. Canonical normalized topic keys are slash-format and documented.
5. Webhook header topics map deterministically to normalized keys.

**Policy behavior (Phase 1)**
6. Precedence rules between `notifications.*` and legacy knobs (`brief.*`, `alerts.*`, `refresh.*`) are implemented exactly as specified.
7. `brief/daily` and `alerts/evaluate` modes (`off|cron`) enforce cron behavior.
8. `webhook/*` modes (`off|track`) do not attempt outbound sends.
9. Invalid policy values fail with actionable errors.

**State and safety**
10. No plugin-side outbound queue/dispatcher is introduced in this packet.
11. Any new state writes use existing lock/atomic patterns and bounded payloads.

**Observability**
12. `shopify.status` includes the defined `notifications.*` contract fields.
13. `shopify.status` webhook signal aggregation uses `readAuditEvents` with explicit 24h window and 5000-event bound.
14. Status reflects webhook signal counts and last-seen timestamps by normalized key.

**Regression**
15. Existing tools continue to work.
16. Full test suite passes.

---

### Safety Constraints

- Never log/return secrets or delivery identifiers beyond existing safe patterns.
- Do not introduce plugin-direct external message send path in Phase 1.
- Preserve webhook HMAC/replay behavior from WP-006.
- Policy config must remain optional and backward compatible.
- No OpenClaw core changes.

---

### Rollback Plan

Before implementation:
```bash
PRE_WP007_HEAD=$(git rev-parse HEAD)
echo "Pre-WP007 HEAD: $PRE_WP007_HEAD"
```

If rollback is needed:
```bash
if [ -n "$(git status --porcelain)" ]; then
  echo "Dirty worktree — stash or commit first" >&2
else
  git reset --hard "$PRE_WP007_HEAD"
  rm -rf /tmp/tsx-1000
  systemctl --user restart openclaw-gateway
fi
```

State rollback notes:
1. If policy metadata files are introduced, include explicit purge commands in implementation notes.
2. Cron job IDs in `cron-state.json` remain recoverable by rerunning policy-apply/install tool.

---

### Review Checklist

- [ ] Dispatch primitive explicitly defined as `cron-announce`
- [ ] Single apply path chosen (enhanced `shopify.installCron`, no parallel policy tool)
- [ ] Delivery source-of-truth ambiguity resolved (config vs cron args)
- [ ] Precedence rules across `notifications.*`, `brief.*`, `alerts.*`, `refresh.*` are explicit and tested
- [ ] Canonical topic keys and webhook header mapping defined and tested
- [ ] Content source defined per topic (including webhook track-only rule)
- [ ] No plugin dispatcher queue introduced in Phase 1
- [ ] Any new state writes are lock-safe and bounded
- [ ] `shopify.status` notifications contract implemented and tested (including explicit audit source and bounds)
- [ ] `SKILL.md` updated for Phase 1 behavior and limits
- [ ] Full tests pass

---

### Notes / Discussion

- [Codex / 2026-03-04T19:39:21Z] Promoted WP-007 into `CURRENT.md` by owner instruction after archiving WP-006.
- [Codex / 2026-03-04T19:39:21Z] Status is `draft`; implementation must not start until packet reaches approved state per collaboration process.
- [Codex / 2026-03-04T21:39:04Z] Reworked packet after No-Go review: removed plugin-direct dispatcher assumption, defined cron-aligned dispatch primitive, normalized topic mapping contract, explicit content-source contract, no-queue Phase 1 boundary, and concrete `status` observability requirements.
- [Codex / 2026-03-04T22:09:29Z] Follow-up rework for implementation readiness: selected single apply path (enhanced `shopify.installCron`), added explicit precedence matrix for `notifications.*` vs legacy knobs, and bound `shopify.status` webhook aggregation to `readAuditEvents` with 24h/5000-event limits and truncation flag.
- [Codex / 2026-03-04T22:14:45Z] Final clarification pass: made `notifications` JSON shape fully concrete (explicit webhook subtopic keys, no config wildcard), set exact bounds for `alerts/evaluate.everyMinutes` (integer 5..720, fail on invalid), and explicitly documented `index.ts` wrapper wiring required for config-derived `installCron` defaults.
- [Owner / 2026-03-05T00:04:27Z] Final approval granted. WP-007 status set to `approved`. Codex may begin implementation.
- [Codex / 2026-03-05T00:19:34Z] Implementation complete and ready for review. Delivered Phase 1 cron-aligned policy wiring: (1) config-aware `shopify.installCron` wrapper in `index.ts` with policy-derived defaults and backward-compatible explicit args, (2) strict `notifications` parser/mapping in new `src/notification-policy.ts`, (3) policy-aware cron job enablement/cadence in `src/cron.ts`, (4) webhook audit normalization via `policyTopic` in `src/webhook.ts`, (5) status notifications contract with bounded 24h webhook aggregation/truncation in `src/status.ts`, (6) schema+UI updates in `openclaw.plugin.json`, (7) docs update in `SKILL.md`, and (8) new/updated tests (`notification-policy.test.ts`, `cron.test.ts`, `status.test.ts`, `index.test.ts`). Verification: `npm test` passed (11 files, 92 tests).
- [Claude Code / 2026-03-05T01:24:00Z] Review complete: Pass with 1 medium issue in `status` aggregation canonicalization (`event.data.policyTopic` could leak non-canonical keys into output map).
- [Codex / 2026-03-05T01:29:00Z] Addressed review finding by canonicalizing `policyTopic` through a strict normalizer and adding regression test coverage for foreign/non-canonical values. Verification: `npm test` passed (11 files, 93 tests). Follow-up commit: `8a6c5f4`.
- [Owner / 2026-03-05T01:32:08Z] WP-007 accepted and closed. Packet archived as done.
