export type ShopifySearchResource = "products" | "orders" | "inventory";

export type ShopifySearchRequest = {
  query: string;
  resources?: ShopifySearchResource[];
  first?: number;
};

export type ShopifySearchProductSummary = {
  title: string;
  status: string;
  priceText: string;
};

export type ShopifySearchOrderSummary = {
  name: string;
  createdAt: string;
  totalPriceText: string;
  fulfillmentStatus: string;
  customerFirstName?: string;
};

export type ShopifySearchInventorySummary = {
  productTitle: string;
  variantTitle?: string;
  onHand: number;
  state: "in_stock" | "low_stock" | "out_of_stock";
};

export type ShopifySearchResponse = {
  ok: boolean;
  text: string;
  query: string;
  searched: ShopifySearchResource[];
  products: ShopifySearchProductSummary[];
  orders: ShopifySearchOrderSummary[];
  inventory: ShopifySearchInventorySummary[];
  asOf: string;
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const DEFAULT_FIRST = 3;
const MAX_FIRST = 10;
const ALLOWED_RESOURCES: ShopifySearchResource[] = ["products", "orders", "inventory"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parsePositiveInt(value: unknown, fieldName: string): ParseSuccess<number> | ParseFailure {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return { ok: false, error: `${fieldName} must be an integer when provided` };
  }
  if (value < 1 || value > MAX_FIRST) {
    return { ok: false, error: `${fieldName} must be between 1 and ${MAX_FIRST}` };
  }
  return { ok: true, value };
}

export function parseShopifySearchRequest(raw: unknown): ParseSuccess<ShopifySearchRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  if (typeof raw.query !== "string" || !raw.query.trim()) {
    return { ok: false, error: "query is required" };
  }

  let first = DEFAULT_FIRST;
  if (raw.first !== undefined) {
    const parsedFirst = parsePositiveInt(raw.first, "first");
    if (!parsedFirst.ok) {
      return parsedFirst;
    }
    first = parsedFirst.value;
  }

  let resources: ShopifySearchResource[] | undefined;
  if (raw.resources !== undefined) {
    if (!Array.isArray(raw.resources) || raw.resources.length === 0) {
      return { ok: false, error: "resources must be a non-empty array when provided" };
    }
    const parsedResources: ShopifySearchResource[] = [];
    for (const entry of raw.resources) {
      if (typeof entry !== "string" || !ALLOWED_RESOURCES.includes(entry as ShopifySearchResource)) {
        return { ok: false, error: `resources entries must be one of: ${ALLOWED_RESOURCES.join(", ")}` };
      }
      if (!parsedResources.includes(entry as ShopifySearchResource)) {
        parsedResources.push(entry as ShopifySearchResource);
      }
    }
    resources = parsedResources;
  }

  return {
    ok: true,
    value: {
      query: raw.query.trim(),
      first,
      ...(resources ? { resources } : {}),
    },
  };
}

function parseProductSummary(raw: unknown): ParseSuccess<ShopifySearchProductSummary> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "product must be a JSON object" };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    return { ok: false, error: "product.title is required" };
  }
  if (typeof raw.status !== "string" || !raw.status.trim()) {
    return { ok: false, error: "product.status is required" };
  }
  if (typeof raw.priceText !== "string" || !raw.priceText.trim()) {
    return { ok: false, error: "product.priceText is required" };
  }
  return {
    ok: true,
    value: {
      title: raw.title.trim(),
      status: raw.status.trim(),
      priceText: raw.priceText.trim(),
    },
  };
}

function parseOrderSummary(raw: unknown): ParseSuccess<ShopifySearchOrderSummary> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "order must be a JSON object" };
  }
  if (typeof raw.name !== "string" || !raw.name.trim()) {
    return { ok: false, error: "order.name is required" };
  }
  if (typeof raw.createdAt !== "string" || !raw.createdAt.trim()) {
    return { ok: false, error: "order.createdAt is required" };
  }
  if (typeof raw.totalPriceText !== "string" || !raw.totalPriceText.trim()) {
    return { ok: false, error: "order.totalPriceText is required" };
  }
  if (typeof raw.fulfillmentStatus !== "string" || !raw.fulfillmentStatus.trim()) {
    return { ok: false, error: "order.fulfillmentStatus is required" };
  }
  if (raw.customerFirstName !== undefined && typeof raw.customerFirstName !== "string") {
    return { ok: false, error: "order.customerFirstName must be a string when provided" };
  }
  return {
    ok: true,
    value: {
      name: raw.name.trim(),
      createdAt: raw.createdAt.trim(),
      totalPriceText: raw.totalPriceText.trim(),
      fulfillmentStatus: raw.fulfillmentStatus.trim(),
      ...(typeof raw.customerFirstName === "string" && raw.customerFirstName.trim()
        ? { customerFirstName: raw.customerFirstName.trim() }
        : {}),
    },
  };
}

function parseInventorySummary(raw: unknown): ParseSuccess<ShopifySearchInventorySummary> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "inventory entry must be a JSON object" };
  }
  if (typeof raw.productTitle !== "string" || !raw.productTitle.trim()) {
    return { ok: false, error: "inventory.productTitle is required" };
  }
  if (raw.variantTitle !== undefined && typeof raw.variantTitle !== "string") {
    return { ok: false, error: "inventory.variantTitle must be a string when provided" };
  }
  if (typeof raw.onHand !== "number" || !Number.isInteger(raw.onHand)) {
    return { ok: false, error: "inventory.onHand must be an integer" };
  }
  if (raw.state !== "in_stock" && raw.state !== "low_stock" && raw.state !== "out_of_stock") {
    return { ok: false, error: "inventory.state must be in_stock, low_stock, or out_of_stock" };
  }
  return {
    ok: true,
    value: {
      productTitle: raw.productTitle.trim(),
      ...(typeof raw.variantTitle === "string" && raw.variantTitle.trim()
        ? { variantTitle: raw.variantTitle.trim() }
        : {}),
      onHand: raw.onHand,
      state: raw.state,
    },
  };
}

export function parseShopifySearchResponse(raw: unknown): ParseSuccess<ShopifySearchResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (typeof raw.query !== "string" || !raw.query.trim()) {
    return { ok: false, error: "Response query must be a string" };
  }
  if (!Array.isArray(raw.searched)) {
    return { ok: false, error: "Response searched must be an array" };
  }
  if (!Array.isArray(raw.products)) {
    return { ok: false, error: "Response products must be an array" };
  }
  if (!Array.isArray(raw.orders)) {
    return { ok: false, error: "Response orders must be an array" };
  }
  if (!Array.isArray(raw.inventory)) {
    return { ok: false, error: "Response inventory must be an array" };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }

  const searched: ShopifySearchResource[] = [];
  for (const entry of raw.searched) {
    if (typeof entry !== "string" || !ALLOWED_RESOURCES.includes(entry as ShopifySearchResource)) {
      return { ok: false, error: `searched entries must be one of: ${ALLOWED_RESOURCES.join(", ")}` };
    }
    searched.push(entry as ShopifySearchResource);
  }

  const products: ShopifySearchProductSummary[] = [];
  for (const entry of raw.products) {
    const parsed = parseProductSummary(entry);
    if (!parsed.ok) {
      return parsed;
    }
    products.push(parsed.value);
  }

  const orders: ShopifySearchOrderSummary[] = [];
  for (const entry of raw.orders) {
    const parsed = parseOrderSummary(entry);
    if (!parsed.ok) {
      return parsed;
    }
    orders.push(parsed.value);
  }

  const inventory: ShopifySearchInventorySummary[] = [];
  for (const entry of raw.inventory) {
    const parsed = parseInventorySummary(entry);
    if (!parsed.ok) {
      return parsed;
    }
    inventory.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      query: raw.query.trim(),
      searched,
      products,
      orders,
      inventory,
      asOf: raw.asOf.trim(),
    },
  };
}
