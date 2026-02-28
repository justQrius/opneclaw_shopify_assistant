import * as path from "node:path";

import { createAuditLogger, sanitizeError } from "./audit.js";
import type {
  DailyKpiSnapshot,
  InventoryWatchSnapshot,
  SnapshotMeta,
  SnapshotsContainer,
} from "./snapshots.js";
import { ensureStorageLayout, readJsonFile, resolveStateDir, withLock, writeJsonFile } from "./storage.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type EvaluateAlertsArgs = {
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;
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

type EvaluateAlertsDetails = {
  ok: boolean;
  storeDomain?: string;
  timezone?: string;
  snapshotAsOf?: string;
  statePath?: string;
  evaluatedRules?: AlertRuleName[];
  triggered?: TriggeredAlert[];
  error?: string;
};

type AlertState = {
  lastAlertAt: Partial<Record<AlertRuleName, string>>;
};

const SNAPSHOT_LATEST_FILENAME = "latest.json";
const ALERT_STATE_FILENAME = "alert-state.json";

const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const DEDUPE_WINDOW_MS = 12 * 60 * 60 * 1000;

function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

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

function formatDateInTimeZone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  if (!y || !m || !d) return date.toISOString().slice(0, 10);
  return `${y}-${m}-${d}`;
}

function addDaysIsoDate(isoDate: string, deltaDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [yStr, moStr, dStr] = isoDate.split("-");
  const y = Number.parseInt(yStr, 10);
  const mo = Number.parseInt(moStr, 10);
  const d = Number.parseInt(dStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return isoDate;
  const baseMs = Date.UTC(y, mo - 1, d);
  const next = new Date(baseMs + deltaDays * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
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

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function pickKpiForDate(dailyKpis: DailyKpiSnapshot[], date: string): DailyKpiSnapshot | null {
  const matches = dailyKpis.filter((d) => d?.date === date);
  if (matches.length === 0) return null;
  matches.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  return matches[0] ?? null;
}

function formatInt(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatMoney(amount: number, currencyCode: string): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const cc = typeof currencyCode === "string" ? currencyCode.trim().toUpperCase() : "";
  if (/^[A-Z]{3}$/.test(cc)) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: cc,
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 2,
      }).format(safeAmount);
    } catch {
      // fall through
    }
  }
  const base = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    safeAmount
  );
  return cc ? `${base} ${cc}` : base;
}

function formatVariantName(v: Pick<InventoryWatchSnapshot, "productTitle" | "variantTitle">): string {
  const product = (v.productTitle || "(unknown)").trim();
  const variant = (v.variantTitle || "").trim();
  return variant && variant !== "Default Title" ? `${product} — ${variant}` : product;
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

  const header = `Low stock (<= ${formatInt(params.lowStockThreshold)}): ${formatInt(matches.length)} variant(s)`;
  const lines = top.map((v) => `- ${formatVariantName(v)}: ${formatInt(v.onHand ?? 0)}`);
  const more = matches.length > top.length ? `- (+${formatInt(matches.length - top.length)} more)` : "";
  const message = [header, ...lines, more].filter(Boolean).join("\n");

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
    `Sales drop: ${yesterdayKey} revenue ${formatMoney(y.revenueAmount, currency)} is ${dropPct.toFixed(1)}% below baseline`,
    `Baseline (avg of prior 4 same weekdays): ${formatMoney(baselineAvg, currency)}`,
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

export async function evaluateAlerts(args: EvaluateAlertsArgs = {}, context?: ToolContext) {
  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    const details: EvaluateAlertsDetails = { ok: false, error: parsed.error };
    return {
      content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }],
      details,
    };
  }

  if (!parsed.alertsEnabled) {
    const details: EvaluateAlertsDetails = {
      ok: true,
      storeDomain: parsed.storeDomain,
      timezone: parsed.timezone,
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
      timezone: parsed.timezone,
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
    if (lowStock.triggered) {
      if (!lowStockDeduped) {
        triggered.push({ ruleName: "low_stock", severity: "warning", message: lowStock.message, deduped: false });
        lastAlertAt.low_stock = now.toISOString();
      }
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
    if (salesDrop.triggered) {
      if (!salesDropDeduped) {
        triggered.push({ ruleName: "sales_drop", severity: "warning", message: salesDrop.message, deduped: false });
        lastAlertAt.sales_drop = now.toISOString();
      }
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

  const text =
    triggered.length === 0
      ? `Alerts — ${parsed.storeDomain}\n\nNo alerts triggered.`
      : [`Alerts — ${parsed.storeDomain}`, "", ...triggered.map((a) => a.message)].join("\n\n");

  const details: EvaluateAlertsDetails = {
    ok: true,
    storeDomain: parsed.storeDomain,
    timezone: parsed.timezone,
    snapshotAsOf: meta?.asOf,
    statePath,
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
    },
  },
  async execute(args: EvaluateAlertsArgs, context?: ToolContext) {
    return evaluateAlerts(args, context);
  },
};
