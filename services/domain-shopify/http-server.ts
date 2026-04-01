import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { createShopifyClient, ShopifyClientError } from "../../extensions/shopify-assistant/src/client.js";
import { resolveSecretRef } from "../../extensions/shopify-assistant/src/secrets.js";
import { status, type StatusArgs } from "../../extensions/shopify-assistant/src/status.js";
import { formatMoney, normalizeStoreDomain, toSafeErrorMessage } from "../../extensions/shopify-assistant/src/utils.js";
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
  parseShopifyStatusRequest,
  type ShopifyStatusResponse,
} from "../../shared/contracts/shopify-status.js";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8787;
const MAX_BODY_BYTES = 64 * 1024;
const DEFAULT_ADMIN_API_VERSION = "2026-01";

type PluginConfigLoader = () => Promise<unknown>;
type StatusExecutor = (args: StatusArgs, pluginConfig: unknown) => Promise<ShopifyStatusResponse>;
type ProductsExecutor = (
  args: ShopifyProductsRequest,
  pluginConfig: unknown,
) => Promise<ShopifyProductsResponse>;
type OrdersExecutor = (
  args: ShopifyOrdersRequest,
  pluginConfig: unknown,
) => Promise<ShopifyOrdersResponse>;

type DomainShopifyConfig = {
  storeDomain: string;
  adminApiVersion: string;
  adminApiToken: unknown;
};

type ProductsQueryResponse = {
  products?: {
    pageInfo?: { hasNextPage?: boolean };
    nodes?: Array<{
      title?: string;
      status?: string;
      productType?: string | null;
      vendor?: string | null;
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
};

type OrdersQueryResponse = {
  orders?: {
    pageInfo?: { hasNextPage?: boolean };
    nodes?: OrderNode[];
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

function formatProductsText(response: ShopifyProductsResponse): string {
  const header = `Products as of ${response.asOf}`;
  if (response.products.length === 0) {
    return `${header}\n\nNo products found.`;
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

  return [header, "", ...lines].join("\n");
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

    const products = (response.data?.products?.nodes ?? []).map((node) => ({
      title: typeof node.title === "string" && node.title.trim() ? node.title.trim() : "(untitled product)",
      status: typeof node.status === "string" ? node.status : "UNKNOWN",
      ...(typeof node.productType === "string" && node.productType.trim()
        ? { productType: node.productType.trim() }
        : {}),
      ...(typeof node.vendor === "string" && node.vendor.trim() ? { vendor: node.vendor.trim() } : {}),
      variantCount:
        typeof node.variantsCount?.count === "number" && Number.isFinite(node.variantsCount.count)
          ? Math.max(0, Math.floor(node.variantsCount.count))
          : 0,
      priceText: formatProductPrice(node),
      updatedAt: typeof node.updatedAt === "string" && node.updatedAt.trim() ? node.updatedAt : new Date().toISOString(),
    }));

    const parsedResponse = parseShopifyProductsResponse({
      ok: true,
      text: "",
      products,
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

function buildOrdersQuery(status: ShopifyOrdersRequest["status"]): string | undefined {
  if (status === "open") {
    return "status:open";
  }
  if (status === "closed") {
    return "status:closed";
  }
  return undefined;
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
    return `${index + 1}. ${order.name} — ${bits.join(" — ")}`;
  });

  if (response.hasMore) {
    lines.push("More orders are available. Ask for a narrower status if needed.");
  }

  return [header, "", ...lines].join("\n");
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
      ...(buildOrdersQuery(args.status) ? { query: buildOrdersQuery(args.status) } : {}),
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

export function createDomainShopifyServer(options: {
  loadPluginConfig: PluginConfigLoader;
  executeStatus: StatusExecutor;
  executeProducts: ProductsExecutor;
  executeOrders: OrdersExecutor;
}) {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/healthz") {
        writeJson(res, 200, { ok: true });
        return;
      }

      if (
        req.method !== "POST" ||
        (req.url !== "/v1/shopify/status" &&
          req.url !== "/v1/shopify/products" &&
          req.url !== "/v1/shopify/orders")
      ) {
        writeJson(res, 404, { ok: false, error: "Not found" });
        return;
      }

      const body = await readJsonBody(req);
      const parsed =
        req.url === "/v1/shopify/orders"
          ? parseShopifyOrdersRequest(body)
          : req.url === "/v1/shopify/products"
          ? parseShopifyProductsRequest(body)
          : parseShopifyStatusRequest(body);
      if (!parsed.ok) {
        writeJson(res, 400, { ok: false, error: parsed.error });
        return;
      }

      const pluginConfig = await options.loadPluginConfig();
      const response =
        req.url === "/v1/shopify/orders"
          ? await options.executeOrders(parsed.value, pluginConfig)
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
    executeOrders: executeOrdersRequest,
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
