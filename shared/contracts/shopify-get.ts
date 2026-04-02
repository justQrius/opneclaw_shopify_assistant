export type ShopifyGetResource = "auto" | "order" | "product" | "inventory";
export type ShopifyGetResolvedResource = "order" | "product" | "inventory" | "none";

export type ShopifyGetRequest = {
  query: string;
  resource?: ShopifyGetResource;
  first?: number;
};

export type ShopifyGetResponse = {
  ok: boolean;
  text: string;
  query: string;
  requestedResource: ShopifyGetResource;
  resolvedResource: ShopifyGetResolvedResource;
  asOf: string;
  warnings?: string[];
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const DEFAULT_RESOURCE: ShopifyGetResource = "auto";
const DEFAULT_FIRST = 5;
const MAX_FIRST = 10;
const ALLOWED_REQUEST_RESOURCES: ShopifyGetResource[] = ["auto", "order", "product", "inventory"];
const ALLOWED_RESOLVED_RESOURCES: ShopifyGetResolvedResource[] = ["order", "product", "inventory", "none"];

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

export function parseShopifyGetRequest(raw: unknown): ParseSuccess<ShopifyGetRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  if (typeof raw.query !== "string" || !raw.query.trim()) {
    return { ok: false, error: "query is required" };
  }

  let resource: ShopifyGetResource = DEFAULT_RESOURCE;
  if (raw.resource !== undefined) {
    if (typeof raw.resource !== "string" || !ALLOWED_REQUEST_RESOURCES.includes(raw.resource as ShopifyGetResource)) {
      return { ok: false, error: `resource must be one of: ${ALLOWED_REQUEST_RESOURCES.join(", ")}` };
    }
    resource = raw.resource as ShopifyGetResource;
  }

  let first = DEFAULT_FIRST;
  if (raw.first !== undefined) {
    const parsed = parsePositiveInt(raw.first, "first");
    if (!parsed.ok) return parsed;
    first = parsed.value;
  }

  return {
    ok: true,
    value: {
      query: raw.query.trim(),
      resource,
      first,
    },
  };
}

export function parseShopifyGetResponse(raw: unknown): ParseSuccess<ShopifyGetResponse> | ParseFailure {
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
  if (
    typeof raw.requestedResource !== "string" ||
    !ALLOWED_REQUEST_RESOURCES.includes(raw.requestedResource as ShopifyGetResource)
  ) {
    return { ok: false, error: `Response requestedResource must be one of: ${ALLOWED_REQUEST_RESOURCES.join(", ")}` };
  }
  if (
    typeof raw.resolvedResource !== "string" ||
    !ALLOWED_RESOLVED_RESOURCES.includes(raw.resolvedResource as ShopifyGetResolvedResource)
  ) {
    return { ok: false, error: `Response resolvedResource must be one of: ${ALLOWED_RESOLVED_RESOURCES.join(", ")}` };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }
  if (raw.warnings !== undefined) {
    if (!Array.isArray(raw.warnings) || raw.warnings.some((entry) => typeof entry !== "string")) {
      return { ok: false, error: "Response warnings must be an array of strings when provided" };
    }
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      query: raw.query.trim(),
      requestedResource: raw.requestedResource as ShopifyGetResource,
      resolvedResource: raw.resolvedResource as ShopifyGetResolvedResource,
      asOf: raw.asOf.trim(),
      ...(Array.isArray(raw.warnings) ? { warnings: raw.warnings.map((entry) => entry.trim()) } : {}),
    },
  };
}
