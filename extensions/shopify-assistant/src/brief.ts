import * as path from "node:path";
import type {
  DailyKpiSnapshot,
  InventoryWatchSnapshot,
  SnapshotMeta,
  SnapshotsContainer,
  TopProductSnapshot,
} from "./snapshots.js";
import { ensureStorageLayout, readJsonFile } from "./storage.js";
import {
  addDaysIsoDate,
  formatAsOf,
  formatDelta,
  formatDateInTimeZone,
  formatInt,
  formatMoney,
  isMetaStale,
  isValidTimezone,
  pickKpiForDate,
  safeArray,
} from "./utils.js";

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
  const weekToDateRevenue = dailyKpis
    .filter((entry) => typeof entry?.date === "string" && entry.date >= addDaysIsoDate(yesterdayKey, -6) && entry.date <= yesterdayKey)
    .reduce((sum, entry) => sum + (Number.isFinite(entry.revenueAmount) ? entry.revenueAmount : 0), 0);

  const text = [
    "Good morning! ☀️",
    `Here's your overnight summary for ${parsed.storeDomain}.`,
    "",
    `Revenue: ${revenueLine}`,
    `Orders: ${ordersLine}`,
    `AOV: ${aovLine}`,
    `WTD revenue: ${formatMoney(weekToDateRevenue, currency)}`,
    "",
    "Top products moving units:",
    ...topProductsLines.map((line) => `- ${line.replace(/^\d+\.\s*/, "")}`),
    "",
    `Low stock to watch (<= ${formatInt(parsed.lowStockThreshold)}):`,
    ...lowStockLines,
    "",
    `Data as of: ${asOfText}`,
    "",
    "Anything you want to dig into?",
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
