import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildOperatorAttentionReport,
  fetchOpenOrdersForOperator,
  renderOperatorAttentionText,
} from "../../extensions/shopify-assistant/src/operator.js";
import { createShopifyClient, ShopifyClientError } from "../../extensions/shopify-assistant/src/client.js";
import { resolveSecretRef } from "../../extensions/shopify-assistant/src/secrets.js";
import type { SnapshotMeta, SnapshotsContainer } from "../../extensions/shopify-assistant/src/snapshots.js";
import { ensureStorageLayout, readJsonFile } from "../../extensions/shopify-assistant/src/storage.js";
import { status, type StatusArgs } from "../../extensions/shopify-assistant/src/status.js";
import {
  addDaysIsoDate,
  formatInt,
  formatMoney,
  normalizeStoreDomain,
  pickKpiForDate,
  safeArray,
  toSafeErrorMessage,
} from "../../extensions/shopify-assistant/src/utils.js";
import {
  parseShopifyAttentionRequest,
  parseShopifyAttentionResponse,
  type ShopifyAttentionRequest,
  type ShopifyAttentionResponse,
} from "../../shared/contracts/shopify-attention.js";
import {
  parseShopifyBriefContextRequest,
  parseShopifyBriefContextResponse,
  type ShopifyBriefContextResponse,
} from "../../shared/contracts/shopify-brief-context.js";
import {
  parseShopifyChangesRequest,
  parseShopifyChangesResponse,
  type ShopifyChangesRequest,
  type ShopifyChangesResponse,
} from "../../shared/contracts/shopify-changes.js";
import {
  parseShopifyGetRequest,
  parseShopifyGetResponse,
  type ShopifyGetRequest,
  type ShopifyGetResponse,
  type ShopifyGetResolvedResource,
} from "../../shared/contracts/shopify-get.js";
import {
  parseShopifyInventoryRequest,
  parseShopifyInventoryResponse,
  type ShopifyInventoryRequest,
  type ShopifyInventoryResponse,
} from "../../shared/contracts/shopify-inventory.js";
import {
  parseShopifyMetricsRequest,
  parseShopifyMetricsResponse,
  type ShopifyMetricsRequest,
  type ShopifyMetricsResponse,
  type ShopifyMetricsTopProduct,
  type ShopifyMetricsWindowSummary,
} from "../../shared/contracts/shopify-metrics.js";
import {
  parseShopifyOrdersRequest,
  parseShopifyOrdersResponse,
  type ShopifyOrdersRequest,
  type ShopifyOrdersResponse,
} from "../../shared/contracts/shopify-orders.js";
import {
  parseShopifyProductsRequest,
  parseShopifyProductsResponse,
  type ShopifyProductsRequest,
  type ShopifyProductsResponse,
} from "../../shared/contracts/shopify-products.js";
import {
  parseShopifySearchRequest,
  parseShopifySearchResponse,
  type ShopifySearchRequest,
  type ShopifySearchResponse,
} from "../../shared/contracts/shopify-search.js";
import {
  parseShopifyStatusRequest,
  type ShopifyStatusResponse,
} from "../../shared/contracts/shopify-status.js";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8787;
const MAX_BODY_BYTES = 64 * 1024;
const DEFAULT_ADMIN_API_VERSION = "2026-01";
const SNAPSHOT_LATEST_FILENAME = "latest.json";
const BRIEF_LATEST_FILENAME = "brief-latest.json";
const BRIEF_PREVIOUS_FILENAME = "brief-previous.json";

type PluginConfigLoader = () => Promise<unknown>;
type StatusExecutor = (args: StatusArgs, pluginConfig: unknown) => Promise<ShopifyStatusResponse>;
type ProductsExecutor = (
  args: ShopifyProductsRequest,
  pluginConfig: unknown,
) => Promise<ShopifyProductsResponse>;
type AttentionExecutor = (
  args: ShopifyAttentionRequest,
  pluginConfig: unknown,
) => Promise<ShopifyAttentionResponse>;
type BriefContextExecutor = (pluginConfig: unknown) => Promise<ShopifyBriefContextResponse>;
type ChangesExecutor = (
  args: ShopifyChangesRequest,
  pluginConfig: unknown,
) => Promise<ShopifyChangesResponse>;
type GetExecutor = (
  args: ShopifyGetRequest,
  pluginConfig: unknown,
) => Promise<ShopifyGetResponse>;
type OrdersExecutor = (
  args: ShopifyOrdersRequest,
  pluginConfig: unknown,
) => Promise<ShopifyOrdersResponse>;
type InventoryExecutor = (
  args: ShopifyInventoryRequest,
  pluginConfig: unknown,
) => Promise<ShopifyInventoryResponse>;
type MetricsExecutor = (
  args: ShopifyMetricsRequest,
  pluginConfig: unknown,
) => Promise<ShopifyMetricsResponse>;
type SearchExecutor = (
  args: ShopifySearchRequest,
  pluginConfig: unknown,
) => Promise<ShopifySearchResponse>;

type StoredBriefSummary = {
  version?: unknown;
  generatedAt?: unknown;
  openingLine?: unknown;
  topIssueTitle?: unknown;
  issueTitles?: unknown;
  issues?: unknown;
};

type DomainShopifyConfig = {
  storeDomain: string;
  adminApiVersion: string;
  adminApiToken: unknown;
  timezone: string;
  lowStockThreshold: number;
};

type ProductsQueryResponse = {
  products?: {
    pageInfo?: { hasNextPage?: boolean };
    nodes?: Array<{
      title?: string;
      status?: string;
      productType?: string | null;
      vendor?: string | null;
      handle?: string;
      category?: { fullName?: string | null; name?: string | null } | null;
      tags?: string[] | null;
      seo?: { title?: string | null; description?: string | null } | null;
      onlineStoreUrl?: string | null;
      publishedAt?: string | null;
      updatedAt?: string;
      variantsCount?: { count?: number | null } | null;
      priceRangeV2?: {
        minVariantPrice?: { amount?: string; currencyCode?: string } | null;
        maxVariantPrice?: { amount?: string; currencyCode?: string } | null;
      } | null;
    }>;
  };
};

type OrderNode = {
  name?: string;
  createdAt?: string;
  displayFulfillmentStatus?: string;
  subtotalLineItemsQuantity?: number | null;
  currentTotalPriceSet?: {
    shopMoney?: { amount?: string; currencyCode?: string } | null;
  } | null;
  customer?: { firstName?: string | null } | null;
  lineItems?: {
    nodes?: Array<{
      title?: string;
      quantity?: number | null;
      variantTitle?: string | null;
    }>;
  } | null;
};

type OrdersQueryResponse = {
  orders?: {
    pageInfo?: { hasNextPage?: boolean };
    nodes?: OrderNode[];
  };
};

type InventoryQueryResponse = {
  products?: {
    pageInfo?: { hasNextPage?: boolean };
    nodes?: Array<{
      title?: string;
      updatedAt?: string;
      variants?: {
        nodes?: Array<{
          title?: string | null;
          inventoryQuantity?: number | null;
        }>;
      } | null;
    }>;
  };
};

const QUERY_PRODUCTS = `
query ShopifyAssistant_Products($first: Int!, $query: String) {
  products(first: $first, query: $query, sortKey: UPDATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes {
      title
      status
      productType
      vendor
      handle
      category {
        fullName
        name
      }
      tags
      seo {
        title
        description
      }
      onlineStoreUrl
      publishedAt
      updatedAt
      variantsCount { count }
      priceRangeV2 {
        minVariantPrice { amount currencyCode }
        maxVariantPrice { amount currencyCode }
      }
    }
  }
}
`;

const QUERY_ORDERS = `
query ShopifyAssistant_Orders($first: Int!, $query: String) {
  orders(first: $first, query: $query, sortKey: UPDATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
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
      lineItems(first: 5) {
        nodes {
          title
          quantity
          variantTitle
        }
      }
    }
  }
}
`;

const QUERY_INVENTORY = `
query ShopifyAssistant_Inventory($first: Int!, $query: String) {
  products(first: $first, query: $query, sortKey: UPDATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes {
      title
      updatedAt
      variants(first: 25) {
        nodes {
          title
          inventoryQuantity
        }
      }
    }
  }
}
`;

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error(`Request body exceeds ${MAX_BODY_BYTES} bytes`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
}

function writeJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export async function loadPluginConfigFromFile(configPath: string): Promise<unknown> {
  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export async function executeStatusRequest(args: StatusArgs, pluginConfig: unknown): Promise<ShopifyStatusResponse> {
  const result = await status(args, { pluginConfig });
  const text =
    result.content.find((entry) => entry.type === "text")?.text ??
    "No status text returned from Shopify domain service.";
  const details =
    result.details && typeof result.details === "object" ? result.details : undefined;

  return {
    ok: details && typeof details === "object" && "ok" in details ? (details as { ok: boolean }).ok : false,
    text,
    ...(details ? { details } : {}),
  };
}

function parseDomainConfig(raw: unknown): DomainShopifyConfig {
  if (!raw || typeof raw !== "object") {
    throw new Error("Shopify domain config must be an object");
  }

  const record = raw as {
    storeDomain?: unknown;
    adminApiVersion?: unknown;
    adminApiToken?: unknown;
  };
  const storeDomain = normalizeStoreDomain(record.storeDomain);
  if (!storeDomain) {
    throw new Error("storeDomain must be a valid Shopify hostname");
  }
  if (!record.adminApiToken || typeof record.adminApiToken !== "object") {
    throw new Error("adminApiToken is required");
  }

  return {
    storeDomain,
    adminApiVersion:
      typeof record.adminApiVersion === "string" && record.adminApiVersion.trim()
        ? record.adminApiVersion.trim()
        : DEFAULT_ADMIN_API_VERSION,
    adminApiToken: record.adminApiToken,
    timezone:
      typeof (raw as { timezone?: unknown }).timezone === "string" && (raw as { timezone?: string }).timezone?.trim()
        ? (raw as { timezone: string }).timezone.trim()
        : "UTC",
    lowStockThreshold:
      typeof (raw as { alerts?: { lowStockThreshold?: unknown } }).alerts?.lowStockThreshold === "number" &&
      Number.isFinite((raw as { alerts?: { lowStockThreshold?: number } }).alerts?.lowStockThreshold)
        ? Math.max(
            0,
            Math.floor((raw as { alerts?: { lowStockThreshold?: number } }).alerts?.lowStockThreshold ?? 0),
          )
        : 5,
  };
}

function formatEnumLabel(value: string | undefined): string {
  if (typeof value !== "string" || !value.trim()) {
    return "Unknown";
  }
  return value
    .trim()
    .toLowerCase()
    .split("_")
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(" ");
}

function formatDateLabel(iso: string | undefined): string {
  if (typeof iso !== "string" || !iso.trim()) {
    return "date unavailable";
  }
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) {
    return iso;
  }
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(parsed));
}

function formatProductPrice(priceRange: ProductsQueryResponse["products"] extends { nodes?: infer T } ? T : never[number]) {
  const minMoney = priceRange?.priceRangeV2?.minVariantPrice;
  const maxMoney = priceRange?.priceRangeV2?.maxVariantPrice;
  const currencyCode = minMoney?.currencyCode || maxMoney?.currencyCode || "";
  const minAmount = Number.parseFloat(minMoney?.amount ?? "");
  const maxAmount = Number.parseFloat(maxMoney?.amount ?? "");

  if (Number.isFinite(minAmount) && Number.isFinite(maxAmount)) {
    if (Math.abs(minAmount - maxAmount) < 0.000001) {
      return formatMoney(minAmount, currencyCode);
    }
    return `${formatMoney(minAmount, currencyCode)} - ${formatMoney(maxAmount, currencyCode)}`;
  }
  if (Number.isFinite(minAmount)) {
    return formatMoney(minAmount, currencyCode);
  }
  return "Price unavailable";
}

function formatProductPriceSortAmount(
  priceRange: ProductsQueryResponse["products"] extends { nodes?: infer T } ? T : never[number],
): number | null {
  const minAmount = Number.parseFloat(priceRange?.priceRangeV2?.minVariantPrice?.amount ?? "");
  const maxAmount = Number.parseFloat(priceRange?.priceRangeV2?.maxVariantPrice?.amount ?? "");
  if (Number.isFinite(minAmount)) {
    return minAmount;
  }
  if (Number.isFinite(maxAmount)) {
    return maxAmount;
  }
  return null;
}

function normalizeCompactText(value: string | null | undefined, maxLength = 160): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const compact = value.replace(/\s+/g, " ").trim();
  if (!compact) {
    return undefined;
  }
  if (compact.length <= maxLength) {
    return compact;
  }
  return `${compact.slice(0, maxLength - 3).trimEnd()}...`;
}

function uniqueStrings(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function formatEvidenceValues(
  status: "fetched" | "not_fetched" | "unavailable",
  values: string[],
  emptyLabel: string,
): string {
  if (status === "not_fetched") {
    return "not fetched in this read";
  }
  if (status === "unavailable") {
    return "unavailable in this surface";
  }
  if (values.length === 0) {
    return emptyLabel;
  }
  const shown = values.slice(0, 3);
  const suffix = values.length > shown.length ? ` (+${values.length - shown.length} more)` : "";
  return `${shown.join("; ")}${suffix}`;
}

function buildComparisonReady(
  products: ShopifyProductsResponse["products"],
  priceSortAmounts: Array<number | null>,
): ShopifyProductsResponse["comparisonReady"] {
  const vendors = uniqueStrings(products.map((product) => product.vendor));
  const productTypes = uniqueStrings(products.map((product) => product.productType));
  const categories = uniqueStrings(products.map((product) => product.category));
  const tags = uniqueStrings(products.flatMap((product) => product.tags ?? []));
  const handles = uniqueStrings(products.map((product) => product.handle));
  const seoTitles = uniqueStrings(products.map((product) => product.seoTitle));
  const seoDescriptions = uniqueStrings(products.map((product) => product.seoDescription));
  const onlineStoreUrls = uniqueStrings(products.map((product) => product.onlineStoreUrl));
  const publishedAt = uniqueStrings(products.map((product) => product.publishedAt));

  const ladderCandidates = products
    .map((product, index) => ({
      title: product.title,
      priceText: product.priceText,
      sortAmount: priceSortAmounts[index],
    }))
    .filter((entry): entry is { title: string; priceText: string; sortAmount: number } => Number.isFinite(entry.sortAmount));

  ladderCandidates.sort((left, right) => left.sortAmount - right.sortAmount);
  const priceLadder = ladderCandidates.map((entry, index) => ({
    title: entry.title,
    priceText: entry.priceText,
    relativePosition:
      ladderCandidates.length === 1 ? "only" : index === 0 ? "lowest" : index === ladderCandidates.length - 1 ? "highest" : "middle",
  }));

  return {
    catalogProductCount: products.length,
    singleVendorCatalog: vendors.length <= 1,
    knownDimensions: {
      vendors: { status: "fetched", values: vendors },
      productTypes: { status: "fetched", values: productTypes },
      categories: { status: "fetched", values: categories },
      tags: { status: "fetched", values: tags },
      handles: { status: "fetched", values: handles },
      seoTitles: { status: "fetched", values: seoTitles },
      seoDescriptions: { status: "fetched", values: seoDescriptions },
      onlineStoreUrls: { status: "fetched", values: onlineStoreUrls },
      publishedAt: { status: "fetched", values: publishedAt },
    },
    priceLadder,
    unknowns: [
      "Detailed product features and specs are not exposed by this store read.",
      "Target buyer segment is not exposed by this store read.",
      "Customer reviews are not exposed by this store read.",
      "Competitive positioning is not exposed by this store read.",
    ],
  };
}

function formatComparisonReadyText(response: ShopifyProductsResponse): string[] {
  const comparison = response.comparisonReady;
  const lines = [
    "Comparison-ready store evidence:",
    `- Catalog in current read: ${comparison.catalogProductCount} product${comparison.catalogProductCount === 1 ? "" : "s"}${response.hasMore ? " (more products exist beyond this slice)" : ""}`,
    `- Single-vendor catalog in current read: ${comparison.singleVendorCatalog ? "yes" : "no"}`,
  ];

  if (comparison.priceLadder.length > 0) {
    lines.push(
      `- Price ladder: ${comparison.priceLadder
        .map((entry) => `${entry.title} (${entry.priceText}, ${entry.relativePosition})`)
        .join("; ")}`,
    );
  } else {
    lines.push("- Price ladder: unavailable from current pricing fields");
  }

  lines.push(
    `- Vendors (${comparison.knownDimensions.vendors.status}): ${formatEvidenceValues(comparison.knownDimensions.vendors.status, comparison.knownDimensions.vendors.values, "none on these products")}`,
    `- Product types (${comparison.knownDimensions.productTypes.status}): ${formatEvidenceValues(comparison.knownDimensions.productTypes.status, comparison.knownDimensions.productTypes.values, "none on these products")}`,
    `- Categories (${comparison.knownDimensions.categories.status}): ${formatEvidenceValues(comparison.knownDimensions.categories.status, comparison.knownDimensions.categories.values, "none on these products")}`,
    `- Tags (${comparison.knownDimensions.tags.status}): ${formatEvidenceValues(comparison.knownDimensions.tags.status, comparison.knownDimensions.tags.values, "none on these products")}`,
    `- Handles (${comparison.knownDimensions.handles.status}): ${formatEvidenceValues(comparison.knownDimensions.handles.status, comparison.knownDimensions.handles.values, "none on these products")}`,
    `- SEO titles (${comparison.knownDimensions.seoTitles.status}): ${formatEvidenceValues(comparison.knownDimensions.seoTitles.status, comparison.knownDimensions.seoTitles.values, "none on these products")}`,
    `- SEO descriptions (${comparison.knownDimensions.seoDescriptions.status}): ${formatEvidenceValues(comparison.knownDimensions.seoDescriptions.status, comparison.knownDimensions.seoDescriptions.values, "none on these products")}`,
    `- Online store URLs (${comparison.knownDimensions.onlineStoreUrls.status}): ${formatEvidenceValues(comparison.knownDimensions.onlineStoreUrls.status, comparison.knownDimensions.onlineStoreUrls.values, "none on these products")}`,
    `- Published-at dates (${comparison.knownDimensions.publishedAt.status}): ${formatEvidenceValues(comparison.knownDimensions.publishedAt.status, comparison.knownDimensions.publishedAt.values, "none on these products")}`,
    `- Explicit unknowns: ${comparison.unknowns.join("; ")}`,
  );

  return lines;
}

function formatProductsText(response: ShopifyProductsResponse): string {
  const header = `Products as of ${response.asOf}`;
  if (response.products.length === 0) {
    return `${header}\n\nNo products found.\n\n${formatComparisonReadyText(response).join("\n")}`;
  }

  const lines = response.products.map((product, index) => {
    const metaBits = [
      formatEnumLabel(product.status),
      product.priceText,
      `${product.variantCount} variant${product.variantCount === 1 ? "" : "s"}`,
      product.vendor ? `vendor ${product.vendor}` : "",
      product.productType ? `type ${product.productType}` : "",
    ].filter(Boolean);
    return `${index + 1}. ${product.title} — ${metaBits.join(" — ")}`;
  });

  if (response.hasMore) {
    lines.push("More products are available. Narrow the query to refine the list.");
  }

  return [header, "", ...lines, "", ...formatComparisonReadyText(response)].join("\n");
}

function sumMetric(entries: Array<{ revenueAmount: number; orders: number }>, field: "revenueAmount" | "orders"): number {
  return entries.reduce((sum, entry) => {
    const value = entry[field];
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
}

function buildMetricsWindowSummary(
  dailyKpis: SnapshotsContainer["dailyKpis"],
  startDate: string,
  endDate: string,
  currencyCode: string,
): ShopifyMetricsWindowSummary {
  const entries = dailyKpis.filter((entry) => entry.date >= startDate && entry.date <= endDate);
  const revenueAmount = Number(sumMetric(entries, "revenueAmount").toFixed(2));
  const orders = Math.floor(sumMetric(entries, "orders"));
  const aovAmount = Number((orders > 0 ? revenueAmount / orders : 0).toFixed(2));

  return {
    startDate,
    endDate,
    revenueAmount,
    orders,
    aovAmount,
    currencyCode,
  };
}

function formatMetricsDelta(current: number, prior: number | undefined, formatter: (value: number) => string): string {
  const currentText = formatter(current);
  if (prior === undefined) {
    return currentText;
  }
  const diff = current - prior;
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  const absDiff = Math.abs(diff);
  const pct = prior === 0 ? null : (diff / prior) * 100;
  const pctText = pct === null ? "n/a" : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
  return `${currentText} (${sign}${formatter(absDiff)}, ${pctText} vs ${formatter(prior)})`;
}

function formatMetricsText(response: ShopifyMetricsResponse): string {
  const lines = [`Metrics as of ${response.asOf}`, ""];

  if (response.mode === "top_products") {
    lines.push(
      `Top movers from the latest snapshot window ending ${response.latestDate}:`,
      ...(response.topProducts.length > 0
        ? response.topProducts.map(
            (product, index) =>
              `${index + 1}. ${product.title} — ${formatInt(product.unitsSold)} units — ${formatMoney(
                product.revenueAmount,
                product.currencyCode,
              )}`,
          )
        : ["No top-product movement is available in the current snapshot."]),
    );
  } else {
    lines.push(
      `Current window (${response.current.startDate} to ${response.current.endDate}):`,
      `- Revenue: ${formatMetricsDelta(
        response.current.revenueAmount,
        response.prior?.revenueAmount,
        (value) => formatMoney(value, response.current.currencyCode),
      )}`,
      `- Orders: ${formatMetricsDelta(response.current.orders, response.prior?.orders, (value) => formatInt(value))}`,
      `- AOV: ${formatMetricsDelta(
        response.current.aovAmount,
        response.prior?.aovAmount,
        (value) => formatMoney(value, response.current.currencyCode),
      )}`,
      "",
      "Top movers:",
      ...(response.topProducts.length > 0
        ? response.topProducts.map(
            (product, index) =>
              `${index + 1}. ${product.title} — ${formatInt(product.unitsSold)} units — ${formatMoney(
                product.revenueAmount,
                product.currencyCode,
              )}`,
          )
        : ["No top-product movement is available in the current snapshot."]),
    );
  }

  if (response.warnings && response.warnings.length > 0) {
    lines.push("", ...response.warnings.map((warning) => `Warning: ${warning}`));
  }

  return lines.join("\n");
}

function countInventoryState(
  entries: SnapshotsContainer["inventoryWatch"],
  predicate: (onHand: number) => boolean,
): number {
  return entries.filter((entry) => typeof entry.onHand === "number" && Number.isFinite(entry.onHand) && predicate(entry.onHand))
    .length;
}

function parseStoredIssueTitles(summary: StoredBriefSummary | null): string[] {
  if (!summary || !Array.isArray(summary.issueTitles)) {
    return [];
  }
  return summary.issueTitles
    .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    .map((entry) => entry.trim());
}

function formatSignedInt(value: number | undefined): string {
  if (!Number.isFinite(value)) {
    return "n/a";
  }
  if (value === 0) {
    return "0";
  }
  return `${value > 0 ? "+" : ""}${Math.trunc(value)}`;
}

function formatSignedMoney(value: number | undefined, currencyCode: string): string {
  if (!Number.isFinite(value)) {
    return "n/a";
  }
  const amount = value ?? 0;
  const base = formatMoney(Math.abs(amount), currencyCode);
  if (amount === 0) {
    return base;
  }
  return `${amount > 0 ? "+" : "-"}${base}`;
}

function formatChangesText(response: ShopifyChangesResponse): string {
  const header = `Changes as of ${response.asOf}`;
  const lines: string[] = [header, ""];
  const basis =
    response.previousDate && response.previousDate !== response.currentDate
      ? `Compared ${response.currentDate} to ${response.previousDate}.`
      : `Compared the latest store state to the prior stored baseline.`;

  if (response.focus === "sales") {
    lines.push(
      basis,
      "",
      `- Revenue delta: ${formatSignedMoney(response.revenueDeltaAmount, "")}`,
      `- Orders delta: ${formatSignedInt(response.ordersDelta)}`,
    );
  } else if (response.focus === "inventory") {
    lines.push(
      basis,
      "",
      `- Low-stock delta: ${formatSignedInt(response.lowStockDelta)}`,
      `- Out-of-stock delta: ${formatSignedInt(response.outOfStockDelta)}`,
    );
  } else if (response.focus === "issues") {
    lines.push(basis, "");
    if (response.newIssueTitles.length === 0 && response.resolvedIssueTitles.length === 0) {
      lines.push("No issue-queue change was detected in the stored brief context.");
    } else {
      if (response.newIssueTitles.length > 0) {
        lines.push("New issues:");
        lines.push(...response.newIssueTitles.map((title) => `- ${title}`));
      }
      if (response.resolvedIssueTitles.length > 0) {
        lines.push(response.newIssueTitles.length > 0 ? "" : "Resolved issues:");
        if (response.newIssueTitles.length > 0) {
          lines.push("", "Resolved issues:");
        }
        lines.push(...response.resolvedIssueTitles.map((title) => `- ${title}`));
      }
    }
  } else {
    lines.push(
      basis,
      "",
      `- Revenue delta: ${formatSignedMoney(response.revenueDeltaAmount, "")}`,
      `- Orders delta: ${formatSignedInt(response.ordersDelta)}`,
      `- Low-stock delta: ${formatSignedInt(response.lowStockDelta)}`,
      `- Out-of-stock delta: ${formatSignedInt(response.outOfStockDelta)}`,
    );

    if (response.newIssueTitles.length > 0) {
      lines.push("", "New issues:");
      lines.push(...response.newIssueTitles.map((title) => `- ${title}`));
    }
    if (response.resolvedIssueTitles.length > 0) {
      lines.push("", "Resolved issues:");
      lines.push(...response.resolvedIssueTitles.map((title) => `- ${title}`));
    }
  }

  if (response.warnings && response.warnings.length > 0) {
    lines.push("", ...response.warnings.map((warning) => `Warning: ${warning}`));
  }

  return lines.join("\n");
}

function isOrderLookupQuery(query: string): boolean {
  const trimmed = query.trim();
  return /^#?\d{3,}$/.test(trimmed) || /(?:order\s*)?#\d{3,}/i.test(trimmed);
}

function buildOrderLookupQuery(query: string): string {
  const trimmed = query.trim();
  if (/name:\s*#?\d+/i.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/#?\d{3,}/);
  if (match) {
    const normalized = match[0].startsWith("#") ? match[0] : `#${match[0]}`;
    return `name:${normalized}`;
  }
  return trimmed;
}

function formatOrderDetailText(query: string, response: ShopifyOrdersResponse): string {
  if (response.orders.length === 0) {
    return `I couldn't find an order matching "${query}".`;
  }
  if (response.orders.length > 1) {
    return formatOrdersText(response);
  }

  const order = response.orders[0]!;
  const lines = [
    `Order ${order.name} as of ${response.asOf}`,
    "",
    `- Date: ${formatDateLabel(order.createdAt)}`,
    `- Total: ${order.totalPriceText}`,
    `- Fulfillment: ${formatEnumLabel(order.fulfillmentStatus)}`,
    `- Items: ${order.lineItemCount}`,
    `- Customer: ${order.customerFirstName ?? "unavailable"}`,
    `- Payment / hold detail: unavailable in the current read surface`,
  ];
  if (Array.isArray(order.lineItems) && order.lineItems.length > 0) {
    lines.push("", "Line items:", ...order.lineItems.map((lineItem) => `- ${lineItem}`));
  }
  return lines.join("\n");
}

function formatProductDetailText(
  query: string,
  products: ShopifyProductsResponse,
  inventory: ShopifyInventoryResponse | null,
): string {
  if (products.products.length === 0) {
    return `I couldn't find a product matching "${query}".`;
  }
  if (products.products.length > 1) {
    return formatProductsText(products);
  }

  const product = products.products[0]!;
  const lines = [
    `Product ${product.title} as of ${products.asOf}`,
    "",
    `- Status: ${formatEnumLabel(product.status)}`,
    `- Price: ${product.priceText}`,
    `- Variants: ${product.variantCount}`,
    `- Vendor: ${product.vendor ?? "unavailable"}`,
    `- Type: ${product.productType ?? "unavailable"}`,
  ];

  if (inventory && inventory.items.length > 0) {
    lines.push("", "Inventory:");
    for (const item of inventory.items.slice(0, 5)) {
      const variantLabel =
        item.variantTitle && item.variantTitle.trim() ? ` — ${item.variantTitle.trim()}` : "";
      lines.push(
        `- ${item.productTitle}${variantLabel} — ${formatInventoryStateLabel(item.state)} — ${item.onHand} on hand`,
      );
    }
  }

  return lines.join("\n");
}

function formatInventoryDetailText(query: string, response: ShopifyInventoryResponse): string {
  if (response.items.length === 0) {
    return `I couldn't find inventory matching "${query}".`;
  }
  if (response.items.length > 1) {
    return formatInventoryText(response);
  }

  const item = response.items[0]!;
  const variantLabel =
    item.variantTitle && item.variantTitle.trim() ? ` — ${item.variantTitle.trim()}` : "";
  return [
    `Inventory detail for ${item.productTitle}${variantLabel} as of ${response.asOf}`,
    "",
    `- State: ${formatInventoryStateLabel(item.state)}`,
    `- On hand: ${item.onHand}`,
  ].join("\n");
}

export async function executeProductsRequest(
  args: ShopifyProductsRequest,
  pluginConfig: unknown,
): Promise<ShopifyProductsResponse> {
  const config = parseDomainConfig(pluginConfig);
  const { value: token } = await resolveSecretRef(config.adminApiToken as never);
  const client = createShopifyClient({
    storeDomain: config.storeDomain,
    adminApiVersion: config.adminApiVersion,
    token,
  });

  try {
    const response = await client.request<ProductsQueryResponse>(QUERY_PRODUCTS, {
      first: args.first ?? 10,
      ...(args.query ? { query: args.query } : {}),
    });

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(`GraphQL errors: ${response.errors.map((entry) => entry.message).join(", ")}`);
    }

    const productEntries = (response.data?.products?.nodes ?? []).map((node) => ({
      product: {
        title: typeof node.title === "string" && node.title.trim() ? node.title.trim() : "(untitled product)",
        status: typeof node.status === "string" ? node.status : "UNKNOWN",
        ...(typeof node.productType === "string" && node.productType.trim()
          ? { productType: node.productType.trim() }
          : {}),
        ...(typeof node.vendor === "string" && node.vendor.trim() ? { vendor: node.vendor.trim() } : {}),
        ...(typeof node.handle === "string" && node.handle.trim() ? { handle: node.handle.trim() } : {}),
        ...(normalizeCompactText(node.category?.fullName ?? node.category?.name) ? { category: normalizeCompactText(node.category?.fullName ?? node.category?.name)! } : {}),
        ...(Array.isArray(node.tags) && node.tags.length > 0 ? { tags: uniqueStrings(node.tags) } : {}),
        ...(normalizeCompactText(node.seo?.title, 90) ? { seoTitle: normalizeCompactText(node.seo?.title, 90)! } : {}),
        ...(normalizeCompactText(node.seo?.description, 160)
          ? { seoDescription: normalizeCompactText(node.seo?.description, 160)! }
          : {}),
        ...(typeof node.onlineStoreUrl === "string" && node.onlineStoreUrl.trim()
          ? { onlineStoreUrl: node.onlineStoreUrl.trim() }
          : {}),
        ...(typeof node.publishedAt === "string" && node.publishedAt.trim() ? { publishedAt: node.publishedAt.trim() } : {}),
        variantCount:
          typeof node.variantsCount?.count === "number" && Number.isFinite(node.variantsCount.count)
            ? Math.max(0, Math.floor(node.variantsCount.count))
            : 0,
        priceText: formatProductPrice(node),
        updatedAt:
          typeof node.updatedAt === "string" && node.updatedAt.trim() ? node.updatedAt : new Date().toISOString(),
      },
      priceSortAmount: formatProductPriceSortAmount(node),
    }));
    const products = productEntries.map((entry) => entry.product);
    const comparisonReady = buildComparisonReady(
      products,
      productEntries.map((entry) => entry.priceSortAmount),
    );

    const parsedResponse = parseShopifyProductsResponse({
      ok: true,
      text: "",
      products,
      comparisonReady,
      hasMore: response.data?.products?.pageInfo?.hasNextPage === true,
      asOf: new Date().toISOString(),
    });
    if (!parsedResponse.ok) {
      throw new Error(parsedResponse.error);
    }

    return {
      ...parsedResponse.value,
      text: formatProductsText(parsedResponse.value),
    };
  } catch (error) {
    throw new Error(toSafeErrorMessage(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function executeMetricsRequest(
  args: ShopifyMetricsRequest,
  pluginConfig: unknown,
): Promise<ShopifyMetricsResponse> {
  const config = parseDomainConfig(pluginConfig);
  const snapshots = await loadLatestSnapshots(config.storeDomain);

  if (!snapshots) {
    const fallbackAsOf = new Date().toISOString();
    const parsed = parseShopifyMetricsResponse({
      ok: false,
      text: "Metrics are unavailable until fresh snapshots exist. Run a sync and try again.",
      mode: args.mode ?? "overview",
      asOf: fallbackAsOf,
      latestDate: fallbackAsOf.slice(0, 10),
      windowDays: args.windowDays ?? 7,
      compareDays: args.compareDays ?? 7,
      current: {
        startDate: fallbackAsOf.slice(0, 10),
        endDate: fallbackAsOf.slice(0, 10),
        revenueAmount: 0,
        orders: 0,
        aovAmount: 0,
        currencyCode: "",
      },
      topProducts: [],
      warnings: ["Run a sync to generate snapshots first."],
    });
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    return parsed.value;
  }

  const dailyKpis = safeArray(snapshots.dailyKpis).sort((a, b) => a.date.localeCompare(b.date));
  const topProducts = safeArray(snapshots.topProducts);
  const latestDate =
    dailyKpis.length > 0
      ? dailyKpis[dailyKpis.length - 1]!.date
      : snapshots.meta?.asOf?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
  const windowDays = args.windowDays ?? 7;
  const compareDays = args.compareDays ?? windowDays;
  const topN = args.topN ?? 5;
  const currentStartDate = addDaysIsoDate(latestDate, -(windowDays - 1));
  const priorEndDate = addDaysIsoDate(currentStartDate, -1);
  const priorStartDate = addDaysIsoDate(priorEndDate, -(compareDays - 1));
  const currencyCode =
    pickKpiForDate(dailyKpis, latestDate)?.currencyCode ||
    dailyKpis.find((entry) => typeof entry.currencyCode === "string" && entry.currencyCode.trim())?.currencyCode ||
    "";

  const current = buildMetricsWindowSummary(dailyKpis, currentStartDate, latestDate, currencyCode);
  const prior = buildMetricsWindowSummary(dailyKpis, priorStartDate, priorEndDate, currencyCode);
  const warnings: string[] = [];

  if (dailyKpis.length < windowDays) {
    warnings.push(`Current snapshot contains only ${dailyKpis.length} day(s) of KPI data.`);
  }
  if (prior.orders === 0 && prior.revenueAmount === 0) {
    warnings.push("Prior comparison window has little or no data.");
  }
  if (topProducts.length === 0) {
    warnings.push("Top-product movement is empty in the latest snapshot.");
  }

  const responseTopProducts: ShopifyMetricsTopProduct[] = topProducts.slice(0, topN).map((product) => ({
    productId: product.productId,
    title: product.title,
    unitsSold: product.unitsSold,
    revenueAmount: product.revenueAmount,
    currencyCode: product.currencyCode,
  }));

  const parsed = parseShopifyMetricsResponse({
    ok: true,
    text: "",
    mode: args.mode ?? "overview",
    asOf: snapshots.meta?.asOf ?? new Date().toISOString(),
    latestDate,
    windowDays,
    compareDays,
    current,
    prior,
    topProducts: responseTopProducts,
    ...(warnings.length > 0 ? { warnings } : {}),
  });
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  return {
    ...parsed.value,
    text: formatMetricsText(parsed.value),
  };
}

export async function executeChangesRequest(
  args: ShopifyChangesRequest,
  pluginConfig: unknown,
): Promise<ShopifyChangesResponse> {
  const config = parseDomainConfig(pluginConfig);
  const snapshots = await loadLatestSnapshots(config.storeDomain);
  if (!snapshots) {
    const fallbackAsOf = new Date().toISOString();
    const parsed = parseShopifyChangesResponse({
      ok: false,
      text: "Change tracking is unavailable until fresh snapshots exist. Run a sync and try again.",
      focus: args.focus ?? "overview",
      asOf: fallbackAsOf,
      currentDate: fallbackAsOf.slice(0, 10),
      newIssueTitles: [],
      resolvedIssueTitles: [],
      warnings: ["Run a sync to generate snapshots first."],
    });
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    return parsed.value;
  }

  const dailyKpis = safeArray(snapshots.dailyKpis).sort((a, b) => a.date.localeCompare(b.date));
  const currentDate =
    dailyKpis.length > 0
      ? dailyKpis[dailyKpis.length - 1]!.date
      : snapshots.meta?.asOf?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
  const currentKpi = dailyKpis.length > 0 ? dailyKpis[dailyKpis.length - 1]! : null;
  const previousKpi = dailyKpis.length > 1 ? dailyKpis[dailyKpis.length - 2]! : null;
  const previousSnapshots = await loadPreviousSnapshots(config.storeDomain, currentDate);
  const latestBrief = await loadLatestBriefSummary(config.storeDomain);
  const previousBrief = await loadPreviousBriefSummary(config.storeDomain);

  const currentLowStock = countInventoryState(safeArray(snapshots.inventoryWatch), (onHand) => onHand > 0 && onHand <= config.lowStockThreshold);
  const currentOutOfStock = countInventoryState(safeArray(snapshots.inventoryWatch), (onHand) => onHand <= 0);
  const previousLowStock = previousSnapshots
    ? countInventoryState(safeArray(previousSnapshots.inventoryWatch), (onHand) => onHand > 0 && onHand <= config.lowStockThreshold)
    : undefined;
  const previousOutOfStock = previousSnapshots
    ? countInventoryState(safeArray(previousSnapshots.inventoryWatch), (onHand) => onHand <= 0)
    : undefined;

  const currentIssueTitles = parseStoredIssueTitles(latestBrief);
  const previousIssueTitles = parseStoredIssueTitles(previousBrief);
  const newIssueTitles = currentIssueTitles.filter((title) => !previousIssueTitles.includes(title));
  const resolvedIssueTitles = previousIssueTitles.filter((title) => !currentIssueTitles.includes(title));

  const warnings: string[] = [];
  if (!previousKpi) {
    warnings.push("Prior daily KPI baseline is limited or missing in the latest snapshot.");
  }
  if (!previousSnapshots) {
    warnings.push("Prior inventory snapshot is not available yet.");
  }
  if (!previousBrief) {
    warnings.push("Prior brief context is not available yet.");
  }

  const parsed = parseShopifyChangesResponse({
    ok: true,
    text: "",
    focus: args.focus ?? "overview",
    asOf: snapshots.meta?.asOf ?? new Date().toISOString(),
    currentDate,
    ...(previousSnapshots?.meta?.asOf ? { previousDate: previousSnapshots.meta.asOf.slice(0, 10) } : {}),
    ...(currentKpi && previousKpi ? { revenueDeltaAmount: Number((currentKpi.revenueAmount - previousKpi.revenueAmount).toFixed(2)) } : {}),
    ...(currentKpi && previousKpi ? { ordersDelta: currentKpi.orders - previousKpi.orders } : {}),
    ...(previousLowStock !== undefined ? { lowStockDelta: currentLowStock - previousLowStock } : {}),
    ...(previousOutOfStock !== undefined ? { outOfStockDelta: currentOutOfStock - previousOutOfStock } : {}),
    newIssueTitles,
    resolvedIssueTitles,
    ...(warnings.length > 0 ? { warnings } : {}),
  });
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  return {
    ...parsed.value,
    text: formatChangesText(parsed.value),
  };
}

async function loadLatestSnapshots(storeDomain: string): Promise<SnapshotsContainer | null> {
  const layout = await ensureStorageLayout(storeDomain.toLowerCase());
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);
  const read = await readJsonFile<SnapshotsContainer | null>(snapshotLatestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  return read.exists ? read.value : null;
}

async function loadPreviousSnapshots(storeDomain: string, currentDate: string): Promise<SnapshotsContainer | null> {
  const layout = await ensureStorageLayout(storeDomain.toLowerCase());
  const files = await readdir(layout.snapshotsDir).catch(() => [] as string[]);
  const previousSnapshotFile = files
    .filter((file) => /^snapshot-\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .sort()
    .reverse()
    .find((file) => file.slice("snapshot-".length, "snapshot-".length + 10) < currentDate);

  if (!previousSnapshotFile) {
    return null;
  }

  const previousSnapshotPath = path.join(layout.snapshotsDir, previousSnapshotFile);
  const read = await readJsonFile<SnapshotsContainer | null>(previousSnapshotPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  return read.exists ? read.value : null;
}

async function loadLatestBriefSummary(storeDomain: string): Promise<StoredBriefSummary | null> {
  const layout = await ensureStorageLayout(storeDomain.toLowerCase());
  const briefLatestPath = path.join(layout.baseDir, BRIEF_LATEST_FILENAME);
  const read = await readJsonFile<StoredBriefSummary | null>(briefLatestPath, null).catch(() => ({
    value: null as StoredBriefSummary | null,
    exists: false,
  }));
  return read.exists ? read.value : null;
}

async function loadPreviousBriefSummary(storeDomain: string): Promise<StoredBriefSummary | null> {
  const layout = await ensureStorageLayout(storeDomain.toLowerCase());
  const briefPreviousPath = path.join(layout.baseDir, BRIEF_PREVIOUS_FILENAME);
  const read = await readJsonFile<StoredBriefSummary | null>(briefPreviousPath, null).catch(() => ({
    value: null as StoredBriefSummary | null,
    exists: false,
  }));
  return read.exists ? read.value : null;
}

function formatBriefContextText(response: ShopifyBriefContextResponse): string {
  const header = `Latest brief context from ${formatDateLabel(response.generatedAt)}`;
  const lines: string[] = [header, "", response.openingLine];

  if (response.issues.length === 0) {
    lines.push("", "No active issues were flagged in the latest brief.");
  } else {
    lines.push("", "Latest brief issues:");
    for (const [index, issue] of response.issues.entries()) {
      lines.push(
        `${index + 1}. [${formatEnumLabel(issue.severity)}] ${issue.kind} — ${issue.title}`,
        `   Evidence: ${issue.evidence}`,
        `   Recommended next action: ${issue.recommendation}`,
      );
    }
  }

  lines.push(
    "",
    "Use this as continuity context only. Refresh the relevant current facts before making a current-state claim.",
  );
  return lines.join("\n");
}

export async function executeAttentionRequest(
  args: ShopifyAttentionRequest,
  pluginConfig: unknown,
): Promise<ShopifyAttentionResponse> {
  const config = parseDomainConfig(pluginConfig);
  const snapshots = await loadLatestSnapshots(config.storeDomain);
  const warnings: string[] = [];
  const meta = (snapshots?.meta ?? null) as SnapshotMeta | null;
  const openOrders = await fetchOpenOrdersForOperator(pluginConfig, { first: 25 }).catch((error) => {
    warnings.push(`Open-order attention was unavailable: ${error instanceof Error ? error.message : String(error)}`);
    return [];
  });

  if (!snapshots) {
    const fallbackAsOf = new Date().toISOString();
    const parsed = parseShopifyAttentionResponse({
      ok: false,
      text: [
        "Operator attention is unavailable until fresh store snapshots exist.",
        "Run a sync and try again.",
        `Data as of: ${fallbackAsOf}`,
      ].join("\n"),
      openingLine: "Operator attention is unavailable right now.",
      recommendedActions: ["Run a sync to refresh the store data first."],
      issues: [],
      asOf: fallbackAsOf,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    return parsed.value;
  }

  const report = buildOperatorAttentionReport({
    dailyKpis: safeArray(snapshots.dailyKpis),
    inventoryWatch: safeArray(snapshots.inventoryWatch),
    openOrders,
    lowStockThreshold: config.lowStockThreshold,
    timezone: config.timezone,
    meta,
    warnings,
    orderAgeHours: args.orderAgeHours,
  });

  const parsed = parseShopifyAttentionResponse({
    ok: true,
    text: renderOperatorAttentionText(report),
    openingLine: report.openingLine,
    recommendedActions: report.recommendedActions,
    issues: report.issues,
    asOf: meta?.asOf ?? new Date().toISOString(),
    ...(report.warnings.length > 0 ? { warnings: report.warnings } : {}),
  });
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.value;
}

export async function executeBriefContextRequest(pluginConfig: unknown): Promise<ShopifyBriefContextResponse> {
  const config = parseDomainConfig(pluginConfig);
  const stored = await loadLatestBriefSummary(config.storeDomain);

  if (!stored || typeof stored.generatedAt !== "string" || !stored.generatedAt.trim()) {
    const fallbackGeneratedAt = new Date().toISOString();
    const parsed = parseShopifyBriefContextResponse({
      ok: false,
      text: [
        "Latest brief context is unavailable right now.",
        "Run a refresh or wait for the next brief, then try again.",
      ].join("\n"),
      generatedAt: fallbackGeneratedAt,
      openingLine: "Latest brief context is unavailable right now.",
      issueCount: 0,
      issues: [],
    });
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    return parsed.value;
  }

  const rawIssues = Array.isArray(stored.issues) ? stored.issues : [];
  const issues = rawIssues
    .map((issue) =>
      parseShopifyBriefContextResponse({
        ok: true,
        text: "",
        generatedAt: String(stored.generatedAt),
        openingLine:
          typeof stored.openingLine === "string" && stored.openingLine.trim()
            ? stored.openingLine.trim()
            : "Latest brief context loaded.",
        issueCount: 1,
        issues: [issue],
      }),
    )
    .filter((parsed): parsed is { ok: true; value: ShopifyBriefContextResponse } => parsed.ok)
    .map((parsed) => parsed.value.issues[0]!);

  const parsed = parseShopifyBriefContextResponse({
    ok: true,
    text: "",
    generatedAt: stored.generatedAt.trim(),
    openingLine:
      typeof stored.openingLine === "string" && stored.openingLine.trim()
        ? stored.openingLine.trim()
        : "Latest brief context loaded.",
    issueCount: issues.length,
    ...(typeof stored.topIssueTitle === "string" && stored.topIssueTitle.trim()
      ? { topIssueTitle: stored.topIssueTitle.trim() }
      : {}),
    issues,
  });
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  return {
    ...parsed.value,
    text: formatBriefContextText(parsed.value),
  };
}

function buildOrdersQuery(status: ShopifyOrdersRequest["status"], query?: string): string | undefined {
  const parts: string[] = [];
  if (status === "open") {
    parts.push("status:open");
  } else if (status === "closed") {
    parts.push("status:closed");
  }
  if (typeof query === "string" && query.trim()) {
    parts.push(query.trim());
  }
  return parts.length > 0 ? parts.join(" ") : undefined;
}

function formatOrdersText(response: ShopifyOrdersResponse): string {
  const header = `Orders as of ${response.asOf}`;
  if (response.orders.length === 0) {
    return `${header}\n\nNo orders found.`;
  }

  const lines = response.orders.map((order, index) => {
    const bits = [
      formatDateLabel(order.createdAt),
      order.totalPriceText,
      formatEnumLabel(order.fulfillmentStatus),
      `${order.lineItemCount} item${order.lineItemCount == 1 ? "" : "s"}`,
      order.customerFirstName ? `customer ${order.customerFirstName}` : "customer unavailable",
    ];
    const baseLine = `${index + 1}. ${order.name} — ${bits.join(" — ")}`;
    if (Array.isArray(order.lineItems) && order.lineItems.length > 0) {
      return `${baseLine}\n   Items: ${order.lineItems.join(", ")}`;
    }
    return baseLine;
  });

  if (response.hasMore) {
    lines.push("More orders are available. Ask for a narrower status if needed.");
  }

  return [header, "", ...lines].join("\n");
}

function classifyInventoryState(onHand: number, lowStockThreshold: number): "out_of_stock" | "low_stock" | "in_stock" {
  if (onHand <= 0) {
    return "out_of_stock";
  }
  if (onHand <= lowStockThreshold) {
    return "low_stock";
  }
  return "in_stock";
}

function formatInventoryStateLabel(state: ShopifyInventoryResponse["items"][number]["state"]): string {
  if (state === "out_of_stock") {
    return "Out of stock";
  }
  if (state === "low_stock") {
    return "Low stock";
  }
  return "In stock";
}

function formatInventoryText(response: ShopifyInventoryResponse): string {
  const modeLabel = response.mode === "query" ? "Inventory lookup" : "Inventory watch";
  const header = `${modeLabel} as of ${response.asOf}`;
  if (response.items.length === 0) {
    return `${header}\n\nNo inventory matches found.`;
  }

  const lines = response.items.map((item, index) => {
    const variantLabel =
      typeof item.variantTitle === "string" && item.variantTitle.trim() && item.variantTitle.trim() !== "Default Title"
        ? ` — ${item.variantTitle.trim()}`
        : "";
    return `${index + 1}. ${item.productTitle}${variantLabel} — ${formatInventoryStateLabel(item.state)} — ${item.onHand} on hand`;
  });

  if (response.hasMore) {
    lines.push("More inventory matches are available. Narrow the query to refine the list.");
  }

  return [header, "", ...lines].join("\n");
}

function formatSearchText(response: ShopifySearchResponse): string {
  const header = `Store search for "${response.query}" as of ${response.asOf}`;
  const lines: string[] = [header, ""];

  if (response.products.length > 0) {
    lines.push("Products:");
    for (const product of response.products) {
      lines.push(`- ${product.title} — ${formatEnumLabel(product.status)} — ${product.priceText}`);
    }
    lines.push("");
  }

  if (response.orders.length > 0) {
    lines.push("Orders:");
    for (const order of response.orders) {
      lines.push(
        `- ${order.name} — ${formatDateLabel(order.createdAt)} — ${order.totalPriceText} — ${formatEnumLabel(order.fulfillmentStatus)}${
          order.customerFirstName ? ` — customer ${order.customerFirstName}` : ""
        }`,
      );
    }
    lines.push("");
  }

  if (response.inventory.length > 0) {
    lines.push("Inventory:");
    for (const item of response.inventory) {
      lines.push(
        `- ${item.productTitle}${item.variantTitle ? ` — ${item.variantTitle}` : ""} — ${formatInventoryStateLabel(item.state)} — ${item.onHand} on hand`,
      );
    }
    lines.push("");
  }

  if (response.products.length === 0 && response.orders.length === 0 && response.inventory.length === 0) {
    lines.push("No matching products, orders, or inventory rows were found.");
  } else {
    lines.push(`Searched: ${response.searched.join(", ")}`);
  }

  return lines.join("\n").trimEnd();
}

export async function executeOrdersRequest(
  args: ShopifyOrdersRequest,
  pluginConfig: unknown,
): Promise<ShopifyOrdersResponse> {
  const config = parseDomainConfig(pluginConfig);
  const { value: token } = await resolveSecretRef(config.adminApiToken as never);
  const client = createShopifyClient({
    storeDomain: config.storeDomain,
    adminApiVersion: config.adminApiVersion,
    token,
  });

  try {
    const response = await client.request<OrdersQueryResponse>(QUERY_ORDERS, {
      first: args.first ?? 10,
      ...(buildOrdersQuery(args.status, args.query) ? { query: buildOrdersQuery(args.status, args.query) } : {}),
    });

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(`GraphQL errors: ${response.errors.map((entry) => entry.message).join(", ")}`);
    }

    const orders = (response.data?.orders?.nodes ?? []).map((node) => ({
      name: typeof node.name === "string" && node.name.trim() ? node.name.trim() : "(unnumbered order)",
      createdAt: typeof node.createdAt === "string" && node.createdAt.trim() ? node.createdAt : new Date().toISOString(),
      totalPriceText: formatMoney(
        Number.parseFloat(node.currentTotalPriceSet?.shopMoney?.amount ?? ""),
        node.currentTotalPriceSet?.shopMoney?.currencyCode ?? "",
      ),
      ...(typeof node.customer?.firstName === "string" && node.customer.firstName.trim()
        ? { customerFirstName: node.customer.firstName.trim() }
        : {}),
      fulfillmentStatus:
        typeof node.displayFulfillmentStatus === "string" ? node.displayFulfillmentStatus : "UNFULFILLED",
      lineItemCount:
        typeof node.subtotalLineItemsQuantity === "number" && Number.isFinite(node.subtotalLineItemsQuantity)
          ? Math.max(0, Math.floor(node.subtotalLineItemsQuantity))
          : 0,
      ...(Array.isArray(node.lineItems?.nodes) && node.lineItems.nodes.length > 0
        ? {
            lineItems: node.lineItems.nodes
              .map((lineItem) => {
                const title =
                  typeof lineItem?.title === "string" && lineItem.title.trim()
                    ? lineItem.title.trim()
                    : "(untitled item)";
                const quantity =
                  typeof lineItem?.quantity === "number" && Number.isFinite(lineItem.quantity)
                    ? Math.max(0, Math.floor(lineItem.quantity))
                    : 0;
                const variantTitle =
                  typeof lineItem?.variantTitle === "string" && lineItem.variantTitle.trim()
                    ? lineItem.variantTitle.trim()
                    : "";
                return `${title}${variantTitle && variantTitle !== "Default Title" ? ` (${variantTitle})` : ""} x${quantity}`;
              })
              .slice(0, 5),
          }
        : {}),
    }));

    const parsedResponse = parseShopifyOrdersResponse({
      ok: true,
      text: "",
      orders,
      hasMore: response.data?.orders?.pageInfo?.hasNextPage === true,
      asOf: new Date().toISOString(),
    });
    if (!parsedResponse.ok) {
      throw new Error(parsedResponse.error);
    }

    return {
      ...parsedResponse.value,
      text: formatOrdersText(parsedResponse.value),
    };
  } catch (error) {
    throw new Error(toSafeErrorMessage(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function executeInventoryRequest(
  args: ShopifyInventoryRequest,
  pluginConfig: unknown,
): Promise<ShopifyInventoryResponse> {
  const config = parseDomainConfig(pluginConfig);

  if (!args.query) {
    const snapshots = await loadLatestSnapshots(config.storeDomain);
    const inventoryWatch = safeArray(snapshots?.inventoryWatch)
      .filter((entry) => typeof entry?.onHand === "number" && Number.isFinite(entry.onHand))
      .sort((a, b) => {
        const byQty = a.onHand - b.onHand;
        if (byQty !== 0) return byQty;
        return `${a.productTitle} ${a.variantTitle}`.localeCompare(`${b.productTitle} ${b.variantTitle}`);
      });

    const first = args.first ?? 10;
    const items = inventoryWatch.slice(0, first).map((entry) => ({
      productTitle: entry.productTitle,
      ...(entry.variantTitle && entry.variantTitle.trim() && entry.variantTitle.trim() !== "Default Title"
        ? { variantTitle: entry.variantTitle.trim() }
        : {}),
      onHand: entry.onHand,
      state: classifyInventoryState(entry.onHand, config.lowStockThreshold),
      updatedAt: entry.updatedAt,
    }));

    const parsedResponse = parseShopifyInventoryResponse({
      ok: true,
      text: "",
      items,
      hasMore: inventoryWatch.length > first,
      asOf: snapshots?.meta?.asOf ?? new Date().toISOString(),
      mode: "watch",
    });
    if (!parsedResponse.ok) {
      throw new Error(parsedResponse.error);
    }

    return {
      ...parsedResponse.value,
      text: formatInventoryText(parsedResponse.value),
    };
  }

  const { value: token } = await resolveSecretRef(config.adminApiToken as never);
  const client = createShopifyClient({
    storeDomain: config.storeDomain,
    adminApiVersion: config.adminApiVersion,
    token,
  });

  try {
    const response = await client.request<InventoryQueryResponse>(QUERY_INVENTORY, {
      first: args.first ?? 10,
      query: args.query,
    });

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(`GraphQL errors: ${response.errors.map((entry) => entry.message).join(", ")}`);
    }

    const items = (response.data?.products?.nodes ?? [])
      .flatMap((product) =>
        (product.variants?.nodes ?? []).map((variant) => {
          const onHand =
            typeof variant.inventoryQuantity === "number" && Number.isFinite(variant.inventoryQuantity)
              ? Math.floor(variant.inventoryQuantity)
              : 0;
          return {
            productTitle:
              typeof product.title === "string" && product.title.trim() ? product.title.trim() : "(untitled product)",
            ...(typeof variant.title === "string" &&
            variant.title.trim() &&
            variant.title.trim() !== "Default Title"
              ? { variantTitle: variant.title.trim() }
              : {}),
            onHand,
            state: classifyInventoryState(onHand, config.lowStockThreshold),
            updatedAt:
              typeof product.updatedAt === "string" && product.updatedAt.trim()
                ? product.updatedAt.trim()
                : new Date().toISOString(),
          };
        }),
      )
      .sort((a, b) => a.onHand - b.onHand)
      .slice(0, args.first ?? 10);

    const parsedResponse = parseShopifyInventoryResponse({
      ok: true,
      text: "",
      items,
      hasMore: response.data?.products?.pageInfo?.hasNextPage === true,
      asOf: new Date().toISOString(),
      mode: "query",
    });
    if (!parsedResponse.ok) {
      throw new Error(parsedResponse.error);
    }

    return {
      ...parsedResponse.value,
      text: formatInventoryText(parsedResponse.value),
    };
  } catch (error) {
    throw new Error(toSafeErrorMessage(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function executeSearchRequest(
  args: ShopifySearchRequest,
  pluginConfig: unknown,
): Promise<ShopifySearchResponse> {
  const searched = args.resources && args.resources.length > 0 ? args.resources : ["products", "orders", "inventory"];
  const first = args.first ?? 3;

  const [products, orders, inventory] = await Promise.all([
    searched.includes("products")
      ? executeProductsRequest({ first, query: args.query }, pluginConfig)
      : Promise.resolve<ShopifyProductsResponse>({
          ok: true,
          text: "",
          products: [],
          comparisonReady: buildComparisonReady([], []),
          hasMore: false,
          asOf: new Date().toISOString(),
        }),
    searched.includes("orders")
      ? executeOrdersRequest({ first, query: args.query, status: "any" }, pluginConfig)
      : Promise.resolve<ShopifyOrdersResponse>({
          ok: true,
          text: "",
          orders: [],
          hasMore: false,
          asOf: new Date().toISOString(),
        }),
    searched.includes("inventory")
      ? executeInventoryRequest({ first, query: args.query }, pluginConfig)
      : Promise.resolve<ShopifyInventoryResponse>({
          ok: true,
          text: "",
          items: [],
          hasMore: false,
          asOf: new Date().toISOString(),
          mode: "query",
        }),
  ]);

  const asOf = new Date().toISOString();
  const parsedResponse = parseShopifySearchResponse({
    ok: true,
    text: "",
    query: args.query,
    searched,
    products: products.products.map((product) => ({
      title: product.title,
      status: product.status,
      priceText: product.priceText,
    })),
    orders: orders.orders.map((order) => ({
      name: order.name,
      createdAt: order.createdAt,
      totalPriceText: order.totalPriceText,
      fulfillmentStatus: order.fulfillmentStatus,
      ...(order.customerFirstName ? { customerFirstName: order.customerFirstName } : {}),
    })),
    inventory: inventory.items.map((item) => ({
      productTitle: item.productTitle,
      ...(item.variantTitle ? { variantTitle: item.variantTitle } : {}),
      onHand: item.onHand,
      state: item.state,
    })),
    asOf,
  });
  if (!parsedResponse.ok) {
    throw new Error(parsedResponse.error);
  }

  return {
    ...parsedResponse.value,
    text: formatSearchText(parsedResponse.value),
  };
}

export async function executeGetRequest(args: ShopifyGetRequest, pluginConfig: unknown): Promise<ShopifyGetResponse> {
  const requestedResource = args.resource ?? "auto";
  const first = args.first ?? 5;
  const query = args.query.trim();
  const asOf = new Date().toISOString();
  const warnings: string[] = [];

  const finalize = (resolvedResource: ShopifyGetResolvedResource, text: string): ShopifyGetResponse => {
    const parsed = parseShopifyGetResponse({
      ok: true,
      text,
      query,
      requestedResource,
      resolvedResource,
      asOf,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    return parsed.value;
  };

  if (requestedResource === "order" || (requestedResource === "auto" && isOrderLookupQuery(query))) {
    const orders = await executeOrdersRequest(
      {
        first: Math.min(first, 5),
        status: "any",
        query: buildOrderLookupQuery(query),
      },
      pluginConfig,
    );
    return finalize(orders.orders.length > 0 ? "order" : "none", formatOrderDetailText(query, orders));
  }

  if (requestedResource === "inventory") {
    const inventory = await executeInventoryRequest({ first, query }, pluginConfig);
    return finalize(inventory.items.length > 0 ? "inventory" : "none", formatInventoryDetailText(query, inventory));
  }

  if (requestedResource === "product") {
    const products = await executeProductsRequest({ first: Math.min(first, 5), query }, pluginConfig);
    const inventory =
      products.products.length === 1 ? await executeInventoryRequest({ first: 10, query: products.products[0]!.title }, pluginConfig) : null;
    return finalize(products.products.length > 0 ? "product" : "none", formatProductDetailText(query, products, inventory));
  }

  const products = await executeProductsRequest({ first: Math.min(first, 5), query }, pluginConfig);
  if (products.products.length > 0) {
    const inventory =
      products.products.length === 1 ? await executeInventoryRequest({ first: 10, query: products.products[0]!.title }, pluginConfig) : null;
    return finalize("product", formatProductDetailText(query, products, inventory));
  }

  const inventory = await executeInventoryRequest({ first, query }, pluginConfig);
  if (inventory.items.length > 0) {
    return finalize("inventory", formatInventoryDetailText(query, inventory));
  }

  const orders = await executeOrdersRequest({ first: Math.min(first, 5), status: "any", query }, pluginConfig);
  if (orders.orders.length > 0) {
    warnings.push("Matched an order through the broad detail path.");
    return finalize("order", formatOrderDetailText(query, orders));
  }

  return finalize(
    "none",
    `I couldn't find a matching order, product, or inventory row for "${query}". Try a narrower product name or exact order number.`,
  );
}

export function createDomainShopifyServer(options: {
  loadPluginConfig: PluginConfigLoader;
  executeStatus: StatusExecutor;
  executeProducts: ProductsExecutor;
  executeAttention: AttentionExecutor;
  executeBriefContext: BriefContextExecutor;
  executeChanges?: ChangesExecutor;
  executeGet?: GetExecutor;
  executeOrders: OrdersExecutor;
  executeInventory: InventoryExecutor;
  executeMetrics?: MetricsExecutor;
  executeSearch?: SearchExecutor;
}) {
  const executeChanges =
    options.executeChanges ??
    (async () => {
      throw new Error("shopify.changes is not configured");
    });
  const executeMetrics =
    options.executeMetrics ??
    (async () => {
      throw new Error("shopify.metrics is not configured");
    });
  const executeGet =
    options.executeGet ??
    (async () => {
      throw new Error("shopify.get is not configured");
    });
  const executeSearch =
    options.executeSearch ??
    (async () => {
      throw new Error("shopify.search is not configured");
    });
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/healthz") {
        writeJson(res, 200, { ok: true });
        return;
      }

      if (
        req.method !== "POST" ||
        (req.url !== "/v1/shopify/status" &&
          req.url !== "/v1/shopify/attention" &&
          req.url !== "/v1/shopify/brief-context" &&
          req.url !== "/v1/shopify/changes" &&
          req.url !== "/v1/shopify/get" &&
          req.url !== "/v1/shopify/products" &&
          req.url !== "/v1/shopify/metrics" &&
          req.url !== "/v1/shopify/orders" &&
          req.url !== "/v1/shopify/inventory" &&
          req.url !== "/v1/shopify/search")
      ) {
        writeJson(res, 404, { ok: false, error: "Not found" });
        return;
      }

      const body = await readJsonBody(req);
      const parsed =
        req.url === "/v1/shopify/search"
          ? parseShopifySearchRequest(body)
          : req.url === "/v1/shopify/get"
          ? parseShopifyGetRequest(body)
          : req.url === "/v1/shopify/changes"
          ? parseShopifyChangesRequest(body)
          : req.url === "/v1/shopify/metrics"
          ? parseShopifyMetricsRequest(body)
          : req.url === "/v1/shopify/inventory"
          ? parseShopifyInventoryRequest(body)
          : req.url === "/v1/shopify/orders"
          ? parseShopifyOrdersRequest(body)
          : req.url === "/v1/shopify/brief-context"
          ? parseShopifyBriefContextRequest(body)
          : req.url === "/v1/shopify/attention"
          ? parseShopifyAttentionRequest(body)
          : req.url === "/v1/shopify/products"
          ? parseShopifyProductsRequest(body)
          : parseShopifyStatusRequest(body);
      if (!parsed.ok) {
        writeJson(res, 400, { ok: false, error: parsed.error });
        return;
      }

      const pluginConfig = await options.loadPluginConfig();
      const response =
        req.url === "/v1/shopify/search"
          ? await executeSearch(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/get"
          ? await executeGet(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/changes"
          ? await executeChanges(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/metrics"
          ? await executeMetrics(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/inventory"
          ? await options.executeInventory(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/orders"
          ? await options.executeOrders(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/brief-context"
          ? await options.executeBriefContext(pluginConfig)
          : req.url === "/v1/shopify/attention"
          ? await options.executeAttention(parsed.value, pluginConfig)
          : req.url === "/v1/shopify/products"
          ? await options.executeProducts(parsed.value, pluginConfig)
          : await options.executeStatus(parsed.value, pluginConfig);
      writeJson(res, 200, response);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      writeJson(res, 500, { ok: false, error: message });
    }
  });
}

async function main() {
  const configPath = process.env.SHOPIFY_ASSISTANT_CONFIG_PATH;
  if (!configPath) {
    throw new Error("SHOPIFY_ASSISTANT_CONFIG_PATH is required");
  }

  const host = process.env.SHOPIFY_DOMAIN_SERVICE_HOST?.trim() || DEFAULT_HOST;
  const port = Number.parseInt(process.env.SHOPIFY_DOMAIN_SERVICE_PORT ?? "", 10);
  const bindPort = Number.isFinite(port) ? port : DEFAULT_PORT;

  const server = createDomainShopifyServer({
    loadPluginConfig: () => loadPluginConfigFromFile(configPath),
    executeStatus: executeStatusRequest,
    executeProducts: executeProductsRequest,
    executeAttention: executeAttentionRequest,
    executeBriefContext: executeBriefContextRequest,
    executeChanges: executeChangesRequest,
    executeGet: executeGetRequest,
    executeOrders: executeOrdersRequest,
    executeInventory: executeInventoryRequest,
    executeMetrics: executeMetricsRequest,
    executeSearch: executeSearchRequest,
  });

  server.listen(bindPort, host, () => {
    console.log(`shopify-domain-service listening on http://${host}:${bindPort}`);
  });
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exitCode = 1;
  });
}
