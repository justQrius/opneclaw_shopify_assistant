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
  formatDateInTimeZone,
  formatDelta,
  formatInt,
  formatMoney,
  formatVariantName,
  isMetaStale,
  normalizeStoreDomain,
  isValidTimezone,
  pickKpiForDate,
  safeArray,
} from "./utils.js";
import { formatWatchlistEntry, readWatchlist } from "./watchlist.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type QueryArgs = {
  question: string;
};

export type QueryIntent =
  | "compare_yesterday_vs_lastweek"
  | "yesterday_kpis"
  | "week_to_date_kpis"
  | "top_products_yesterday"
  | "top_products_7d"
  | "restock_suggestions"
  | "show_restock_watchlist"
  | "show_alerts"
  | "last_refresh_status"
  | "sync_now_instructions"
  | "help_supported_questions";

export type QueryOutput = {
  ok: boolean;
  intent: QueryIntent;
  answerText: string;
  asOf: string | null;
  warnings: string[];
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
  | { ok: true; storeDomain: string; timezone: string; refreshEveryHours: number; lowStockThreshold: number }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Config must be an object" };
  }

  const c = raw as Partial<ShopifyAssistantConfig>;
  if (typeof c.storeDomain !== "string" || c.storeDomain.trim() === "") {
    return { ok: false, error: "storeDomain is required" };
  }
  const normalizedStoreDomain = normalizeStoreDomain(c.storeDomain);
  if (!normalizedStoreDomain) {
    return {
      ok: false,
      error: "storeDomain must be a valid Shopify hostname (for example, your-store.myshopify.com)",
    };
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
    storeDomain: normalizedStoreDomain,
    timezone: c.timezone,
    refreshEveryHours,
    lowStockThreshold,
  };
}

function weekdayIndexInTimeZone(now: Date, timezone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: timezone, weekday: "short" }).format(now);
  const map: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  return map[weekday] ?? 0;
}

function normalizeQuestion(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function matchesAny(q: string, needles: Array<string | RegExp>): boolean {
  for (const n of needles) {
    if (typeof n === "string") {
      if (q.includes(n)) return true;
    } else {
      if (n.test(q)) return true;
    }
  }
  return false;
}

function routeIntent(rawQuestion: unknown): { intent: QueryIntent; normalized: string } {
  const question = typeof rawQuestion === "string" ? rawQuestion : "";
  const q = normalizeQuestion(question);

  const isHelp = matchesAny(q, ["help", "supported", "what can you", "what can i ask", "examples", "commands"]);
  if (isHelp) return { intent: "help_supported_questions", normalized: q };

  const isSyncHowTo = matchesAny(q, ["how to sync", "run sync", "sync now", "refresh now", "update data"]);
  if (isSyncHowTo) return { intent: "sync_now_instructions", normalized: q };

  const isRefreshStatus = matchesAny(q, ["last refresh", "last sync", "last synced", "refresh status", "data as of", "freshness", "stale"]);
  if (isRefreshStatus) return { intent: "last_refresh_status", normalized: q };

  const isAlerts = matchesAny(q, ["alerts", "alert", "warnings", "issues", "problems"]);
  if (isAlerts) return { intent: "show_alerts", normalized: q };

  const isWatchlist = matchesAny(q, ["watchlist", "restock watchlist", "my watchlist"]);
  if (isWatchlist) return { intent: "show_restock_watchlist", normalized: q };

  const isRestock = matchesAny(q, ["restock", "low stock", "running low", "out of stock", "inventory low", "low on inventory", "low inventory", "need to reorder"]);
  if (isRestock) return { intent: "restock_suggestions", normalized: q };

  const isTopKeyword = matchesAny(q, [
    "top products", "top product", "best sellers", "bestsellers", "best selling", "top selling", "top performers",
    "top sellers", "top seller", "sold best", "what sold",
  ]);

  // Check top-products-yesterday before the generic yesterday catch-all below
  if (isTopKeyword && matchesAny(q, ["yesterday"])) {
    return { intent: "top_products_yesterday", normalized: q };
  }

  // "this week" counts as a 7-day window for top products
  if (isTopKeyword && matchesAny(q, [/\b7\b/, "7d", "last 7", "seven", "past week", "last week", "this week", "week"])) {
    return { intent: "top_products_7d", normalized: q };
  }

  // Top products with no time qualifier → default to 7-day view
  if (isTopKeyword) return { intent: "top_products_7d", normalized: q };

  // Compare: needs an explicit comparison word AND "yesterday"
  const isCompare =
    matchesAny(q, ["compare", "vs", "versus", "same day last week"]) && matchesAny(q, ["yesterday"]);
  if (isCompare) return { intent: "compare_yesterday_vs_lastweek", normalized: q };

  // "yesterday" alone is enough — no need to also say "revenue" / "kpi"
  if (matchesAny(q, ["yesterday"])) return { intent: "yesterday_kpis", normalized: q };

  // "this week" / "week to date" alone is enough
  if (matchesAny(q, ["week to date", "wtd", "this week", "week so far"])) {
    return { intent: "week_to_date_kpis", normalized: q };
  }

  return { intent: "help_supported_questions", normalized: q };
}

async function loadLatestSnapshots(storeDomain: string): Promise<{ container: SnapshotsContainer | null; exists: boolean }> {
  const storeKey = storeDomain.toLowerCase();
  const layout = await ensureStorageLayout(storeKey);
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);
  const read = await readJsonFile<SnapshotsContainer | null>(snapshotLatestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  return { container: read.value, exists: read.exists };
}

function buildStalenessWarnings(meta: SnapshotMeta | null, refreshEveryHours: number, nowMs: number): string[] {
  const warnings: string[] = [];
  const stale = isMetaStale(meta, refreshEveryHours, nowMs);
  if (stale) warnings.push(`Snapshots look stale (expected refresh every ~${refreshEveryHours}h)`);
  if (meta && meta.lastRefreshOk === false) warnings.push(`Last refresh failed: ${meta.lastError ?? "Unknown error"}`);
  if (meta && meta.lastRefreshOk === true && typeof meta.lastError === "string" && meta.lastError.trim() !== "") {
    warnings.push(`Note: ${meta.lastError}`);
  }
  return warnings;
}

function supportedQuestionsText(): string {
  return [
    "Supported questions:",
    "- Compare yesterday vs last week (same weekday)",
    "- Yesterday KPIs (revenue, orders, AOV)",
    "- Week-to-date KPIs",
    "- Top products yesterday (top 3)",
    "- Top products last 7 days (top 5)",
    "- Restock suggestions (low stock)",
    "- Show my restock watchlist",
    "- Show alerts",
    "- Last refresh status",
    "- How to sync now",
  ].join("\n");
}

function formatTopProducts(products: TopProductSnapshot[], limit: number): string[] {
  const top = [...products]
    .filter((p) => p && typeof p.title === "string")
    .sort((a, b) => {
      const byUnits = (b.unitsSold ?? 0) - (a.unitsSold ?? 0);
      if (byUnits !== 0) return byUnits;
      return (b.revenueAmount ?? 0) - (a.revenueAmount ?? 0);
    })
    .slice(0, limit);

  if (top.length === 0) return ["(none)"];
  return top.map((p, i) => `${i + 1}. ${p.title} — ${formatInt(p.unitsSold ?? 0)} units`);
}

function buildLowStockLines(
  inventoryWatch: InventoryWatchSnapshot[],
  lowStockThreshold: number,
  limit: number
): string[] {
  const lowStock = inventoryWatch
    .filter((v) => typeof v?.onHand === "number" && Number.isFinite(v.onHand) && v.onHand <= lowStockThreshold)
    .sort((a, b) => {
      const byQty = (a.onHand ?? 0) - (b.onHand ?? 0);
      if (byQty !== 0) return byQty;
      return `${a.productTitle ?? ""} / ${a.variantTitle ?? ""}`.localeCompare(`${b.productTitle ?? ""} / ${b.variantTitle ?? ""}`);
    })
    .slice(0, limit);
  if (lowStock.length === 0) return ["(none)"];
  return lowStock.map((v) => `- ${formatVariantName(v)}: ${formatInt(v.onHand ?? 0)}`);
}

function buildSalesDropAlertText(params: { dailyKpis: DailyKpiSnapshot[]; timezone: string; now: Date }): string | null {
  const todayKey = formatDateInTimeZone(params.now, params.timezone);
  const yesterdayKey = addDaysIsoDate(todayKey, -1);
  const baselineDates = [1, 2, 3, 4].map((w) => addDaysIsoDate(yesterdayKey, -7 * w));

  const y = pickKpiForDate(params.dailyKpis, yesterdayKey);
  const baseline = baselineDates.map((d) => pickKpiForDate(params.dailyKpis, d));
  if (!y || !baseline.every((k) => !!k)) return null;

  const baselineAvg = baseline.map((k) => (k ? k.revenueAmount : 0)).reduce((sum, v) => sum + v, 0) / baseline.length;
  if (!Number.isFinite(baselineAvg) || baselineAvg <= 0) return null;

  const triggered = y.revenueAmount < baselineAvg * 0.7;
  if (!triggered) return null;

  const currency = y.currencyCode || baseline[0]?.currencyCode || "";
  const ratio = y.revenueAmount / baselineAvg;
  const dropPct = (1 - ratio) * 100;
  return [
    `Sales drop: ${yesterdayKey} revenue ${formatMoney(y.revenueAmount, currency)} is ${dropPct.toFixed(1)}% below baseline`,
    `Baseline (avg of prior 4 same weekdays): ${formatMoney(baselineAvg, currency)}`,
  ].join("\n");
}

async function answerForIntent(params: {
  intent: QueryIntent;
  storeDomain: string;
  timezone: string;
  refreshEveryHours: number;
  lowStockThreshold: number;
  container: SnapshotsContainer | null;
  snapshotsExist: boolean;
}): QueryOutput {
  const now = new Date();
  const nowMs = now.getTime();
  const meta = (params.container?.meta ?? null) as SnapshotMeta | null;
  const warnings = buildStalenessWarnings(meta, params.refreshEveryHours, nowMs);
  const asOf = typeof meta?.asOf === "string" && meta.asOf.trim() ? meta.asOf : null;
  const asOfText = formatAsOf(meta, params.timezone);

  const missingSnapshotsText = [
    `Shopify Query — ${params.storeDomain}`,
    "",
    "No snapshots found.",
    "Run shopify.syncNow to generate snapshots, then try again.",
  ].join("\n");

  const container = params.container;
  const dailyKpis = safeArray<DailyKpiSnapshot>(container?.dailyKpis);
  const topProducts = safeArray<TopProductSnapshot>(container?.topProducts);
  const inventoryWatch = safeArray<InventoryWatchSnapshot>(container?.inventoryWatch);

  const requireSnapshots = (intent: QueryIntent): boolean =>
    intent !== "sync_now_instructions" && intent !== "help_supported_questions";

  if (requireSnapshots(params.intent) && (!params.snapshotsExist || !container)) {
    return { ok: false, intent: params.intent, answerText: missingSnapshotsText, asOf: null, warnings: [] };
  }

  if (params.intent === "help_supported_questions") {
    const text = [`Shopify Query — ${params.storeDomain}`, "", supportedQuestionsText()].join("\n");
    return { ok: true, intent: params.intent, answerText: text, asOf, warnings: [] };
  }

  if (params.intent === "sync_now_instructions") {
    const lines = [
      `Shopify Sync — ${params.storeDomain}`,
      "",
      "To refresh snapshots:",
      "- Run: shopify.syncNow",
      "- Or from cron: shopify.installCron (then wait for the schedule)",
      "",
      "After sync completes, ask for KPIs/top products/alerts again.",
    ];
    if (asOfText !== "n/a") {
      lines.push("", `Data as of: ${asOfText}`);
    }
    return { ok: true, intent: params.intent, answerText: lines.join("\n"), asOf, warnings: [] };
  }

  const header = `Shopify Query — ${params.storeDomain}`;

  if (params.intent === "last_refresh_status") {
    const status = meta ? (meta.lastRefreshOk ? "OK" : "FAILED") : "UNKNOWN";
    const lastRefreshAt = meta?.lastRefreshAt ?? "n/a";
    const lastError = meta?.lastError ?? "";
    const warningBlock = warnings.length > 0 ? `\nWarnings: ${warnings.join("; ")}` : "";
    const text = [
      header,
      "",
      `Last refresh status: ${status}`,
      `Last refresh at: ${lastRefreshAt}`,
      ...(lastError ? [`Last error: ${lastError}`] : []),
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  const todayKey = formatDateInTimeZone(now, params.timezone);
  const yesterdayKey = addDaysIsoDate(todayKey, -1);
  const lastWeekKey = addDaysIsoDate(yesterdayKey, -7);

  if (params.intent === "compare_yesterday_vs_lastweek") {
    const y = pickKpiForDate(dailyKpis, yesterdayKey);
    const w = pickKpiForDate(dailyKpis, lastWeekKey);
    const currency = y?.currencyCode || w?.currencyCode || "";

    const revenueLine = formatDelta(y ? y.revenueAmount : null, w ? w.revenueAmount : null, (n) => formatMoney(n, currency));
    const ordersLine = formatDelta(y ? y.orders : null, w ? w.orders : null, (n) => formatInt(n));
    const aovAmount = (() => {
      if (!y) return null;
      if (typeof y.aovAmount === "number" && Number.isFinite(y.aovAmount)) return y.aovAmount;
      if (typeof y.orders === "number" && Number.isFinite(y.orders) && y.orders > 0) return y.revenueAmount / y.orders;
      return null;
    })();
    const aovLine = aovAmount === null ? "n/a" : formatMoney(aovAmount, currency);

    const warningBlock = warnings.length > 0 ? `\nWARNING: ${warnings.join("; ")}` : "";
    const text = [
      header,
      `Period: ${yesterdayKey} (vs ${lastWeekKey})`,
      "",
      `Revenue: ${revenueLine}`,
      `Orders: ${ordersLine}`,
      `AOV: ${aovLine}`,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  if (params.intent === "yesterday_kpis") {
    const y = pickKpiForDate(dailyKpis, yesterdayKey);
    const currency = y?.currencyCode || "";
    const aovAmount = (() => {
      if (!y) return null;
      if (typeof y.aovAmount === "number" && Number.isFinite(y.aovAmount)) return y.aovAmount;
      if (typeof y.orders === "number" && Number.isFinite(y.orders) && y.orders > 0) return y.revenueAmount / y.orders;
      return null;
    })();
    const warningBlock = warnings.length > 0 ? `\nWARNING: ${warnings.join("; ")}` : "";
    const text = [
      header,
      `Date: ${yesterdayKey}`,
      "",
      `Revenue: ${y ? formatMoney(y.revenueAmount, currency) : "n/a"}`,
      `Orders: ${y ? formatInt(y.orders) : "n/a"}`,
      `AOV: ${aovAmount === null ? "n/a" : formatMoney(aovAmount, currency)}`,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  if (params.intent === "week_to_date_kpis") {
    const weekdayIdx = weekdayIndexInTimeZone(now, params.timezone);
    const weekStartKey = addDaysIsoDate(todayKey, -weekdayIdx);
    const endKey = yesterdayKey;

    const days: string[] = [];
    for (let i = 0; i < 8; i++) {
      const d = addDaysIsoDate(weekStartKey, i);
      if (d.localeCompare(endKey) > 0) break;
      days.push(d);
    }

    let revenue = 0;
    let orders = 0;
    let currency = "";
    let haveAny = false;
    for (const d of days) {
      const k = pickKpiForDate(dailyKpis, d);
      if (!k) continue;
      haveAny = true;
      revenue += typeof k.revenueAmount === "number" && Number.isFinite(k.revenueAmount) ? k.revenueAmount : 0;
      orders += typeof k.orders === "number" && Number.isFinite(k.orders) ? k.orders : 0;
      if (!currency && typeof k.currencyCode === "string") currency = k.currencyCode;
    }

    const aov = orders > 0 ? revenue / orders : 0;
    const warningBlock = warnings.length > 0 ? `\nWARNING: ${warnings.join("; ")}` : "";
    const text = [
      header,
      `Week-to-date: ${weekStartKey} to ${endKey}`,
      "",
      `Revenue: ${haveAny ? formatMoney(Number(revenue.toFixed(2)), currency) : "n/a"}`,
      `Orders: ${haveAny ? formatInt(orders) : "n/a"}`,
      `AOV: ${haveAny ? formatMoney(Number(aov.toFixed(2)), currency) : "n/a"}`,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  if (params.intent === "top_products_yesterday") {
    const lines = formatTopProducts(topProducts, 3);
    const mergedWarnings = [
      ...warnings,
      "Top products are aggregated from the latest snapshot window; per-day breakdown may not be available.",
    ];
    const warningBlock = mergedWarnings.length > 0 ? `\nWARNING: ${mergedWarnings.join("; ")}` : "";
    const text = [
      header,
      `Top products: ${yesterdayKey}`,
      "",
      ...lines,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings: mergedWarnings };
  }

  if (params.intent === "top_products_7d") {
    const lines = formatTopProducts(topProducts, 5);
    const mergedWarnings = [
      ...warnings,
      "Top products are aggregated from the latest snapshot window; a strict last-7-days cut may not be available.",
    ];
    const warningBlock = mergedWarnings.length > 0 ? `\nWARNING: ${mergedWarnings.join("; ")}` : "";
    const text = [
      header,
      "Top products: last 7 days",
      "",
      ...lines,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings: mergedWarnings };
  }

  if (params.intent === "restock_suggestions") {
    const lines = buildLowStockLines(inventoryWatch, params.lowStockThreshold, 10);
    const warningBlock = warnings.length > 0 ? `\nWARNING: ${warnings.join("; ")}` : "";
    const text = [
      header,
      `Restock suggestions (<= ${formatInt(params.lowStockThreshold)} on hand):`,
      "",
      ...lines,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  if (params.intent === "show_alerts") {
    const alerts: string[] = [];
    const lowStockCount = inventoryWatch.filter(
      (v) => typeof v?.onHand === "number" && Number.isFinite(v.onHand) && v.onHand <= params.lowStockThreshold
    ).length;
    if (lowStockCount > 0) {
      const topLines = buildLowStockLines(inventoryWatch, params.lowStockThreshold, 5);
      alerts.push([`Low stock (<= ${formatInt(params.lowStockThreshold)}): ${formatInt(lowStockCount)} variant(s)`, ...topLines].join("\n"));
    }
    const salesDrop = buildSalesDropAlertText({ dailyKpis, timezone: params.timezone, now });
    if (salesDrop) alerts.push(salesDrop);

    const warningBlock = warnings.length > 0 ? `\nWARNING: ${warnings.join("; ")}` : "";
    const text =
      alerts.length === 0
        ? [header, "", "No active alerts.", "", `Data as of: ${asOfText}`].join("\n")
        : `${[header, "", ...alerts.map((a) => a.trim())].join("\n\n")}\n\nData as of: ${asOfText}`;
    return { ok: true, intent: params.intent, answerText: `${text}${warningBlock}`.trim(), asOf, warnings };
  }

  if (params.intent === "show_restock_watchlist") {
    const watchlist = await readWatchlist(params.storeDomain);
    const lines =
      watchlist.items.length === 0
        ? ["(empty)"]
        : watchlist.items.map((entry, index) => `${index + 1}. ${formatWatchlistEntry(entry)}`);
    const text = [
      header,
      "Restock watchlist:",
      "",
      ...lines,
      "",
      `Data as of: ${asOfText}`,
    ].join("\n");
    return { ok: true, intent: params.intent, answerText: text, asOf, warnings };
  }

  return { ok: true, intent: "help_supported_questions", answerText: supportedQuestionsText(), asOf, warnings: [] };
}

export async function query(args: QueryArgs, context?: ToolContext) {
  const routed = routeIntent(args?.question);
  const parsed = parseConfig(context?.pluginConfig);

  if (!parsed.ok) {
    const details: QueryOutput = {
      ok: false,
      intent: routed.intent,
      answerText: `Config error: ${parsed.error}`,
      asOf: null,
      warnings: [],
    };
    return { content: [{ type: "text" as const, text: details.answerText }], details };
  }

  const { container, exists } = await loadLatestSnapshots(parsed.storeDomain);
  const details = await answerForIntent({
    intent: routed.intent,
    storeDomain: parsed.storeDomain,
    timezone: parsed.timezone,
    refreshEveryHours: parsed.refreshEveryHours,
    lowStockThreshold: parsed.lowStockThreshold,
    container,
    snapshotsExist: exists,
  });
  return { content: [{ type: "text" as const, text: details.answerText }], details };
}

export const queryTool = {
  name: "shopify.query",
  label: "Shopify Query",
  description: "Deterministic natural-language query router over local Shopify snapshot files.",
  parameters: {
    type: "object",
    properties: {
      question: { type: "string" },
    },
    required: ["question"],
  },
  async execute(args: QueryArgs, context?: ToolContext) {
    return query(args, context);
  },
};
