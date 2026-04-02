import * as path from "node:path";
import type {
  DailyKpiSnapshot,
  InventoryWatchSnapshot,
  SnapshotMeta,
  SnapshotsContainer,
  TopProductSnapshot,
} from "./snapshots.js";
import type { ShopifyAttentionIssue } from "../../../shared/contracts/shopify-attention.js";
import {
  buildOperatorAttentionReport,
  fetchOpenOrdersForOperator,
  renderOperatorAttentionText,
} from "./operator.js";
import { ensureStorageLayout, readJsonFile, writeJsonFile } from "./storage.js";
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
  attentionIssueCount?: number;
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
const BRIEF_LATEST_FILENAME = "brief-latest.json";
const BRIEF_PREVIOUS_FILENAME = "brief-previous.json";

type StoredBriefSummary = {
  version: 1;
  generatedAt: string;
  openingLine: string;
  topIssueTitle?: string;
  issueTitles: string[];
  issues?: ShopifyAttentionIssue[];
};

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

export function buildDailyBriefText(params: {
  storeDomain: string;
  continuityLine?: string;
  revenueLine: string;
  ordersLine: string;
  aovLine: string;
  weekToDateRevenueText: string;
  topProductsLines: string[];
  attentionText: string;
  asOfText: string;
  warnings?: string[];
}): string {
  const warningBlock =
    params.warnings && params.warnings.length > 0 ? ["", ...params.warnings.map((warning) => `Warning: ${warning}`)] : [];

  return [
    `Morning. I checked the latest store snapshot, open orders, and watched inventory for ${params.storeDomain}.`,
    ...(typeof params.continuityLine === "string" && params.continuityLine.trim()
      ? ["", params.continuityLine.trim()]
      : []),
    "",
    params.attentionText,
    "",
    "Performance snapshot:",
    `- Revenue: ${params.revenueLine}`,
    `- Orders: ${params.ordersLine}`,
    `- AOV: ${params.aovLine}`,
    `- WTD revenue: ${params.weekToDateRevenueText}`,
    "",
    "Top products moving units:",
    ...(params.topProductsLines.length > 0 ? params.topProductsLines.map((line) => `- ${line}`) : ["- (none)"]),
    "",
    `Snapshot freshness: ${params.asOfText}`,
    ...warningBlock,
    "",
    "If you want me to drill in, reply with 'what needs attention?' or ask about the specific issue you want to inspect.",
  ].join("\n").trim();
}

export function buildBriefContinuityLine(params: {
  previous: StoredBriefSummary | null;
  currentOpeningLine: string;
  currentIssueTitles: string[];
}): string | null {
  const previous = params.previous;
  if (!previous || previous.version !== 1) {
    return null;
  }

  const priorTop = typeof previous.topIssueTitle === "string" ? previous.topIssueTitle.trim() : "";
  const currentTop = params.currentIssueTitles[0]?.trim() ?? "";

  if (!priorTop && !currentTop) {
    return null;
  }
  if (priorTop && currentTop && priorTop === currentTop) {
    return `Yesterday I flagged the same top issue: ${currentTop}`;
  }
  if (priorTop && !currentTop) {
    return `Yesterday the top issue was ${priorTop}. It is not showing up in the current store data.`;
  }
  if (!priorTop && currentTop) {
    return `Yesterday the store looked stable. Today the main issue is ${currentTop}`;
  }
  return `Yesterday the top issue was ${priorTop}. Today the main issue is ${currentTop}`;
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

  const stale = isMetaStale(meta, parsed.refreshEveryHours, nowMs);
  const warnings: string[] = [];
  if (stale) warnings.push(`Snapshots look stale (expected refresh every ~${parsed.refreshEveryHours}h)`);
  if (meta && meta.lastRefreshOk === false) warnings.push(`Last refresh failed: ${meta.lastError ?? "Unknown error"}`);
  if (meta && meta.lastRefreshOk === true && typeof meta.lastError === "string" && meta.lastError.trim() !== "") {
    warnings.push(`Note: ${meta.lastError}`);
  }

  const asOfText = formatAsOf(meta, parsed.timezone);
  const weekToDateRevenue = dailyKpis
    .filter((entry) => typeof entry?.date === "string" && entry.date >= addDaysIsoDate(yesterdayKey, -6) && entry.date <= yesterdayKey)
    .reduce((sum, entry) => sum + (Number.isFinite(entry.revenueAmount) ? entry.revenueAmount : 0), 0);
  const openOrders = await fetchOpenOrdersForOperator(context?.pluginConfig, { first: 25 }).catch((error) => {
    warnings.push(`Open-order attention was unavailable: ${error instanceof Error ? error.message : String(error)}`);
    return [];
  });

  const attentionReport = buildOperatorAttentionReport({
    dailyKpis,
    inventoryWatch,
    openOrders,
    lowStockThreshold: parsed.lowStockThreshold,
    timezone: parsed.timezone,
    meta,
    warnings,
    now,
  });

  const briefLatestPath = path.join(layout.baseDir, BRIEF_LATEST_FILENAME);
  const briefPreviousPath = path.join(layout.baseDir, BRIEF_PREVIOUS_FILENAME);
  const priorBriefRead = await readJsonFile<StoredBriefSummary | null>(briefLatestPath, null).catch(() => ({
    value: null as StoredBriefSummary | null,
    exists: false,
  }));
  const continuityLine = buildBriefContinuityLine({
    previous: priorBriefRead.value,
    currentOpeningLine: attentionReport.openingLine,
    currentIssueTitles: attentionReport.issues.map((issue) => issue.title),
  });

  const nextBriefSummary: StoredBriefSummary = {
    version: 1,
    generatedAt: new Date().toISOString(),
    openingLine: attentionReport.openingLine,
    ...(attentionReport.issues[0]?.title ? { topIssueTitle: attentionReport.issues[0].title } : {}),
    issueTitles: attentionReport.issues.map((issue) => issue.title),
    issues: attentionReport.issues.map((issue) => ({
      kind: issue.kind,
      severity: issue.severity,
      title: issue.title,
      evidence: issue.evidence,
      recommendation: issue.recommendation,
    })),
  };
  try {
    if (priorBriefRead.exists && priorBriefRead.value) {
      await writeJsonFile(briefPreviousPath, priorBriefRead.value);
    }
    await writeJsonFile(briefLatestPath, nextBriefSummary);
  } catch (error) {
    warnings.push(
      `Brief continuity summary could not be persisted: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const text = buildDailyBriefText({
    storeDomain: parsed.storeDomain,
    ...(continuityLine ? { continuityLine } : {}),
    revenueLine,
    ordersLine,
    aovLine,
    weekToDateRevenueText: formatMoney(weekToDateRevenue, currency),
    topProductsLines: topProductsLines.map((line) => line.replace(/^\d+\.\s*/, "")),
    attentionText: renderOperatorAttentionText(attentionReport),
    asOfText,
    warnings,
  });

  const details: DailyBriefDetails = {
    ok: true,
    storeDomain: parsed.storeDomain,
    timezone: parsed.timezone,
    yesterday: yesterdayKey,
    lastWeek: lastWeekKey,
    asOf: meta?.asOf,
    stale,
    warnings: warnings.length > 0 ? warnings : undefined,
    attentionIssueCount: attentionReport.issues.length,
  };

  return {
    content: [{ type: "text" as const, text }],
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
