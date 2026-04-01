export type ShopifyProductsRequest = {
  first?: number;
  query?: string;
};

export type ShopifyProductSummary = {
  title: string;
  status: string;
  productType?: string;
  vendor?: string;
  variantCount: number;
  priceText: string;
  updatedAt: string;
};

export type ShopifyProductsResponse = {
  ok: boolean;
  text: string;
  products: ShopifyProductSummary[];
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

function parsePositiveInt(value: unknown, fieldName: string): ParseSuccess<number> | ParseFailure {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return { ok: false, error: `${fieldName} must be an integer when provided` };
  }
  if (value < 1 || value > MAX_FIRST) {
    return { ok: false, error: `${fieldName} must be between 1 and ${MAX_FIRST}` };
  }
  return { ok: true, value };
}

export function parseShopifyProductsRequest(raw: unknown): ParseSuccess<ShopifyProductsRequest> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { first: DEFAULT_FIRST } };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  let first = DEFAULT_FIRST;
  if (raw.first !== undefined) {
    const parsedFirst = parsePositiveInt(raw.first, "first");
    if (!parsedFirst.ok) {
      return parsedFirst;
    }
    first = parsedFirst.value;
  }

  let query: string | undefined;
  if (raw.query !== undefined) {
    if (typeof raw.query !== "string") {
      return { ok: false, error: "query must be a string when provided" };
    }
    const trimmed = raw.query.trim();
    if (trimmed) {
      query = trimmed;
    }
  }

  return {
    ok: true,
    value: {
      first,
      ...(query ? { query } : {}),
    },
  };
}

function parseProductSummary(raw: unknown): ParseSuccess<ShopifyProductSummary> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "product must be a JSON object" };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    return { ok: false, error: "product.title is required" };
  }
  if (typeof raw.status !== "string" || !raw.status.trim()) {
    return { ok: false, error: "product.status is required" };
  }
  if (typeof raw.variantCount !== "number" || !Number.isInteger(raw.variantCount) || raw.variantCount < 0) {
    return { ok: false, error: "product.variantCount must be a non-negative integer" };
  }
  if (typeof raw.priceText !== "string" || !raw.priceText.trim()) {
    return { ok: false, error: "product.priceText is required" };
  }
  if (typeof raw.updatedAt !== "string" || !raw.updatedAt.trim()) {
    return { ok: false, error: "product.updatedAt is required" };
  }

  return {
    ok: true,
    value: {
      title: raw.title.trim(),
      status: raw.status.trim(),
      ...(typeof raw.productType === "string" && raw.productType.trim()
        ? { productType: raw.productType.trim() }
        : {}),
      ...(typeof raw.vendor === "string" && raw.vendor.trim() ? { vendor: raw.vendor.trim() } : {}),
      variantCount: raw.variantCount,
      priceText: raw.priceText.trim(),
      updatedAt: raw.updatedAt.trim(),
    },
  };
}

export function parseShopifyProductsResponse(raw: unknown): ParseSuccess<ShopifyProductsResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (!Array.isArray(raw.products)) {
    return { ok: false, error: "Response products must be an array" };
  }
  if (typeof raw.hasMore !== "boolean") {
    return { ok: false, error: "Response hasMore must be a boolean" };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }

  const products: ShopifyProductSummary[] = [];
  for (const entry of raw.products) {
    const parsed = parseProductSummary(entry);
    if (!parsed.ok) {
      return parsed;
    }
    products.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      products,
      hasMore: raw.hasMore,
      asOf: raw.asOf.trim(),
    },
  };
}
