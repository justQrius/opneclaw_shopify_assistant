import * as path from "node:path";
import type { SecretRef } from "openclaw/plugin-sdk";
import { createAuditLogger, sanitizeError } from "./audit.js";
import {
  createShopifyClient,
  ShopifyClientError,
  type GraphQLResponse,
  type ShopifyClient,
} from "./client.js";
import { resolveSecretRef } from "./secrets.js";
import {
  pruneSnapshots as pruneDailyKpis,
  type DailyKpiSnapshot,
  type InventoryWatchSnapshot,
  type SnapshotMeta,
  type SnapshotsContainer,
  type TopProductSnapshot,
  validateNoPII,
} from "./snapshots.js";
import { ensureStorageLayout, readJsonFile, withLock, writeJsonFile } from "./storage.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type SyncNowArgs = {
  triggeredBy?: "manual" | "cron" | "webhook";
};

type SyncNowDetails = {
  ok: boolean;
  storeDomain?: string;
  apiVersion?: string;
  staleBefore?: boolean;
  mvpLimitExceeded?: boolean;
  warnings?: string[];
  ordersConsidered?: number;
  productsConsidered?: number;
  meta?: SnapshotMeta;
  throttle?: { maximumAvailable: number; currentlyAvailable: number; restoreRate: number } | null;
  error?: string;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: SecretRef;
  timezone: string;
  refresh?: { everyHours?: number };
};

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const DEFAULT_REFRESH_EVERY_HOURS = 6;

const MVP_MAX_ORDERS_PER_DAY = 500;
const MVP_MAX_DISTINCT_PRODUCTS = 100;
const ORDERS_WINDOW_DAYS = 14;

const META_FILENAME = "meta.json";
const SNAPSHOT_LATEST_FILENAME = "latest.json";

function toSafeErrorMessage(err: unknown): string {
  return sanitizeError(err) ?? (err instanceof Error ? err.message : "Unknown error");
}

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
  | { ok: true; config: ShopifyAssistantConfig; apiVersion: string; refreshEveryHours: number }
  | { ok: false; error: string; apiVersion: string } {
  const apiVersion = (() => {
    if (!raw || typeof raw !== "object") return DEFAULT_ADMIN_API_VERSION;
    const v = (raw as { adminApiVersion?: unknown }).adminApiVersion;
    return typeof v === "string" && v.trim() !== "" ? v : DEFAULT_ADMIN_API_VERSION;
  })();

  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Config must be an object", apiVersion };
  }

  const c = raw as Partial<ShopifyAssistantConfig>;
  if (!c.storeDomain || typeof c.storeDomain !== "string") {
    return { ok: false, error: "storeDomain is required", apiVersion };
  }
  if (!c.storeDomain.endsWith(".myshopify.com")) {
    return { ok: false, error: "storeDomain must end with .myshopify.com", apiVersion };
  }
  if (!c.timezone || typeof c.timezone !== "string") {
    return { ok: false, error: "timezone is required", apiVersion };
  }
  if (!isValidTimezone(c.timezone)) {
    return { ok: false, error: `Invalid IANA timezone: ${c.timezone}`, apiVersion };
  }
  if (!c.adminApiToken || typeof c.adminApiToken !== "object") {
    return { ok: false, error: "adminApiToken is required", apiVersion };
  }

  const refreshEveryHours = (() => {
    const v = c.refresh?.everyHours;
    if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_REFRESH_EVERY_HOURS;
    if (v < 1 || v > 24) return DEFAULT_REFRESH_EVERY_HOURS;
    return Math.floor(v);
  })();

  return {
    ok: true,
    apiVersion,
    refreshEveryHours,
    config: {
      storeDomain: c.storeDomain,
      adminApiVersion: apiVersion,
      adminApiToken: c.adminApiToken,
      timezone: c.timezone,
      refresh: { everyHours: refreshEveryHours },
    },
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

function parseMoneyAmount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function isMetaStale(meta: SnapshotMeta | null, refreshEveryHours: number, nowMs: number): boolean {
  if (!meta?.asOf) return true;
  const asOfMs = Date.parse(meta.asOf);
  if (!Number.isFinite(asOfMs)) return true;
  return nowMs - asOfMs > refreshEveryHours * 2 * 60 * 60 * 1000;
}

const QUERY_TEST_CONNECTION = `
query ShopifyAssistant_TestConnection {
  shop { id name myshopifyDomain }
}
`;

const QUERY_ORDERS_14D = `
query ShopifyAssistant_Orders14d($first: Int!, $after: String, $query: String!) {
  orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id
      createdAt
      currentTotalPriceSet { shopMoney { amount currencyCode } }
      lineItems(first: 100) {
        nodes {
          quantity
          title
          product { id title }
        }
      }
    }
  }
}
`;

const QUERY_PRODUCTS_BY_ID = `
query ShopifyAssistant_ProductsById($ids: [ID!]!) {
  nodes(ids: $ids) {
    __typename
    ... on Product {
      id
      title
      variants(first: 50) {
        nodes { id title inventoryQuantity }
      }
    }
  }
}
`;

type Orders14dResponse = {
  orders?: {
    pageInfo?: { hasNextPage: boolean; endCursor: string | null };
    nodes?: Array<{
      id: string;
      createdAt: string;
      currentTotalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
      lineItems?: {
        nodes?: Array<{
          quantity?: number;
          title?: string;
          product?: { id: string; title?: string } | null;
        }>;
      };
    }>;
  };
};

type ProductsByIdResponse = {
  nodes?: Array<
    | null
    | {
        __typename?: string;
        id?: string;
        title?: string;
        variants?: { nodes?: Array<{ id: string; title?: string; inventoryQuantity?: number | null }> };
      }
  >;
};

async function fetchOrders14d(client: ShopifyClient, sinceIso: string) {
  const query = `created_at:>=${sinceIso}`;
  const orders: NonNullable<NonNullable<Orders14dResponse["orders"]>["nodes"]> = [];

  let after: string | null = null;
  // Hard stop to avoid accidental unbounded pagination.
  const maxPages = 200;

  for (let page = 0; page < maxPages; page++) {
    const resp: GraphQLResponse<Orders14dResponse> = await client.request<Orders14dResponse>(
      QUERY_ORDERS_14D,
      {
      first: 100,
      after,
      query,
      }
    );

    if (resp.errors && resp.errors.length > 0) {
      throw new ShopifyClientError(
        `GraphQL errors: ${resp.errors
          .map((e: { message?: unknown }) => String(e.message ?? "Unknown error"))
          .join(", ")}`
      );
    }

    const nodes = resp.data?.orders?.nodes ?? [];
    orders.push(...nodes);

    const pageInfo = resp.data?.orders?.pageInfo;
    if (!pageInfo?.hasNextPage || !pageInfo.endCursor) break;
    after = pageInfo.endCursor;
  }

  return orders;
}

async function fetchInventoryForProducts(client: ShopifyClient, productIds: string[]) {
  const resp = await client.request<ProductsByIdResponse>(QUERY_PRODUCTS_BY_ID, { ids: productIds });
  if (resp.errors && resp.errors.length > 0) {
    throw new ShopifyClientError(
      `GraphQL errors: ${resp.errors
        .map((e: { message?: unknown }) => String(e.message ?? "Unknown error"))
        .join(", ")}`
    );
  }

  return resp.data?.nodes ?? [];
}

export async function syncNow(args: SyncNowArgs = {}, context?: ToolContext) {
  const startedAt = Date.now();
  const nowIso = new Date().toISOString();

  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    const details: SyncNowDetails = { ok: false, apiVersion: parsed.apiVersion, error: parsed.error };
    return {
      content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }],
      details,
    };
  }

  const { config, refreshEveryHours } = parsed;
  const storeKey = config.storeDomain.toLowerCase();
  const triggeredBy = args.triggeredBy ?? "manual";

  const layout = await ensureStorageLayout(storeKey);
  const metaPath = path.join(layout.baseDir, META_FILENAME);
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);
  const audit = createAuditLogger(layout, storeKey);

  return withLock(metaPath, async () => {
    const warnings: string[] = [];
    const priorMetaRead = await readJsonFile<SnapshotMeta | null>(metaPath, null).catch(() => ({
      value: null as SnapshotMeta | null,
      exists: false,
    }));
    const staleBefore = isMetaStale(priorMetaRead.value, refreshEveryHours, Date.now());

    let token: string | undefined;
    let client: ShopifyClient | null = null;

    let ok = false;
    let mvpLimitExceeded = false;
    let ordersConsidered = 0;
    let productsConsidered = 0;
    let meta: SnapshotMeta | undefined;

    try {
      ({ value: token } = await resolveSecretRef(config.adminApiToken));
      client = createShopifyClient({
        storeDomain: config.storeDomain,
        adminApiVersion: config.adminApiVersion ?? DEFAULT_ADMIN_API_VERSION,
        token,
      });

      const test = await client.request<unknown>(QUERY_TEST_CONNECTION);
      if (test.errors && test.errors.length > 0) {
        throw new ShopifyClientError(
          `GraphQL errors: ${test.errors
            .map((e: { message?: unknown }) => String(e.message ?? "Unknown error"))
            .join(", ")}`
        );
      }

      const since = new Date(Date.now() - ORDERS_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const orders = await fetchOrders14d(client, since);

      const daily = new Map<string, { revenue: number; currency: string; orders: number }>();
      const ordersPerDay = new Map<string, number>();
      const productAgg = new Map<string, { title: string; unitsSold: number; revenueAmount: number; currency: string }>();
      const soldProductIds = new Set<string>();

      for (const order of orders) {
        const createdAt = new Date(order.createdAt);
        const dayKey = formatDateInTimeZone(createdAt, config.timezone);

        const dayCount = ordersPerDay.get(dayKey) ?? 0;
        if (dayCount >= MVP_MAX_ORDERS_PER_DAY) {
          mvpLimitExceeded = true;
          if (!warnings.includes("MVP order/day limit exceeded; partial results")) {
            warnings.push("MVP order/day limit exceeded; partial results");
          }
          continue;
        }
        ordersPerDay.set(dayKey, dayCount + 1);

        const amountStr = order.currentTotalPriceSet?.shopMoney?.amount;
        const currency = order.currentTotalPriceSet?.shopMoney?.currencyCode ?? "";
        const orderRevenue = parseMoneyAmount(amountStr);

        const d = daily.get(dayKey) ?? { revenue: 0, currency: currency || "", orders: 0 };
        d.revenue += orderRevenue;
        d.orders += 1;
        if (!d.currency && currency) d.currency = currency;
        daily.set(dayKey, d);
        ordersConsidered++;

        const lineItems = order.lineItems?.nodes ?? [];
        const itemsWithProduct = lineItems
          .map((li) => ({
            qty: typeof li.quantity === "number" && Number.isFinite(li.quantity) ? li.quantity : 0,
            productId: li.product?.id ?? null,
            productTitle: li.product?.title ?? li.title ?? "(unknown)",
          }))
          .filter((x) => x.qty > 0 && typeof x.productId === "string" && x.productId.trim() !== "");

        const totalUnits = itemsWithProduct.reduce((sum, li) => sum + li.qty, 0);

        for (const li of itemsWithProduct) {
          const productId = li.productId as string;
          const isNewProduct = !soldProductIds.has(productId);
          if (isNewProduct && soldProductIds.size >= MVP_MAX_DISTINCT_PRODUCTS) {
            mvpLimitExceeded = true;
            if (!warnings.includes("MVP distinct product limit exceeded; partial results")) {
              warnings.push("MVP distinct product limit exceeded; partial results");
            }
            continue;
          }

          soldProductIds.add(productId);
          const agg = productAgg.get(productId) ?? {
            title: li.productTitle,
            unitsSold: 0,
            revenueAmount: 0,
            currency: currency || "",
          };
          agg.title = agg.title || li.productTitle;
          agg.unitsSold += li.qty;

          // MVP revenue allocation: prorate order total by units.
          if (totalUnits > 0) {
            agg.revenueAmount += orderRevenue * (li.qty / totalUnits);
          }
          if (!agg.currency && currency) agg.currency = currency;
          productAgg.set(productId, agg);
        }
      }

      const updatedAt = nowIso;
      const dailyKpis: DailyKpiSnapshot[] = pruneDailyKpis(
        Array.from(daily.entries())
          .map(([date, v]) => {
            const ordersCount = v.orders;
            const aov = ordersCount > 0 ? v.revenue / ordersCount : 0;
            return {
              date,
              revenueAmount: Number(v.revenue.toFixed(2)),
              currencyCode: v.currency || "",
              orders: ordersCount,
              aovAmount: Number(aov.toFixed(2)),
              updatedAt,
            };
          })
          .sort((a, b) => a.date.localeCompare(b.date))
      );

      const topProducts: TopProductSnapshot[] = Array.from(productAgg.entries())
        .map(([productId, v]) => ({
          productId,
          title: v.title,
          unitsSold: v.unitsSold,
          revenueAmount: Number(v.revenueAmount.toFixed(2)),
          currencyCode: v.currency || "",
          updatedAt,
        }))
        .sort((a, b) => {
          const byRevenue = b.revenueAmount - a.revenueAmount;
          if (byRevenue !== 0) return byRevenue;
          return b.unitsSold - a.unitsSold;
        })
        .slice(0, 20);

      const productIds = Array.from(soldProductIds).slice(0, MVP_MAX_DISTINCT_PRODUCTS);
      productsConsidered = productIds.length;

      const inventoryWatch: InventoryWatchSnapshot[] = [];
      if (productIds.length > 0) {
        const nodes = await fetchInventoryForProducts(client, productIds);
        for (const node of nodes) {
          if (!node || typeof node !== "object") continue;
          if (node.__typename !== "Product") continue;
          if (typeof node.id !== "string") continue;
          const productId = node.id;
          const productTitle = typeof node.title === "string" ? node.title : "";

          const variants = node.variants?.nodes ?? [];
          for (const v of variants) {
            if (!v || typeof v.id !== "string") continue;
            inventoryWatch.push({
              variantId: v.id,
              productId,
              productTitle,
              variantTitle: typeof v.title === "string" ? v.title : "",
              onHand:
                typeof v.inventoryQuantity === "number" && Number.isFinite(v.inventoryQuantity)
                  ? v.inventoryQuantity
                  : 0,
              updatedAt,
            });
          }
        }
      }

      meta = {
        lastRefreshAt: nowIso,
        lastRefreshOk: true,
        lastError: mvpLimitExceeded ? "MVP_LIMIT_EXCEEDED" : undefined,
        asOf: nowIso,
      };

      const container: SnapshotsContainer = {
        dailyKpis,
        topProducts,
        inventoryWatch,
        meta,
      };

      if (!validateNoPII(container)) {
        throw new Error("PII validation failed: snapshot contains disallowed keys");
      }

      const snapshotDate = formatDateInTimeZone(new Date(), config.timezone);
      const snapshotDatedPath = path.join(layout.snapshotsDir, `snapshot-${snapshotDate}.json`);

      await writeJsonFile(snapshotLatestPath, container);
      await writeJsonFile(snapshotDatedPath, container);
      await writeJsonFile(metaPath, meta);

      ok = true;
      const durationMs = Date.now() - startedAt;
      await audit.logSnapshotRefresh(
        { ordersCount: ordersConsidered, productsCount: productsConsidered },
        true,
        durationMs
      );
      await audit.logSync({ triggeredBy }, true, durationMs);
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const errorMsg = toSafeErrorMessage(err);

      meta = {
        lastRefreshAt: nowIso,
        lastRefreshOk: false,
        lastError: errorMsg,
        asOf: nowIso,
      };

      await writeJsonFile(metaPath, meta).catch(() => undefined);
      await audit.logSnapshotRefresh(
        { ordersCount: ordersConsidered, productsCount: productsConsidered },
        false,
        durationMs,
        err
      );
      await audit.logSync({ triggeredBy }, false, durationMs, err);
    } finally {
      try {
        await client?.close();
      } catch {
        // ignore
      }
    }

    const throttle = client?.getThrottleStatus() ?? null;
    const details: SyncNowDetails = {
      ok,
      storeDomain: config.storeDomain,
      apiVersion: config.adminApiVersion,
      staleBefore,
      mvpLimitExceeded: mvpLimitExceeded || undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      ordersConsidered,
      productsConsidered,
      meta,
      throttle,
      error: ok ? undefined : meta?.lastError,
    };

    const warningText = warnings.length > 0 ? `\nWarnings: ${warnings.join("; ")}` : "";
    const text = ok
      ? `Synced ${ordersConsidered} orders and ${productsConsidered} products (asOf ${meta?.asOf}).${warningText}`
      : `Sync failed: ${meta?.lastError ?? "Unknown error"}`;

    return {
      content: [{ type: "text" as const, text }],
      details,
    };
  });
}

export const syncNowTool = {
  name: "shopify.syncNow",
  label: "Sync Shopify Snapshots Now",
  description:
    "Fetch minimal Shopify datasets (orders 14d + inventory for sold products), compute aggregates, and write atomic snapshot files.",
  parameters: {
    type: "object",
    properties: {
      triggeredBy: {
        type: "string",
        enum: ["manual", "cron", "webhook"],
      },
    },
  },
  async execute(args: SyncNowArgs, context?: ToolContext) {
    return syncNow(args, context);
  },
};
