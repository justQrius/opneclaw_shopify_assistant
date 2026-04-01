import { createShopifyClient, ShopifyClientError } from "./client.js";
import { resolveSecretRef } from "./secrets.js";
import type { DailyKpiSnapshot, InventoryWatchSnapshot, SnapshotMeta } from "./snapshots.js";
import {
  addDaysIsoDate,
  formatAsOf,
  formatDateInTimeZone,
  formatInt,
  formatMoney,
  formatVariantName,
  normalizeStoreDomain,
  pickKpiForDate,
  toSafeErrorMessage,
} from "./utils.js";

type ShopifyAssistantConfig = {
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: unknown;
  timezone: string;
};

type OpenOrderQueryResponse = {
  orders?: {
    nodes?: Array<{
      name?: string;
      createdAt?: string;
      displayFulfillmentStatus?: string;
      subtotalLineItemsQuantity?: number | null;
      currentTotalPriceSet?: {
        shopMoney?: { amount?: string; currencyCode?: string } | null;
      } | null;
      customer?: { firstName?: string | null } | null;
    }>;
  };
};

export type OperatorOpenOrder = {
  name: string;
  createdAt: string;
  totalPriceText: string;
  customerFirstName?: string;
  fulfillmentStatus: string;
  lineItemCount: number;
};

export type OperatorIssueSeverity = "critical" | "warning" | "info";
export type OperatorIssueKind =
  | "unfulfilled_order_aging"
  | "inventory_out_of_stock"
  | "inventory_low_stock"
  | "sales_change";

export type OperatorIssue = {
  kind: OperatorIssueKind;
  severity: OperatorIssueSeverity;
  title: string;
  evidence: string;
  recommendation: string;
};

export type OperatorAttentionReport = {
  openingLine: string;
  issues: OperatorIssue[];
  recommendedActions: string[];
  asOfText: string;
  warnings: string[];
};

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const DEFAULT_ORDER_AGE_HOURS = 48;
const MAX_RECOMMENDED_ACTIONS = 2;

const QUERY_OPEN_ORDERS = `
query ShopifyAssistant_OpenOrders($first: Int!, $query: String!) {
  orders(first: $first, query: $query, sortKey: CREATED_AT, reverse: false) {
    nodes {
      name
      createdAt
      displayFulfillmentStatus
      subtotalLineItemsQuantity
      currentTotalPriceSet {
        shopMoney { amount currencyCode }
      }
      customer {
        firstName
      }
    }
  }
}
`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseOperatorConfig(raw: unknown): ShopifyAssistantConfig {
  if (!isRecord(raw)) {
    throw new Error("Shopify operator config must be an object");
  }

  const storeDomain = normalizeStoreDomain(raw.storeDomain);
  if (!storeDomain) {
    throw new Error("storeDomain must be a valid Shopify hostname");
  }
  if (!raw.adminApiToken || typeof raw.adminApiToken !== "object") {
    throw new Error("adminApiToken is required");
  }
  if (typeof raw.timezone !== "string" || !raw.timezone.trim()) {
    throw new Error("timezone is required");
  }

  return {
    storeDomain,
    adminApiVersion:
      typeof raw.adminApiVersion === "string" && raw.adminApiVersion.trim()
        ? raw.adminApiVersion.trim()
        : DEFAULT_ADMIN_API_VERSION,
    adminApiToken: raw.adminApiToken,
    timezone: raw.timezone.trim(),
  };
}

function parseMoneyText(rawAmount: unknown, currencyCode: unknown): string {
  const amount = Number.parseFloat(typeof rawAmount === "string" ? rawAmount : "");
  return formatMoney(amount, typeof currencyCode === "string" ? currencyCode : "");
}

function parseOpenOrder(node: OpenOrderQueryResponse["orders"] extends { nodes?: infer T } ? T : never[number]): OperatorOpenOrder {
  return {
    name: typeof node?.name === "string" && node.name.trim() ? node.name.trim() : "(unnumbered order)",
    createdAt:
      typeof node?.createdAt === "string" && node.createdAt.trim() ? node.createdAt : new Date().toISOString(),
    totalPriceText: parseMoneyText(
      node?.currentTotalPriceSet?.shopMoney?.amount,
      node?.currentTotalPriceSet?.shopMoney?.currencyCode,
    ),
    ...(typeof node?.customer?.firstName === "string" && node.customer.firstName.trim()
      ? { customerFirstName: node.customer.firstName.trim() }
      : {}),
    fulfillmentStatus:
      typeof node?.displayFulfillmentStatus === "string" && node.displayFulfillmentStatus.trim()
        ? node.displayFulfillmentStatus.trim()
        : "UNFULFILLED",
    lineItemCount:
      typeof node?.subtotalLineItemsQuantity === "number" && Number.isFinite(node.subtotalLineItemsQuantity)
        ? Math.max(0, Math.floor(node.subtotalLineItemsQuantity))
        : 0,
  };
}

export async function fetchOpenOrdersForOperator(
  pluginConfig: unknown,
  options?: { first?: number },
): Promise<OperatorOpenOrder[]> {
  const config = parseOperatorConfig(pluginConfig);
  const { value: token } = await resolveSecretRef(config.adminApiToken as never);
  const client = createShopifyClient({
    storeDomain: config.storeDomain,
    adminApiVersion: config.adminApiVersion,
    token,
  });

  try {
    const response = await client.request<OpenOrderQueryResponse>(QUERY_OPEN_ORDERS, {
      first: options?.first ?? 25,
      query: "status:open",
    });

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(`GraphQL errors: ${response.errors.map((entry) => entry.message).join(", ")}`);
    }

    return (response.data?.orders?.nodes ?? []).map((node) => parseOpenOrder(node));
  } catch (error) {
    throw new Error(toSafeErrorMessage(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

function formatHoursOld(nowMs: number, createdAt: string): string {
  const createdAtMs = Date.parse(createdAt);
  if (!Number.isFinite(createdAtMs)) {
    return "age unavailable";
  }
  const hours = Math.max(0, Math.floor((nowMs - createdAtMs) / (60 * 60 * 1000)));
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remainder = hours % 24;
    return remainder > 0 ? `${days}d ${remainder}h old` : `${days}d old`;
  }
  return `${hours}h old`;
}

function buildAgingOrdersIssue(params: {
  openOrders: OperatorOpenOrder[];
  now: Date;
  orderAgeHours: number;
}): OperatorIssue | null {
  const nowMs = params.now.getTime();
  const aging = params.openOrders
    .filter((order) => {
      const createdAtMs = Date.parse(order.createdAt);
      if (!Number.isFinite(createdAtMs)) return false;
      return (nowMs - createdAtMs) / (60 * 60 * 1000) >= params.orderAgeHours;
    })
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  if (aging.length === 0) {
    return null;
  }

  const evidence = aging
    .slice(0, 3)
    .map((order) => `${order.name} (${formatHoursOld(nowMs, order.createdAt)})`)
    .join(", ");
  const oldestHours = Math.max(
    ...aging.map((order) => Math.floor((nowMs - Date.parse(order.createdAt)) / (60 * 60 * 1000))),
  );
  const severity: OperatorIssueSeverity = oldestHours >= 72 || aging.length >= 3 ? "critical" : "warning";

  return {
    kind: "unfulfilled_order_aging",
    severity,
    title: `${formatInt(aging.length)} open order${aging.length === 1 ? "" : "s"} ${aging.length === 1 ? "is" : "are"} aging past ${params.orderAgeHours}h.`,
    evidence: `Oldest open orders: ${evidence}.`,
    recommendation: `Review fulfillment on ${aging.slice(0, 2).map((order) => order.name).join(" and ")} first.`,
  };
}

function buildOutOfStockIssue(params: { inventoryWatch: InventoryWatchSnapshot[] }): OperatorIssue | null {
  const outOfStock = params.inventoryWatch
    .filter((variant) => typeof variant.onHand === "number" && Number.isFinite(variant.onHand) && variant.onHand <= 0)
    .sort((a, b) => formatVariantName(a).localeCompare(formatVariantName(b)));

  if (outOfStock.length === 0) {
    return null;
  }

  return {
    kind: "inventory_out_of_stock",
    severity: "critical",
    title: `${formatInt(outOfStock.length)} watched variant${outOfStock.length === 1 ? "" : "s"} ${outOfStock.length === 1 ? "is" : "are"} out of stock.`,
    evidence: `Out now: ${outOfStock.slice(0, 3).map((entry) => formatVariantName(entry)).join(", ")}.`,
    recommendation: `Restock ${formatVariantName(outOfStock[0]!)}, or pause promotion if supply is constrained.`,
  };
}

function buildLowStockIssue(params: {
  inventoryWatch: InventoryWatchSnapshot[];
  lowStockThreshold: number;
}): OperatorIssue | null {
  const lowStock = params.inventoryWatch
    .filter(
      (variant) =>
        typeof variant.onHand === "number" &&
        Number.isFinite(variant.onHand) &&
        variant.onHand > 0 &&
        variant.onHand <= params.lowStockThreshold,
    )
    .sort((a, b) => (a.onHand ?? 0) - (b.onHand ?? 0));

  if (lowStock.length === 0) {
    return null;
  }

  const lead = lowStock[0]!;
  return {
    kind: "inventory_low_stock",
    severity: "warning",
    title: `${formatInt(lowStock.length)} watched variant${lowStock.length === 1 ? "" : "s"} ${lowStock.length === 1 ? "is" : "are"} running low (<= ${formatInt(params.lowStockThreshold)}).`,
    evidence: `Lowest stock: ${formatVariantName(lead)} at ${formatInt(lead.onHand)} unit${lead.onHand === 1 ? "" : "s"}.`,
    recommendation: `Plan a restock for ${formatVariantName(lead)} before the next sales window.`,
  };
}

function buildSalesChangeIssue(params: {
  dailyKpis: DailyKpiSnapshot[];
  timezone: string;
  now: Date;
}): OperatorIssue | null {
  const todayKey = formatDateInTimeZone(params.now, params.timezone);
  const yesterdayKey = addDaysIsoDate(todayKey, -1);
  const lastWeekKey = addDaysIsoDate(yesterdayKey, -7);
  const priorDayKey = addDaysIsoDate(yesterdayKey, -1);

  const yesterday = pickKpiForDate(params.dailyKpis, yesterdayKey);
  const lastWeek = pickKpiForDate(params.dailyKpis, lastWeekKey);
  const priorDay = pickKpiForDate(params.dailyKpis, priorDayKey);
  if (!yesterday || !lastWeek || lastWeek.revenueAmount <= 0) {
    return null;
  }

  const revenueDropRatio = 1 - yesterday.revenueAmount / lastWeek.revenueAmount;
  const ordersDropRatio = lastWeek.orders > 0 ? 1 - yesterday.orders / lastWeek.orders : 0;
  const triggered = revenueDropRatio >= 0.2 || ordersDropRatio >= 0.2;
  if (!triggered) {
    return null;
  }

  const currency = yesterday.currencyCode || lastWeek.currencyCode || "";
  const severity: OperatorIssueSeverity = revenueDropRatio >= 0.4 || ordersDropRatio >= 0.4 ? "critical" : "warning";
  const priorDayText =
    priorDay && Number.isFinite(priorDay.revenueAmount)
      ? ` Prior day revenue was ${formatMoney(priorDay.revenueAmount, currency)}.`
      : "";

  return {
    kind: "sales_change",
    severity,
    title: "Sales are down versus the prior weekly baseline.",
    evidence: `Yesterday revenue was ${formatMoney(yesterday.revenueAmount, currency)} across ${formatInt(yesterday.orders)} order${yesterday.orders === 1 ? "" : "s"}, versus ${formatMoney(lastWeek.revenueAmount, currency)} and ${formatInt(lastWeek.orders)} order${lastWeek.orders === 1 ? "" : "s"} on ${lastWeek.date}.${priorDayText}`.trim(),
    recommendation: "Check whether low-stock items, merchandising changes, or fulfillment friction are suppressing demand today.",
  };
}

function severityRank(severity: OperatorIssueSeverity): number {
  switch (severity) {
    case "critical":
      return 0;
    case "warning":
      return 1;
    default:
      return 2;
  }
}

export function deriveOperatorIssues(params: {
  dailyKpis: DailyKpiSnapshot[];
  inventoryWatch: InventoryWatchSnapshot[];
  openOrders: OperatorOpenOrder[];
  lowStockThreshold: number;
  timezone: string;
  now?: Date;
  orderAgeHours?: number;
}): OperatorIssue[] {
  const now = params.now ?? new Date();
  const issues = [
    buildAgingOrdersIssue({
      openOrders: params.openOrders,
      now,
      orderAgeHours: params.orderAgeHours ?? DEFAULT_ORDER_AGE_HOURS,
    }),
    buildOutOfStockIssue({ inventoryWatch: params.inventoryWatch }),
    buildLowStockIssue({
      inventoryWatch: params.inventoryWatch,
      lowStockThreshold: params.lowStockThreshold,
    }),
    buildSalesChangeIssue({
      dailyKpis: params.dailyKpis,
      timezone: params.timezone,
      now,
    }),
  ].filter((issue): issue is OperatorIssue => Boolean(issue));

  return issues.sort((a, b) => {
    const bySeverity = severityRank(a.severity) - severityRank(b.severity);
    if (bySeverity !== 0) return bySeverity;
    return a.title.localeCompare(b.title);
  });
}

export function buildOperatorOpeningLine(issues: OperatorIssue[]): string {
  if (issues.some((issue) => issue.severity === "critical")) {
    return "Store needs attention today.";
  }
  if (issues.length > 0) {
    return "Store is generally healthy, but a few items need attention.";
  }
  return "Store looks stable right now.";
}

export function buildOperatorRecommendations(issues: OperatorIssue[]): string[] {
  const recommendations = Array.from(
    new Set(issues.map((issue) => issue.recommendation.trim()).filter((value) => value.length > 0)),
  ).slice(0, MAX_RECOMMENDED_ACTIONS);
  return recommendations.length > 0 ? recommendations : ["No urgent action needed right now. Keep monitoring the next sync."];
}

export function buildOperatorAttentionReport(params: {
  dailyKpis: DailyKpiSnapshot[];
  inventoryWatch: InventoryWatchSnapshot[];
  openOrders: OperatorOpenOrder[];
  lowStockThreshold: number;
  timezone: string;
  meta: SnapshotMeta | null;
  warnings?: string[];
  now?: Date;
  orderAgeHours?: number;
}): OperatorAttentionReport {
  const issues = deriveOperatorIssues({
    dailyKpis: params.dailyKpis,
    inventoryWatch: params.inventoryWatch,
    openOrders: params.openOrders,
    lowStockThreshold: params.lowStockThreshold,
    timezone: params.timezone,
    now: params.now,
    orderAgeHours: params.orderAgeHours,
  });

  return {
    openingLine: buildOperatorOpeningLine(issues),
    issues,
    recommendedActions: buildOperatorRecommendations(issues),
    asOfText: formatAsOf(params.meta, params.timezone),
    warnings: params.warnings ?? [],
  };
}

function formatSeverityLabel(severity: OperatorIssueSeverity): string {
  switch (severity) {
    case "critical":
      return "Critical";
    case "warning":
      return "Warning";
    default:
      return "Info";
  }
}

export function renderOperatorAttentionText(report: OperatorAttentionReport): string {
  const lines = [report.openingLine, "", "Attention Now:"];

  if (report.issues.length === 0) {
    lines.push("- No immediate issues detected from the current store data.");
  } else {
    for (const issue of report.issues.slice(0, 3)) {
      lines.push(`- [${formatSeverityLabel(issue.severity)}] ${issue.title}`);
      lines.push(`  Evidence: ${issue.evidence}`);
    }
  }

  lines.push("", "Recommended next actions:");
  for (const recommendation of report.recommendedActions) {
    lines.push(`- ${recommendation}`);
  }

  lines.push("", `Data as of: ${report.asOfText}`);
  if (report.warnings.length > 0) {
    lines.push(...report.warnings.map((warning) => `Warning: ${warning}`));
  }

  return lines.join("\n");
}
