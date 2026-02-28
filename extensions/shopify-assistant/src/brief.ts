import * as path from "node:path";
import type {
  DailyKpiSnapshot,
  InventoryWatchSnapshot,
  SnapshotMeta,
  SnapshotsContainer,
  TopProductSnapshot,
} from "./snapshots.js";
import { ensureStorageLayout, readJsonFile } from "./storage.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type DailyBriefArgs = Record<string, never>;

type DailyBriefDetails = {
  ok: boolean;
  storeDomain?: string;
  timezone?: string;
  yesterday?: string;
  lastWeek?: string;
  asOf?: string;
  stale?: boolean;
  warnings?: string[];
  error?: string;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
  timezone: string;
  refresh?: { everyHours?: number };
  alerts?: { lowStockThreshold?: number };
};

const DEFAULT_REFRESH_EVERY_HOURS = 6;
const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const SNAPSHOT_LATEST_FILENAME = "latest.json";

function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function parseConfig(raw: unknown):
  | {
      ok: true;
      storeDomain: string;
      timezone: string;
      refreshEveryHours: number;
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

  const refreshEveryHours = (() => {
    const v = c.refresh?.everyHours;
    if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_REFRESH_EVERY_HOURS;
    if (v < 1 || v > 24) return DEFAULT_REFRESH_EVERY_HOURS;
    return Math.floor(v);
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
    refreshEveryHours,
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

function isMetaStale(meta: SnapshotMeta | null, refreshEveryHours: number, nowMs: number): boolean {
  if (!meta?.asOf) return true;
  const asOfMs = Date.parse(meta.asOf);
  if (!Number.isFinite(asOfMs)) return true;
  return nowMs - asOfMs > refreshEveryHours * 2 * 60 * 60 * 1000;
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

function formatDelta(current: number | null, prior: number | null, formatValue: (n: number) => string): string {
  if (current === null) return "n/a";
  const currentText = formatValue(current);
  if (prior === null) return `${currentText} (vs last week: n/a)`;

  const diff = current - prior;
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  const absDiff = Math.abs(diff);
  const pct = prior === 0 ? null : (diff / prior) * 100;
  const pctText = pct === null ? "n/a" : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;

  return `${currentText} (${sign}${formatValue(absDiff)}, ${pctText} vs ${formatValue(prior)})`;
}

function formatAsOf(meta: SnapshotMeta | null, timezone: string): string {
  const asOfIso = meta?.asOf;
  if (typeof asOfIso !== "string" || !asOfIso.trim()) return "n/a";
  const asOfMs = Date.parse(asOfIso);
  if (!Number.isFinite(asOfMs)) return asOfIso;

  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${dtf.format(new Date(asOfMs))} (${timezone})`;
}

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export async function dailyBrief(_args: DailyBriefArgs = {}, context?: ToolContext) {
  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    const details: DailyBriefDetails = { ok: false, error: parsed.error };
    return {
      content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }],
      details,
    };
  }

  const now = new Date();
  const nowMs = now.getTime();
  const storeKey = parsed.storeDomain.toLowerCase();

  const layout = await ensureStorageLayout(storeKey);
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);

  const read = await readJsonFile<SnapshotsContainer | null>(snapshotLatestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));

  const container = read.value;
  if (!read.exists || !container) {
    const text = [
      `Daily Brief — ${parsed.storeDomain}`,
      "",
      "No snapshots found.",
      "Run shopify.syncNow to generate snapshots, then try again.",
    ].join("\n");

    const details: DailyBriefDetails = {
      ok: false,
      storeDomain: parsed.storeDomain,
      timezone: parsed.timezone,
      error: "SNAPSHOTS_MISSING",
    };

    return {
      content: [{ type: "text" as const, text }],
      details,
    };
  }

  const dailyKpis = safeArray<DailyKpiSnapshot>(container.dailyKpis);
  const topProducts = safeArray<TopProductSnapshot>(container.topProducts);
  const inventoryWatch = safeArray<InventoryWatchSnapshot>(container.inventoryWatch);
  const meta = (container.meta ?? null) as SnapshotMeta | null;

  const todayKey = formatDateInTimeZone(now, parsed.timezone);
  const yesterdayKey = addDaysIsoDate(todayKey, -1);
  const lastWeekKey = addDaysIsoDate(yesterdayKey, -7);

  const y = pickKpiForDate(dailyKpis, yesterdayKey);
  const w = pickKpiForDate(dailyKpis, lastWeekKey);

  const currency = y?.currencyCode || w?.currencyCode || "";
  const revenueLine = formatDelta(
    y ? y.revenueAmount : null,
    w ? w.revenueAmount : null,
    (n) => formatMoney(n, currency)
  );
  const ordersLine = formatDelta(y ? y.orders : null, w ? w.orders : null, (n) => formatInt(n));
  const aovAmount = (() => {
    if (!y) return null;
    if (typeof y.aovAmount === "number" && Number.isFinite(y.aovAmount)) return y.aovAmount;
    if (typeof y.orders === "number" && Number.isFinite(y.orders) && y.orders > 0) {
      return y.revenueAmount / y.orders;
    }
    return null;
  })();
  const aovLine = aovAmount === null ? "n/a" : formatMoney(aovAmount, currency);

  const top3 = [...topProducts]
    .filter((p) => p && typeof p.title === "string")
    .sort((a, b) => {
      const byUnits = (b.unitsSold ?? 0) - (a.unitsSold ?? 0);
      if (byUnits !== 0) return byUnits;
      return (b.revenueAmount ?? 0) - (a.revenueAmount ?? 0);
    })
    .slice(0, 3);

  const topProductsLines =
    top3.length === 0
      ? ["(none)"]
      : top3.map((p, i) => `${i + 1}. ${p.title} — ${formatInt(p.unitsSold ?? 0)} units`);

  const lowStock = inventoryWatch
    .filter((v) => typeof v?.onHand === "number" && Number.isFinite(v.onHand) && v.onHand <= parsed.lowStockThreshold)
    .sort((a, b) => {
      const byQty = (a.onHand ?? 0) - (b.onHand ?? 0);
      if (byQty !== 0) return byQty;
      return `${a.productTitle ?? ""} / ${a.variantTitle ?? ""}`.localeCompare(
        `${b.productTitle ?? ""} / ${b.variantTitle ?? ""}`
      );
    })
    .slice(0, 5);

  const lowStockLines =
    lowStock.length === 0
      ? ["(none)"]
      : lowStock.map((v) => {
          const product = (v.productTitle || "(unknown)").trim();
          const variant = (v.variantTitle || "").trim();
          const name = variant && variant !== "Default Title" ? `${product} — ${variant}` : product;
          return `- ${name}: ${formatInt(v.onHand ?? 0)}`;
        });

  const stale = isMetaStale(meta, parsed.refreshEveryHours, nowMs);
  const warnings: string[] = [];
  if (stale) warnings.push(`Snapshots look stale (expected refresh every ~${parsed.refreshEveryHours}h)`);
  if (meta && meta.lastRefreshOk === false) warnings.push(`Last refresh failed: ${meta.lastError ?? "Unknown error"}`);
  if (meta && meta.lastRefreshOk === true && typeof meta.lastError === "string" && meta.lastError.trim() !== "") {
    warnings.push(`Note: ${meta.lastError}`);
  }

  const asOfText = formatAsOf(meta, parsed.timezone);
  const warningBlock = warnings.length > 0 ? ["", `WARNING: ${warnings.join("; ")}`].join("\n") : "";

  const text = [
    `Daily Brief — ${parsed.storeDomain}`,
    `Period: ${yesterdayKey} (vs ${lastWeekKey})`,
    "",
    `Revenue: ${revenueLine}`,
    `Orders: ${ordersLine}`,
    `AOV: ${aovLine}`,
    "",
    "Top products (units):",
    ...topProductsLines,
    "",
    `Low stock (<= ${formatInt(parsed.lowStockThreshold)}):`,
    ...lowStockLines,
    "",
    `Data as of: ${asOfText}`,
  ].join("\n");

  const details: DailyBriefDetails = {
    ok: true,
    storeDomain: parsed.storeDomain,
    timezone: parsed.timezone,
    yesterday: yesterdayKey,
    lastWeek: lastWeekKey,
    asOf: meta?.asOf,
    stale,
    warnings: warnings.length > 0 ? warnings : undefined,
  };

  return {
    content: [{ type: "text" as const, text: `${text}${warningBlock}`.trim() }],
    details,
  };
}

export const dailyBriefTool = {
  name: "shopify.dailyBrief",
  label: "Shopify Daily Brief",
  description:
    "Read the latest snapshot files from disk and generate a Telegram-friendly daily KPI brief (revenue/orders/AOV, top products, and low stock).",
  parameters: {
    type: "object",
    properties: {},
  },
  async execute(args: DailyBriefArgs, context?: ToolContext) {
    return dailyBrief(args, context);
  },
};
