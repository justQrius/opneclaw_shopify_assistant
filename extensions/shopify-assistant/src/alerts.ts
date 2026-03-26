import * as path from "node:path";

import { createAuditLogger, sanitizeError } from "./audit.js";
import type {
  DailyKpiSnapshot,
  InventoryWatchSnapshot,
  SnapshotMeta,
  SnapshotsContainer,
} from "./snapshots.js";
import { ensureStorageLayout, readJsonFile, resolveStateDir, withLock, writeJsonFile } from "./storage.js";
import {
  addDaysIsoDate,
  formatDateInTimeZone,
  formatInt,
  formatMoney,
  formatVariantName,
  isValidTimezone,
  parseLocalTimeHHMM,
  pickKpiForDate,
  safeArray,
} from "./utils.js";
import { isLocalTimeInQuietWindow, type AlertsQuietMode } from "./notification-policy.js";
import { formatWatchlistEntry } from "./watchlist.js";

type ToolContext = {
  pluginConfig?: unknown;
};

type QuietHoursWindow = {
  startLocalTime: string;
  endLocalTime: string;
};

export type EvaluateAlertsArgs = {
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;
  /** Routed profile id when alerts are evaluated in routing mode. */
  profileId?: string;
  /** Optional timezone override for routed profile evaluation. */
  timezoneOverride?: string;
  /** Optional quiet-hours window used for suppress/defer policy. */
  quietHours?: QuietHoursWindow;
  /** Optional quiet mode override (defaults to ignore). */
  quietMode?: AlertsQuietMode;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
  timezone: string;
  alerts?: {
    enabled?: boolean;
    lowStockThreshold?: number;
  };
};

export type AlertRuleName = "low_stock" | "sales_drop";

export type TriggeredAlert = {
  ruleName: AlertRuleName;
  severity: "info" | "warning" | "critical";
  message: string;
  deduped: boolean;
};

type QuietPolicyAction = "none" | "suppressed" | "queued" | "flushed";

type EvaluateAlertsDetails = {
  ok: boolean;
  storeDomain?: string;
  timezone?: string;
  profileId?: string;
  snapshotAsOf?: string;
  statePath?: string;
  quietPolicy?: {
    mode: AlertsQuietMode;
    inQuietHours: boolean;
    action: QuietPolicyAction;
  };
  quietQueue?: {
    queued: boolean;
    suppressedCount?: number;
    flushedCount?: number;
  };
  evaluatedRules?: AlertRuleName[];
  triggered?: TriggeredAlert[];
  error?: string;
};

type AlertState = {
  lastAlertAt: Partial<Record<AlertRuleName, string>>;
};

type QuietQueueProfileRecord = {
  firstQueuedAt: string;
  lastQueuedAt: string;
  suppressedCount: number;
  rules: AlertRuleName[];
  sampleMessages: string[];
};

type AlertsQuietQueueV1 = {
  version: 1;
  updatedAt?: string;
  profiles: Record<string, QuietQueueProfileRecord>;
};

const SNAPSHOT_LATEST_FILENAME = "latest.json";
const ALERT_STATE_FILENAME = "alert-state.json";
const ALERTS_QUIET_QUEUE_FILENAME = "alerts-quiet-queue.json";

const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const DEDUPE_WINDOW_MS = 12 * 60 * 60 * 1000;
const QUIET_QUEUE_RETENTION_MS = 48 * 60 * 60 * 1000;
const QUIET_QUEUE_MAX_PROFILES = 25;
const QUIET_QUEUE_MAX_SAMPLES = 3;

function parseConfig(
  raw: unknown
):
  | {
      ok: true;
      storeDomain: string;
      timezone: string;
      alertsEnabled: boolean;
      lowStockThreshold: number;
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Config must be an object" };
  }

  const c = raw as Partial<ShopifyAssistantConfig>;
  if (!c.storeDomain || typeof c.storeDomain !== "string") {
    return { ok: false, error: "storeDomain is required" };
  }
  if (!c.storeDomain.endsWith(".myshopify.com")) {
    return { ok: false, error: "storeDomain must end with .myshopify.com" };
  }
  if (!c.timezone || typeof c.timezone !== "string") {
    return { ok: false, error: "timezone is required" };
  }
  if (!isValidTimezone(c.timezone)) {
    return { ok: false, error: `Invalid IANA timezone: ${c.timezone}` };
  }

  const alertsEnabled = (() => {
    const v = c.alerts?.enabled;
    return typeof v === "boolean" ? v : true;
  })();

  const lowStockThreshold = (() => {
    const v = c.alerts?.lowStockThreshold;
    if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_LOW_STOCK_THRESHOLD;
    if (v < 0) return DEFAULT_LOW_STOCK_THRESHOLD;
    return Math.floor(v);
  })();

  return {
    ok: true,
    storeDomain: c.storeDomain,
    timezone: c.timezone,
    alertsEnabled,
    lowStockThreshold,
  };
}

function parseIsoMs(iso: string | undefined): number | null {
  if (typeof iso !== "string" || !iso.trim()) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isDeduped(lastAlertIso: string | undefined, nowMs: number): boolean {
  const lastMs = parseIsoMs(lastAlertIso);
  if (lastMs === null) return false;
  return nowMs - lastMs < DEDUPE_WINDOW_MS;
}

function buildLowStockAlert(params: {
  inventoryWatch: InventoryWatchSnapshot[];
  lowStockThreshold: number;
}): { triggered: boolean; message: string; details: { totalMatches: number; shown: number } } {
  const matches = params.inventoryWatch
    .filter((v) => typeof v?.onHand === "number" && Number.isFinite(v.onHand) && v.onHand <= params.lowStockThreshold)
    .sort((a, b) => {
      const byQty = (a.onHand ?? 0) - (b.onHand ?? 0);
      if (byQty !== 0) return byQty;
      return `${a.productTitle ?? ""} / ${a.variantTitle ?? ""}`.localeCompare(
        `${b.productTitle ?? ""} / ${b.variantTitle ?? ""}`
      );
    });

  const top = matches.slice(0, 5);
  if (top.length === 0) {
    return {
      triggered: false,
      message: "",
      details: { totalMatches: 0, shown: 0 },
    };
  }

  const lead = top[0];
  const leadName = formatWatchlistEntry({
    productTitle: lead?.productTitle ?? "(unknown)",
    variantTitle: lead?.variantTitle,
  });
  const message = [
    `⚠️ Alert: ${leadName} is at ${formatInt(lead?.onHand ?? 0)} units, below your threshold of ${formatInt(params.lowStockThreshold)}.`,
    matches.length > 1 ? `There are ${formatInt(matches.length)} low-stock variants in total.` : "This is the only low-stock variant right now.",
    `Want me to add ${leadName} to your restock watchlist?`,
  ].join("\n");

  return {
    triggered: true,
    message,
    details: { totalMatches: matches.length, shown: top.length },
  };
}

function buildSalesDropAlert(params: {
  dailyKpis: DailyKpiSnapshot[];
  timezone: string;
  now: Date;
}):
  | {
      triggered: false;
      message: "";
      details: { yesterday: string; baselineDates: string[]; hasAllBaseline: boolean };
    }
  | {
      triggered: true;
      message: string;
      details: { yesterday: string; baselineDates: string[]; yesterdayRevenue: number; baselineAvg: number; ratio: number };
    } {
  const todayKey = formatDateInTimeZone(params.now, params.timezone);
  const yesterdayKey = addDaysIsoDate(todayKey, -1);
  const baselineDates = [1, 2, 3, 4].map((w) => addDaysIsoDate(yesterdayKey, -7 * w));

  const y = pickKpiForDate(params.dailyKpis, yesterdayKey);
  const baseline = baselineDates.map((d) => pickKpiForDate(params.dailyKpis, d));

  const hasAllBaseline = baseline.every((k) => !!k);
  if (!y || !hasAllBaseline) {
    return {
      triggered: false,
      message: "",
      details: { yesterday: yesterdayKey, baselineDates, hasAllBaseline },
    };
  }

  const baselineAvg =
    baseline
      .map((k) => (k ? k.revenueAmount : 0))
      .reduce((sum, v) => sum + v, 0) / baseline.length;

  if (!Number.isFinite(baselineAvg) || baselineAvg <= 0) {
    return {
      triggered: false,
      message: "",
      details: { yesterday: yesterdayKey, baselineDates, hasAllBaseline: true },
    };
  }

  const ratio = y.revenueAmount / baselineAvg;
  const triggered = y.revenueAmount < baselineAvg * 0.7;
  if (!triggered) {
    return {
      triggered: false,
      message: "",
      details: { yesterday: yesterdayKey, baselineDates, hasAllBaseline: true },
    };
  }

  const currency = y.currencyCode || baseline[0]?.currencyCode || "";
  const dropPct = (1 - ratio) * 100;
  const message = [
    `📉 Alert: yesterday's revenue was ${formatMoney(y.revenueAmount, currency)}, down ${dropPct.toFixed(1)}% from the same-weekday baseline.`,
    `Baseline for comparison: ${formatMoney(baselineAvg, currency)}.`,
    "Worth checking traffic, merchandising, or a missed campaign before the next trading window.",
  ].join("\n");

  return {
    triggered: true,
    message,
    details: {
      yesterday: yesterdayKey,
      baselineDates,
      yesterdayRevenue: y.revenueAmount,
      baselineAvg,
      ratio,
    },
  };
}

function normalizeQuietQueue(value: unknown): AlertsQuietQueueV1 {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const profilesRaw =
    raw.profiles && typeof raw.profiles === "object"
      ? (raw.profiles as Record<string, unknown>)
      : {};

  const profiles: Record<string, QuietQueueProfileRecord> = {};
  for (const [profileId, entryRaw] of Object.entries(profilesRaw)) {
    if (!entryRaw || typeof entryRaw !== "object") continue;
    const entry = entryRaw as Record<string, unknown>;
    const firstQueuedAt = typeof entry.firstQueuedAt === "string" ? entry.firstQueuedAt : "";
    const lastQueuedAt = typeof entry.lastQueuedAt === "string" ? entry.lastQueuedAt : "";
    const suppressedCount = Number(entry.suppressedCount);
    if (!firstQueuedAt || !lastQueuedAt || !Number.isFinite(suppressedCount) || suppressedCount <= 0) {
      continue;
    }
    const rules = safeArray<unknown>(entry.rules)
      .filter((rule): rule is AlertRuleName => rule === "low_stock" || rule === "sales_drop")
      .sort();
    const sampleMessages = safeArray<unknown>(entry.sampleMessages)
      .filter((message): message is string => typeof message === "string" && message.trim().length > 0)
      .map((message) => message.trim())
      .slice(0, QUIET_QUEUE_MAX_SAMPLES);
    profiles[profileId] = {
      firstQueuedAt,
      lastQueuedAt,
      suppressedCount: Math.floor(suppressedCount),
      rules: Array.from(new Set(rules)),
      sampleMessages,
    };
  }

  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    profiles,
  };
}

function pruneQuietQueue(queue: AlertsQuietQueueV1, nowMs: number): AlertsQuietQueueV1 {
  const profiles = { ...queue.profiles };
  for (const [profileId, entry] of Object.entries(profiles)) {
    const lastQueuedMs = Date.parse(entry.lastQueuedAt);
    if (!Number.isFinite(lastQueuedMs) || nowMs - lastQueuedMs > QUIET_QUEUE_RETENTION_MS) {
      delete profiles[profileId];
    }
  }

  const ids = Object.keys(profiles);
  if (ids.length > QUIET_QUEUE_MAX_PROFILES) {
    const sortedByAge = ids.sort((a, b) => {
      const aMs = Date.parse(profiles[a]?.lastQueuedAt ?? "");
      const bMs = Date.parse(profiles[b]?.lastQueuedAt ?? "");
      const safeAMs = Number.isFinite(aMs) ? aMs : 0;
      const safeBMs = Number.isFinite(bMs) ? bMs : 0;
      if (safeAMs !== safeBMs) return safeAMs - safeBMs;
      return a.localeCompare(b);
    });
    const removeCount = sortedByAge.length - QUIET_QUEUE_MAX_PROFILES;
    for (let i = 0; i < removeCount; i += 1) {
      delete profiles[sortedByAge[i] as string];
    }
  }

  return {
    version: 1,
    updatedAt: queue.updatedAt,
    profiles,
  };
}

function currentLocalTimeHHMM(now: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh = parts.find((part) => part.type === "hour")?.value ?? "00";
  const mm = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}

function parseQuietArgs(params: {
  args: EvaluateAlertsArgs;
  fallbackTimezone: string;
}):
  | {
      ok: true;
      profileId?: string;
      timezone: string;
      quietMode: AlertsQuietMode;
      quietHours?: QuietHoursWindow;
    }
  | { ok: false; error: string } {
  const quietModeRaw = params.args.quietMode;
  let quietMode: AlertsQuietMode = "ignore";
  if (quietModeRaw !== undefined) {
    if (quietModeRaw !== "ignore" && quietModeRaw !== "suppress" && quietModeRaw !== "defer_flush") {
      return { ok: false, error: 'quietMode must be "ignore", "suppress", or "defer_flush"' };
    }
    quietMode = quietModeRaw;
  }

  const profileId =
    typeof params.args.profileId === "string" && params.args.profileId.trim()
      ? params.args.profileId.trim()
      : undefined;
  const timezone =
    typeof params.args.timezoneOverride === "string" && params.args.timezoneOverride.trim()
      ? params.args.timezoneOverride.trim()
      : params.fallbackTimezone;
  if (!isValidTimezone(timezone)) {
    return { ok: false, error: `Invalid IANA timezone: ${timezone}` };
  }

  let quietHours: QuietHoursWindow | undefined;
  if (params.args.quietHours) {
    const startLocalTime =
      typeof params.args.quietHours.startLocalTime === "string"
        ? params.args.quietHours.startLocalTime.trim()
        : "";
    const endLocalTime =
      typeof params.args.quietHours.endLocalTime === "string"
        ? params.args.quietHours.endLocalTime.trim()
        : "";
    if (!parseLocalTimeHHMM(startLocalTime) || !parseLocalTimeHHMM(endLocalTime)) {
      return { ok: false, error: "quietHours.startLocalTime and quietHours.endLocalTime must be HH:MM" };
    }
    if (startLocalTime === endLocalTime) {
      return { ok: false, error: "quietHours.startLocalTime and quietHours.endLocalTime cannot be equal" };
    }
    quietHours = { startLocalTime, endLocalTime };
  }

  if (quietMode !== "ignore") {
    if (!profileId) {
      return { ok: false, error: `profileId is required when quietMode=${quietMode}` };
    }
    if (!quietHours) {
      return { ok: false, error: `quietHours is required when quietMode=${quietMode}` };
    }
  }

  return { ok: true, profileId, timezone, quietMode, quietHours };
}

function summarizeForQueue(message: string): string {
  const firstLine = message.split("\n")[0] ?? "";
  return firstLine.trim();
}

function buildFlushSummaryLine(profileId: string, queued: QuietQueueProfileRecord): string {
  const rulesText = queued.rules.length > 0 ? queued.rules.join(",") : "none";
  return `Deferred alerts flush (${profileId}): suppressed ${formatInt(queued.suppressedCount)} alert(s) from ${queued.firstQueuedAt} to ${queued.lastQueuedAt}; rules=${rulesText}.`;
}

export async function evaluateAlerts(args: EvaluateAlertsArgs = {}, context?: ToolContext) {
  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    const details: EvaluateAlertsDetails = { ok: false, error: parsed.error };
    return {
      content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }],
      details,
    };
  }

  const quietArgs = parseQuietArgs({ args, fallbackTimezone: parsed.timezone });
  if (!quietArgs.ok) {
    const details: EvaluateAlertsDetails = { ok: false, error: quietArgs.error };
    return {
      content: [{ type: "text" as const, text: `Args error: ${quietArgs.error}` }],
      details,
    };
  }

  if (!parsed.alertsEnabled) {
    const details: EvaluateAlertsDetails = {
      ok: true,
      storeDomain: parsed.storeDomain,
      timezone: quietArgs.timezone,
      profileId: quietArgs.profileId,
      quietPolicy: {
        mode: quietArgs.quietMode,
        inQuietHours: false,
        action: "none",
      },
      quietQueue: { queued: false },
      evaluatedRules: [],
      triggered: [],
    };
    return {
      content: [{ type: "text" as const, text: "Alerts are disabled (alerts.enabled=false)." }],
      details,
    };
  }

  const storeKey = parsed.storeDomain.toLowerCase();
  const stateDir =
    typeof args.stateDir === "string" && args.stateDir.trim()
      ? path.resolve(args.stateDir.trim())
      : resolveStateDir(process.env);

  const layout = await ensureStorageLayout(storeKey, { stateDir });
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);
  const statePath = path.join(layout.baseDir, ALERT_STATE_FILENAME);
  const quietQueuePath = path.join(layout.baseDir, ALERTS_QUIET_QUEUE_FILENAME);
  const audit = createAuditLogger(layout, storeKey);

  const read = await readJsonFile<SnapshotsContainer | null>(snapshotLatestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  const container = read.value;
  if (!read.exists || !container) {
    await audit
      .logAlert(
        { rule: "evaluateAlerts", severity: "error", details: { error: "SNAPSHOTS_MISSING" } },
        false
      )
      .catch(() => undefined);

    const text = [
      `Alerts — ${parsed.storeDomain}`,
      "",
      "No snapshots found.",
      "Run shopify.syncNow to generate snapshots, then try again.",
    ].join("\n");
    const details: EvaluateAlertsDetails = {
      ok: false,
      storeDomain: parsed.storeDomain,
      timezone: quietArgs.timezone,
      profileId: quietArgs.profileId,
      statePath,
      error: "SNAPSHOTS_MISSING",
    };
    return {
      content: [{ type: "text" as const, text }],
      details,
    };
  }

  const now = new Date();
  const nowMs = now.getTime();
  const meta = (container.meta ?? null as unknown) as SnapshotMeta | null;

  const dailyKpis = safeArray<DailyKpiSnapshot>(container.dailyKpis);
  const inventoryWatch = safeArray<InventoryWatchSnapshot>(container.inventoryWatch);

  const evaluatedRules: AlertRuleName[] = ["low_stock", "sales_drop"];
  const triggered: TriggeredAlert[] = [];

  const stateDefault: AlertState = { lastAlertAt: {} };

  await withLock(statePath, async () => {
    const priorRead = await readJsonFile<AlertState>(statePath, stateDefault).catch(() => ({
      value: stateDefault,
      exists: false,
    }));
    const prior = priorRead.value && typeof priorRead.value === "object" ? priorRead.value : stateDefault;
    const lastAlertAt =
      (prior.lastAlertAt && typeof prior.lastAlertAt === "object" ? prior.lastAlertAt : {}) as AlertState["lastAlertAt"];

    // Rule 1: low stock
    const lowStock = buildLowStockAlert({
      inventoryWatch,
      lowStockThreshold: parsed.lowStockThreshold,
    });
    const lowStockDeduped = isDeduped(lastAlertAt.low_stock, nowMs);
    await audit
      .logAlert(
        {
          rule: "low_stock",
          severity: lowStock.triggered ? "warning" : "info",
          details: {
            threshold: parsed.lowStockThreshold,
            matches: lowStock.details.totalMatches,
            triggered: lowStock.triggered,
            deduped: lowStockDeduped,
          },
        },
        true
      )
      .catch(() => undefined);
    if (lowStock.triggered && !lowStockDeduped) {
      triggered.push({ ruleName: "low_stock", severity: "warning", message: lowStock.message, deduped: false });
      lastAlertAt.low_stock = now.toISOString();
    }

    // Rule 2: sales drop
    const salesDrop = buildSalesDropAlert({ dailyKpis, timezone: parsed.timezone, now });
    const salesDropDeduped = isDeduped(lastAlertAt.sales_drop, nowMs);
    await audit
      .logAlert(
        {
          rule: "sales_drop",
          severity: salesDrop.triggered ? "warning" : "info",
          details: {
            yesterday: salesDrop.details.yesterday,
            baselineDates: salesDrop.details.baselineDates,
            triggered: salesDrop.triggered,
            deduped: salesDropDeduped,
            ...(salesDrop.triggered
              ? {
                  yesterdayRevenue: salesDrop.details.yesterdayRevenue,
                  baselineAvg: salesDrop.details.baselineAvg,
                  ratio: salesDrop.details.ratio,
                }
              : { hasAllBaseline: salesDrop.details.hasAllBaseline }),
          },
        },
        true
      )
      .catch(() => undefined);
    if (salesDrop.triggered && !salesDropDeduped) {
      triggered.push({ ruleName: "sales_drop", severity: "warning", message: salesDrop.message, deduped: false });
      lastAlertAt.sales_drop = now.toISOString();
    }

    if (triggered.length > 0) {
      const next: AlertState = { lastAlertAt };
      await writeJsonFile(statePath, next);
    }
  }).catch(async (err) => {
    await audit
      .logAlert(
        { rule: "evaluateAlerts", severity: "error", details: { error: sanitizeError(err) ?? "UNKNOWN" } },
        false
      )
      .catch(() => undefined);
    throw err;
  });

  const localTime = currentLocalTimeHHMM(now, quietArgs.timezone);
  const inQuietHours =
    quietArgs.quietMode !== "ignore" && quietArgs.quietHours
      ? isLocalTimeInQuietWindow({
          localTime,
          startLocalTime: quietArgs.quietHours.startLocalTime,
          endLocalTime: quietArgs.quietHours.endLocalTime,
        })
      : false;

  let quietAction: QuietPolicyAction = "none";
  let queueSuppressedCount: number | undefined;
  let queueFlushedCount: number | undefined;
  let flushSummaryLine: string | undefined;

  if (quietArgs.quietMode === "defer_flush" && quietArgs.profileId && inQuietHours && triggered.length > 0) {
    const queuedCount = await withLock(quietQueuePath, async () => {
      const readQueue = await readJsonFile<unknown>(quietQueuePath, { version: 1, profiles: {} }).catch(() => ({
        value: { version: 1, profiles: {} },
        exists: false,
      }));
      const queueBase = pruneQuietQueue(normalizeQuietQueue(readQueue.value), nowMs);
      const existing = queueBase.profiles[quietArgs.profileId];
      const next: QuietQueueProfileRecord = existing
        ? {
            firstQueuedAt: existing.firstQueuedAt,
            lastQueuedAt: now.toISOString(),
            suppressedCount: existing.suppressedCount + triggered.length,
            rules: Array.from(
              new Set([...existing.rules, ...triggered.map((entry) => entry.ruleName)]),
            ).sort(),
            sampleMessages: Array.from(
              new Set([
                ...existing.sampleMessages,
                ...triggered.map((entry) => summarizeForQueue(entry.message)),
              ]),
            ).slice(0, QUIET_QUEUE_MAX_SAMPLES),
          }
        : {
            firstQueuedAt: now.toISOString(),
            lastQueuedAt: now.toISOString(),
            suppressedCount: triggered.length,
            rules: Array.from(new Set(triggered.map((entry) => entry.ruleName))).sort(),
            sampleMessages: Array.from(
              new Set(triggered.map((entry) => summarizeForQueue(entry.message))),
            ).slice(0, QUIET_QUEUE_MAX_SAMPLES),
          };
      const updated = pruneQuietQueue(
        {
          version: 1,
          updatedAt: now.toISOString(),
          profiles: {
            ...queueBase.profiles,
            [quietArgs.profileId]: next,
          },
        },
        nowMs,
      );
      await writeJsonFile(quietQueuePath, updated);
      return triggered.length;
    });
    queueSuppressedCount = queuedCount;
    quietAction = "queued";
  } else if (quietArgs.quietMode === "suppress" && inQuietHours && triggered.length > 0) {
    queueSuppressedCount = triggered.length;
    quietAction = "suppressed";
  } else if (quietArgs.quietMode === "defer_flush" && quietArgs.profileId && !inQuietHours) {
    const flushed = await withLock(quietQueuePath, async () => {
      const readQueue = await readJsonFile<unknown>(quietQueuePath, { version: 1, profiles: {} }).catch(() => ({
        value: { version: 1, profiles: {} },
        exists: false,
      }));
      const queueBase = pruneQuietQueue(normalizeQuietQueue(readQueue.value), nowMs);
      const queuedEntry = queueBase.profiles[quietArgs.profileId];
      if (!queuedEntry) {
        if (readQueue.exists) {
          await writeJsonFile(quietQueuePath, {
            version: 1,
            updatedAt: now.toISOString(),
            profiles: queueBase.profiles,
          });
        }
        return null as QuietQueueProfileRecord | null;
      }
      const remainingProfiles = { ...queueBase.profiles };
      delete remainingProfiles[quietArgs.profileId];
      await writeJsonFile(quietQueuePath, {
        version: 1,
        updatedAt: now.toISOString(),
        profiles: remainingProfiles,
      });
      return queuedEntry;
    });
    if (flushed) {
      flushSummaryLine = buildFlushSummaryLine(quietArgs.profileId, flushed);
      queueFlushedCount = flushed.suppressedCount;
      quietAction = "flushed";
    }
  }

  let text: string;
  if (inQuietHours && (quietArgs.quietMode === "suppress" || quietArgs.quietMode === "defer_flush")) {
    if (triggered.length === 0) {
      text = `Alerts — ${parsed.storeDomain}\n\nNo alerts triggered.`;
    } else if (quietArgs.quietMode === "defer_flush") {
      text = `Alerts — ${parsed.storeDomain}\n\nAlert announcements deferred for quiet hours (profile ${quietArgs.profileId}).`;
    } else {
      text = `Alerts — ${parsed.storeDomain}\n\nAlert announcements suppressed for quiet hours (profile ${quietArgs.profileId}).`;
    }
  } else {
    const lines = [`Alerts — ${parsed.storeDomain}`, ""];
    if (flushSummaryLine) {
      lines.push(flushSummaryLine, "");
    }
    if (triggered.length === 0) {
      lines.push("No alerts triggered.");
    } else {
      lines.push(...triggered.map((entry) => entry.message));
    }
    text = lines.join("\n");
  }

  const details: EvaluateAlertsDetails = {
    ok: true,
    storeDomain: parsed.storeDomain,
    timezone: quietArgs.timezone,
    profileId: quietArgs.profileId,
    snapshotAsOf: meta?.asOf,
    statePath,
    quietPolicy: {
      mode: quietArgs.quietMode,
      inQuietHours,
      action: quietAction,
    },
    quietQueue: {
      queued: quietAction === "queued",
      ...(queueSuppressedCount !== undefined ? { suppressedCount: queueSuppressedCount } : {}),
      ...(queueFlushedCount !== undefined ? { flushedCount: queueFlushedCount } : {}),
    },
    evaluatedRules,
    triggered,
  };

  return {
    content: [{ type: "text" as const, text }],
    details,
  };
}

export const evaluateAlertsTool = {
  name: "shopify.evaluateAlerts",
  label: "Evaluate Shopify Alerts",
  description:
    "Evaluate proactive alert rules from the latest snapshot (low stock, sales drop) and return any triggered alerts (deduped per rule for 12h).",
  parameters: {
    type: "object",
    properties: {
      stateDir: { type: "string" },
      profileId: { type: "string" },
      timezoneOverride: { type: "string" },
      quietMode: { type: "string", enum: ["ignore", "suppress", "defer_flush"] },
      quietHours: {
        type: "object",
        properties: {
          startLocalTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
          endLocalTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        },
        required: ["startLocalTime", "endLocalTime"],
        additionalProperties: false,
      },
    },
  },
  async execute(args: EvaluateAlertsArgs, context?: ToolContext) {
    return evaluateAlerts(args, context);
  },
};
