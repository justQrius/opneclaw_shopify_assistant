export type ShopifyOrdersRequest = {
  first?: number;
  status?: "open" | "closed" | "any";
};

export type ShopifyOrderSummary = {
  name: string;
  createdAt: string;
  totalPriceText: string;
  customerFirstName?: string;
  fulfillmentStatus: string;
  lineItemCount: number;
};

export type ShopifyOrdersResponse = {
  ok: boolean;
  text: string;
  orders: ShopifyOrderSummary[];
  hasMore: boolean;
  asOf: string;
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const DEFAULT_FIRST = 10;
const MAX_FIRST = 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseShopifyOrdersRequest(raw: unknown): ParseSuccess<ShopifyOrdersRequest> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { first: DEFAULT_FIRST, status: "any" } };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  let first = DEFAULT_FIRST;
  if (raw.first !== undefined) {
    if (typeof raw.first !== "number" || !Number.isInteger(raw.first)) {
      return { ok: false, error: "first must be an integer when provided" };
    }
    if (raw.first < 1 || raw.first > MAX_FIRST) {
      return { ok: false, error: `first must be between 1 and ${MAX_FIRST}` };
    }
    first = raw.first;
  }

  let status: ShopifyOrdersRequest["status"] = "any";
  if (raw.status !== undefined) {
    if (raw.status !== "open" && raw.status !== "closed" && raw.status !== "any") {
      return { ok: false, error: "status must be open, closed, or any" };
    }
    status = raw.status;
  }

  return {
    ok: true,
    value: {
      first,
      status,
    },
  };
}

function parseOrderSummary(raw: unknown): ParseSuccess<ShopifyOrderSummary> | ParseFailure {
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
  if (typeof raw.lineItemCount !== "number" || !Number.isInteger(raw.lineItemCount) || raw.lineItemCount < 0) {
    return { ok: false, error: "order.lineItemCount must be a non-negative integer" };
  }

  return {
    ok: true,
    value: {
      name: raw.name.trim(),
      createdAt: raw.createdAt.trim(),
      totalPriceText: raw.totalPriceText.trim(),
      ...(typeof raw.customerFirstName === "string" && raw.customerFirstName.trim()
        ? { customerFirstName: raw.customerFirstName.trim() }
        : {}),
      fulfillmentStatus: raw.fulfillmentStatus.trim(),
      lineItemCount: raw.lineItemCount,
    },
  };
}

export function parseShopifyOrdersResponse(raw: unknown): ParseSuccess<ShopifyOrdersResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (!Array.isArray(raw.orders)) {
    return { ok: false, error: "Response orders must be an array" };
  }
  if (typeof raw.hasMore !== "boolean") {
    return { ok: false, error: "Response hasMore must be a boolean" };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }

  const orders: ShopifyOrderSummary[] = [];
  for (const entry of raw.orders) {
    const parsed = parseOrderSummary(entry);
    if (!parsed.ok) {
      return parsed;
    }
    orders.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      orders,
      hasMore: raw.hasMore,
      asOf: raw.asOf.trim(),
    },
  };
}
