export type ShopifyInventoryRequest = {
  first?: number;
  query?: string;
};

export type ShopifyInventoryItem = {
  productTitle: string;
  variantTitle?: string;
  onHand: number;
  state: "out_of_stock" | "low_stock" | "in_stock";
  updatedAt: string;
};

export type ShopifyInventoryResponse = {
  ok: boolean;
  text: string;
  items: ShopifyInventoryItem[];
  hasMore: boolean;
  asOf: string;
  mode: "watch" | "query";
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

export function parseShopifyInventoryRequest(raw: unknown): ParseSuccess<ShopifyInventoryRequest> | ParseFailure {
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
    if (!trimmed) {
      return { ok: false, error: "query must be a non-empty string when provided" };
    }
    query = trimmed;
  }

  return {
    ok: true,
    value: {
      first,
      ...(query ? { query } : {}),
    },
  };
}

function parseInventoryItem(raw: unknown): ParseSuccess<ShopifyInventoryItem> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "inventory item must be a JSON object" };
  }
  if (typeof raw.productTitle !== "string" || !raw.productTitle.trim()) {
    return { ok: false, error: "item.productTitle is required" };
  }
  if (raw.variantTitle !== undefined && typeof raw.variantTitle !== "string") {
    return { ok: false, error: "item.variantTitle must be a string when provided" };
  }
  if (typeof raw.onHand !== "number" || !Number.isInteger(raw.onHand)) {
    return { ok: false, error: "item.onHand must be an integer" };
  }
  if (
    raw.state !== "out_of_stock" &&
    raw.state !== "low_stock" &&
    raw.state !== "in_stock"
  ) {
    return { ok: false, error: "item.state must be out_of_stock, low_stock, or in_stock" };
  }
  if (typeof raw.updatedAt !== "string" || !raw.updatedAt.trim()) {
    return { ok: false, error: "item.updatedAt is required" };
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
      updatedAt: raw.updatedAt.trim(),
    },
  };
}

export function parseShopifyInventoryResponse(raw: unknown): ParseSuccess<ShopifyInventoryResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (!Array.isArray(raw.items)) {
    return { ok: false, error: "Response items must be an array" };
  }
  if (typeof raw.hasMore !== "boolean") {
    return { ok: false, error: "Response hasMore must be a boolean" };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }
  if (raw.mode !== "watch" && raw.mode !== "query") {
    return { ok: false, error: "Response mode must be watch or query" };
  }

  const items: ShopifyInventoryItem[] = [];
  for (const entry of raw.items) {
    const parsed = parseInventoryItem(entry);
    if (!parsed.ok) {
      return parsed;
    }
    items.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      items,
      hasMore: raw.hasMore,
      asOf: raw.asOf.trim(),
      mode: raw.mode,
    },
  };
}
