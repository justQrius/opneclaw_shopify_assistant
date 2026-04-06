import * as path from "node:path";

import { createShopifyClient, ShopifyClientError, type ShopifyClient } from "./client.js";
import { resolveSecretRef } from "./secrets.js";
import type { DailyKpiSnapshot, SnapshotMeta, SnapshotsContainer } from "./snapshots.js";
import { ensureStorageLayout, readJsonFile } from "./storage.js";
import {
  addDaysIsoDate,
  formatAsOf,
  formatDateInTimeZone,
  formatInt,
  formatMoney,
  normalizeStoreDomain,
  safeArray,
  toSafeErrorMessage,
} from "./utils.js";

type ToolContext = {
  pluginConfig?: unknown;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: unknown;
  timezone: string;
};

type RecentRefundNode = {
  createdAt?: string;
  totalRefundedSet?: {
    shopMoney?: { amount?: string; currencyCode?: string } | null;
  } | null;
};

type RecentFinanceOrderNode = {
  name?: string;
  createdAt?: string;
  displayFinancialStatus?: string;
  displayFulfillmentStatus?: string;
  currentTotalPriceSet?: {
    shopMoney?: { amount?: string; currencyCode?: string } | null;
  } | null;
  refunds?: RecentRefundNode[] | null;
};

type FinanceOrdersQueryResponse = {
  orders?: {
    nodes?: RecentFinanceOrderNode[];
  };
};

export type FinancePrepArgs = {
  days?: number;
  maxOrders?: number;
};

export type FinanceFollowupsArgs = {
  days?: number;
  maxItems?: number;
};

type FinanceRefundSummary = {
  count: number;
  totalAmount: number;
  totalAmountText: string;
  orders: string[];
};

type FinanceFollowupItem = {
  title: string;
  evidence: string;
  action: string;
};

export type FinancePrepReport = {
  openingLine: string;
  overviewLine: string;
  snapshotLine: string;
  refundLine: string;
  paymentFollowups: FinanceFollowupItem[];
  reviewPacket: string[];
  unknowns: string[];
  warnings: string[];
  asOfText: string;
};

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const SNAPSHOT_LATEST_FILENAME = "latest.json";
const DEFAULT_DAYS = 14;
const MAX_DAYS = 30;
const DEFAULT_MAX_ORDERS = 25;
const MAX_ORDERS = 50;
const DEFAULT_MAX_FOLLOWUPS = 5;
const MAX_FOLLOWUPS = 10;

const QUERY_FINANCE_ORDERS = `
query ShopifyAssistant_FinanceOrders($first: Int!) {
  orders(first: $first, sortKey: UPDATED_AT, reverse: true) {
    nodes {
      name
      createdAt
      displayFinancialStatus
      displayFulfillmentStatus
      currentTotalPriceSet {
        shopMoney { amount currencyCode }
      }
      refunds(first: 10) {
        createdAt
        totalRefundedSet {
          shopMoney { amount currencyCode }
        }
      }
    }
  }
}
`;

const PAYMENT_FOLLOWUP_STATUSES = new Set([
  "AUTHORIZED",
  "PENDING",
  "PARTIALLY_PAID",
  "VOIDED",
  "EXPIRED",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseConfig(raw: unknown): ShopifyAssistantConfig {
  if (!isRecord(raw)) {
    throw new Error("Shopify finance config must be an object");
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

function parseBoundedInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const normalized = Math.floor(value);
  if (normalized < min || normalized > max) return fallback;
  return normalized;
}

function formatMoneyText(amountRaw: unknown, currencyCodeRaw: unknown): string {
  const amount = Number.parseFloat(typeof amountRaw === "string" ? amountRaw : "");
  return formatMoney(amount, typeof currencyCodeRaw === "string" ? currencyCodeRaw : "");
}

type FinanceOrder = {
  name: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  totalAmount: number;
  currencyCode: string;
  totalPriceText: string;
  refunds: Array<{
    createdAt: string;
    amount: number;
    amountText: string;
  }>;
};

function parseFinanceOrder(node: RecentFinanceOrderNode): FinanceOrder {
  const amountRaw = node.currentTotalPriceSet?.shopMoney?.amount ?? "";
  const currencyCode = node.currentTotalPriceSet?.shopMoney?.currencyCode ?? "";
  return {
    name: typeof node.name === "string" && node.name.trim() ? node.name.trim() : "(unnumbered order)",
    createdAt:
      typeof node.createdAt === "string" && node.createdAt.trim() ? node.createdAt.trim() : new Date().toISOString(),
    financialStatus:
      typeof node.displayFinancialStatus === "string" && node.displayFinancialStatus.trim()
        ? node.displayFinancialStatus.trim()
        : "UNKNOWN",
    fulfillmentStatus:
      typeof node.displayFulfillmentStatus === "string" && node.displayFulfillmentStatus.trim()
        ? node.displayFulfillmentStatus.trim()
        : "UNKNOWN",
    totalAmount: Number.parseFloat(typeof amountRaw === "string" ? amountRaw : "") || 0,
    currencyCode: typeof currencyCode === "string" ? currencyCode : "",
    totalPriceText: formatMoneyText(amountRaw, currencyCode),
    refunds: safeArray<RecentRefundNode>(node.refunds)
      .map((refund) => {
        const refundAmountRaw = refund.totalRefundedSet?.shopMoney?.amount ?? "";
        const refundCurrency = refund.totalRefundedSet?.shopMoney?.currencyCode ?? currencyCode;
        return {
          createdAt:
            typeof refund.createdAt === "string" && refund.createdAt.trim()
              ? refund.createdAt.trim()
              : new Date().toISOString(),
          amount: Number.parseFloat(typeof refundAmountRaw === "string" ? refundAmountRaw : "") || 0,
          amountText: formatMoneyText(refundAmountRaw, refundCurrency),
        };
      })
      .filter((refund) => refund.amount > 0),
  };
}

function buildRecentSnapshotLine(dailyKpis: DailyKpiSnapshot[], orders: FinanceOrder[]): string {
  if (dailyKpis.length === 0) {
    if (orders.length === 0) {
      return "Recent sales snapshot is unavailable from the current data surface.";
    }
    const sampledTotal = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const currency = orders.find((order) => order.currencyCode)?.currencyCode ?? "";
    return `Snapshot data is unavailable, but the sampled recent orders total ${formatMoney(sampledTotal, currency)} across ${formatInt(orders.length)} order${orders.length === 1 ? "" : "s"}.`;
  }
  const sorted = [...dailyKpis].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.slice(Math.max(0, sorted.length - 7));
  const revenueTotal = recent.reduce((sum, entry) => sum + entry.revenueAmount, 0);
  const orderTotal = recent.reduce((sum, entry) => sum + entry.orders, 0);
  const currency = recent.find((entry) => entry.currencyCode)?.currencyCode ?? "";
  return `Recorded sales over the last ${formatInt(recent.length)} snapshot day${recent.length === 1 ? "" : "s"}: ${formatMoney(revenueTotal, currency)} across ${formatInt(orderTotal)} order${orderTotal === 1 ? "" : "s"} (through ${recent[recent.length - 1]?.date ?? "n/a"}).`;
}

function summarizeRefunds(orders: FinanceOrder[]): FinanceRefundSummary | null {
  const refunds = orders.flatMap((order) =>
    order.refunds.map((refund) => ({ orderName: order.name, amount: refund.amount, amountText: refund.amountText })),
  );
  if (refunds.length === 0) return null;
  const totalAmount = refunds.reduce((sum, refund) => sum + refund.amount, 0);
  const sampleCurrency = refunds.find((refund) => refund.amountText)?.amountText ?? "";
  const currencyMatch = sampleCurrency.match(/[A-Z]{3}$/);
  const currencyCode = currencyMatch?.[0] ?? "";
  return {
    count: refunds.length,
    totalAmount,
    totalAmountText: formatMoney(totalAmount, currencyCode),
    orders: [...new Set(refunds.map((refund) => refund.orderName))].slice(0, 5),
  };
}

function buildFinanceFollowups(orders: FinanceOrder[]): FinanceFollowupItem[] {
  const paymentStatusIssues = orders
    .filter((order) => PAYMENT_FOLLOWUP_STATUSES.has(order.financialStatus))
    .slice(0, 5)
    .map((order) => ({
      title: `${order.name} needs payment review (${order.financialStatus}).`,
      evidence: `${order.name} is ${order.financialStatus.toLowerCase()} at ${order.totalPriceText}. Fulfillment status: ${order.fulfillmentStatus.toLowerCase()}.`,
      action: `Confirm whether ${order.name} is expected to settle, needs manual chase-up, or should be noted for the bookkeeper.`,
    }));

  const refundedOrders = orders
    .filter((order) => order.refunds.length > 0)
    .slice(0, 3)
    .map((order) => ({
      title: `${order.name} has recent refund activity.`,
      evidence: `${order.name} shows ${formatInt(order.refunds.length)} refund event${order.refunds.length === 1 ? "" : "s"} totaling ${formatMoney(order.refunds.reduce((sum, refund) => sum + refund.amount, 0), "")}.`,
      action: `Make sure ${order.name} is reflected in the refund and returns discussion for the next bookkeeping review.`,
    }));

  return [...paymentStatusIssues, ...refundedOrders];
}

export function buildFinancePrepReport(params: {
  dailyKpis: DailyKpiSnapshot[];
  orders: FinanceOrder[];
  meta: SnapshotMeta | null;
  timezone: string;
}): FinancePrepReport {
  const followups = buildFinanceFollowups(params.orders);
  const refunds = summarizeRefunds(params.orders);
  const openingLine =
    followups.length > 0
      ? "Finance review needs a quick prep pass."
      : "Finance review looks relatively clean from the current store surface.";
  const overviewLine =
    followups.length > 0
      ? `${formatInt(followups.length)} finance-related follow-up${followups.length === 1 ? "" : "s"} stand out from recent orders and refund activity.`
      : "No obvious payment-status exceptions surfaced from the recent order sample.";
  const refundLine = refunds
    ? `Recent refund activity: ${formatInt(refunds.count)} refund event${refunds.count === 1 ? "" : "s"} totaling ${refunds.totalAmountText}${refunds.orders.length > 0 ? ` across ${refunds.orders.join(", ")}` : ""}.`
    : "Recent refund activity is not visible in the sampled orders.";

  const reviewPacket = [
    "Bring the recent sales snapshot and order totals.",
    ...(followups.length > 0
      ? ["Bring the orders that still need payment or refund review."]
      : ["Confirm there are no payment-status exceptions hiding outside the sampled orders."]),
    refunds
      ? "Bring the refund summary so the bookkeeper can reconcile money-out events."
      : "If refunds happened outside the sampled orders, pull them in before the review.",
  ];

  return {
    openingLine,
    overviewLine,
    snapshotLine: buildRecentSnapshotLine(params.dailyKpis, params.orders),
    refundLine,
    paymentFollowups: followups,
    reviewPacket,
    unknowns: [
      "Shopify payouts / deposit timing are not exposed in the current tool surface.",
      "Processor fees, disputes, and bank-account reconciliation are unknown from the current surface.",
      "External accounting-ledger state is not connected yet.",
    ],
    warnings: params.dailyKpis.length === 0 ? ["Snapshot data is missing, so the prep relies on recent order reads only."] : [],
    asOfText: formatAsOf(params.meta, params.timezone),
  };
}

export function renderFinancePrepText(report: FinancePrepReport): string {
  const lines = [
    report.openingLine,
    "",
    report.overviewLine,
    report.snapshotLine,
    report.refundLine,
    "",
    "Finance follow-ups:",
    ...(report.paymentFollowups.length > 0
      ? report.paymentFollowups.map((followup, index) => `${index + 1}. ${followup.title} ${followup.evidence} ${followup.action}`)
      : ["- No specific payment or refund follow-ups stood out from the sampled orders."]),
    "",
    "What to bring into the review:",
    ...report.reviewPacket.map((item) => `- ${item}`),
    "",
    "Unknown from the current surface:",
    ...report.unknowns.map((item) => `- ${item}`),
  ];
  if (report.warnings.length > 0) {
    lines.push("", `Warnings: ${report.warnings.join(" ")}`);
  }
  lines.push("", `As of: ${report.asOfText}`);
  return lines.join("\n");
}

async function loadLatestSnapshots(
  storeDomain: string,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string },
): Promise<{ container: SnapshotsContainer | null; exists: boolean }> {
  const storeKey = storeDomain.toLowerCase();
  const layout = await ensureStorageLayout(storeKey, options);
  const latestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);
  const read = await readJsonFile<SnapshotsContainer | null>(latestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  return { container: read.value, exists: read.exists };
}

async function fetchFinanceOrders(params: {
  pluginConfig: unknown;
  first: number;
  now: Date;
  days: number;
  clientFactory?: typeof createShopifyClient;
  tokenResolver?: typeof resolveSecretRef;
}): Promise<FinanceOrder[]> {
  const config = parseConfig(params.pluginConfig);
  const tokenResolver = params.tokenResolver ?? resolveSecretRef;
  const clientFactory = params.clientFactory ?? createShopifyClient;
  const { value: token } = await tokenResolver(config.adminApiToken as never);
  const client: ShopifyClient = clientFactory({
    storeDomain: config.storeDomain,
    adminApiVersion: config.adminApiVersion ?? DEFAULT_ADMIN_API_VERSION,
    token,
  });

  try {
    const response = await client.request<FinanceOrdersQueryResponse>(QUERY_FINANCE_ORDERS, {
      first: params.first,
    });
    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(`GraphQL errors: ${response.errors.map((entry) => entry.message).join(", ")}`);
    }
    const cutoffIso = addDaysIsoDate(formatDateInTimeZone(params.now, config.timezone), -params.days);
    const cutoffMs = Date.parse(`${cutoffIso}T00:00:00.000Z`);
    return safeArray<RecentFinanceOrderNode>(response.data?.orders?.nodes)
      .map((node) => parseFinanceOrder(node))
      .filter((order) => {
        const createdAtMs = Date.parse(order.createdAt);
        if (!Number.isFinite(createdAtMs)) return true;
        return createdAtMs >= cutoffMs;
      });
  } catch (error) {
    throw new Error(toSafeErrorMessage(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function financePrep(
  args: FinancePrepArgs = {},
  context?: ToolContext,
  deps?: {
    now?: Date;
    env?: NodeJS.ProcessEnv;
    stateDir?: string;
    clientFactory?: typeof createShopifyClient;
    tokenResolver?: typeof resolveSecretRef;
    snapshotLoader?: typeof loadLatestSnapshots;
  },
) {
  const pluginConfig = context?.pluginConfig;
  const config = parseConfig(pluginConfig);
  const days = parseBoundedInt(args.days, DEFAULT_DAYS, 1, MAX_DAYS);
  const maxOrders = parseBoundedInt(args.maxOrders, DEFAULT_MAX_ORDERS, 1, MAX_ORDERS);
  const now = deps?.now ?? new Date();
  const snapshotLoader = deps?.snapshotLoader ?? loadLatestSnapshots;

  try {
    const [snapshotResult, orders] = await Promise.all([
      snapshotLoader(config.storeDomain, { env: deps?.env, stateDir: deps?.stateDir }),
      fetchFinanceOrders({
        pluginConfig,
        first: maxOrders,
        now,
        days,
        clientFactory: deps?.clientFactory,
        tokenResolver: deps?.tokenResolver,
      }),
    ]);

    const report = buildFinancePrepReport({
      dailyKpis: safeArray<DailyKpiSnapshot>(snapshotResult.container?.dailyKpis),
      orders,
      meta: snapshotResult.container?.meta ?? null,
      timezone: config.timezone,
    });

    return {
      content: [{ type: "text" as const, text: renderFinancePrepText(report) }],
      details: {
        ok: true as const,
        operation: "operator.financePrep",
        report,
      },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Finance Prep\n\n${message}` }],
      details: {
        ok: false as const,
        operation: "operator.financePrep",
        error: message,
      },
    };
  }
}

export async function financeFollowups(
  args: FinanceFollowupsArgs = {},
  context?: ToolContext,
  deps?: {
    now?: Date;
    env?: NodeJS.ProcessEnv;
    stateDir?: string;
    clientFactory?: typeof createShopifyClient;
    tokenResolver?: typeof resolveSecretRef;
    snapshotLoader?: typeof loadLatestSnapshots;
  },
) {
  const prep = await financePrep(
    {
      days: args.days,
      maxOrders: args.maxItems ? Math.min(args.maxItems * 3, MAX_ORDERS) : undefined,
    },
    context,
    deps,
  );

  if (!prep.details.ok) {
    return {
      content: prep.content,
      details: {
        ok: false as const,
        operation: "operator.financeFollowups",
        error: prep.details.error,
      },
    };
  }

  const maxItems = parseBoundedInt(args.maxItems, DEFAULT_MAX_FOLLOWUPS, 1, MAX_FOLLOWUPS);
  const followups = prep.details.report.paymentFollowups.slice(0, maxItems);
  const lines = [
    "Operator Finance Follow-ups",
    "",
    ...(followups.length > 0
      ? followups.flatMap((item, index) => [`${index + 1}. ${item.title}`, `   ${item.evidence}`, `   ${item.action}`])
      : ["No specific finance-related follow-ups stood out from the current store surface."]),
    "",
    `As of: ${prep.details.report.asOfText}`,
  ];

  return {
    content: [{ type: "text" as const, text: lines.join("\n") }],
    details: {
      ok: true as const,
      operation: "operator.financeFollowups",
      followups,
      asOfText: prep.details.report.asOfText,
      warnings: prep.details.report.warnings,
    },
  };
}

export const financePrepTool = {
  name: "operator.financePrep",
  label: "Operator Finance Prep",
  description:
    "Prepare bookkeeping and payout-review context from current Shopify order-financial signals, refund activity, and recent sales snapshots without taking financial actions.",
  parameters: {
    type: "object",
    properties: {
      days: { type: "number", minimum: 1, maximum: 30 },
      maxOrders: { type: "number", minimum: 1, maximum: 50 },
    },
  },
  async execute(args: FinancePrepArgs, context?: ToolContext) {
    return financePrep(args, context);
  },
};

export const financeFollowupsTool = {
  name: "operator.financeFollowups",
  label: "Operator Finance Follow-ups",
  description:
    "Identify finance-related follow-ups from order payment status and refund activity for prompts about what money issues need attention today.",
  parameters: {
    type: "object",
    properties: {
      days: { type: "number", minimum: 1, maximum: 30 },
      maxItems: { type: "number", minimum: 1, maximum: 10 },
    },
  },
  async execute(args: FinanceFollowupsArgs, context?: ToolContext) {
    return financeFollowups(args, context);
  },
};
