export type ShopifyProductsRequest = {
  first?: number;
  query?: string;
};

export type ShopifyProductSummary = {
  title: string;
  status: string;
  productType?: string;
  vendor?: string;
  handle?: string;
  category?: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  onlineStoreUrl?: string;
  publishedAt?: string;
  variantCount: number;
  priceText: string;
  updatedAt: string;
};

export type ShopifyComparisonEvidenceStatus = "fetched" | "not_fetched" | "unavailable";

export type ShopifyComparisonEvidenceValues = {
  status: ShopifyComparisonEvidenceStatus;
  values: string[];
};

export type ShopifyProductPricePosition = {
  title: string;
  priceText: string;
  relativePosition: "only" | "lowest" | "middle" | "highest";
};

export type ShopifyProductsComparisonReady = {
  catalogProductCount: number;
  singleVendorCatalog: boolean;
  knownDimensions: {
    vendors: ShopifyComparisonEvidenceValues;
    productTypes: ShopifyComparisonEvidenceValues;
    categories: ShopifyComparisonEvidenceValues;
    tags: ShopifyComparisonEvidenceValues;
    handles: ShopifyComparisonEvidenceValues;
    seoTitles: ShopifyComparisonEvidenceValues;
    seoDescriptions: ShopifyComparisonEvidenceValues;
    onlineStoreUrls: ShopifyComparisonEvidenceValues;
    publishedAt: ShopifyComparisonEvidenceValues;
  };
  priceLadder: ShopifyProductPricePosition[];
  unknowns: string[];
};

export type ShopifyProductsResponse = {
  ok: boolean;
  text: string;
  products: ShopifyProductSummary[];
  comparisonReady: ShopifyProductsComparisonReady;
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
  if (raw.handle !== undefined && (typeof raw.handle !== "string" || !raw.handle.trim())) {
    return { ok: false, error: "product.handle must be a non-empty string when provided" };
  }
  if (raw.category !== undefined && (typeof raw.category !== "string" || !raw.category.trim())) {
    return { ok: false, error: "product.category must be a non-empty string when provided" };
  }
  if (
    raw.tags !== undefined &&
    (!Array.isArray(raw.tags) || raw.tags.some((entry) => typeof entry !== "string" || !entry.trim()))
  ) {
    return { ok: false, error: "product.tags must be an array of non-empty strings when provided" };
  }
  if (raw.seoTitle !== undefined && (typeof raw.seoTitle !== "string" || !raw.seoTitle.trim())) {
    return { ok: false, error: "product.seoTitle must be a non-empty string when provided" };
  }
  if (raw.seoDescription !== undefined && (typeof raw.seoDescription !== "string" || !raw.seoDescription.trim())) {
    return { ok: false, error: "product.seoDescription must be a non-empty string when provided" };
  }
  if (raw.onlineStoreUrl !== undefined && (typeof raw.onlineStoreUrl !== "string" || !raw.onlineStoreUrl.trim())) {
    return { ok: false, error: "product.onlineStoreUrl must be a non-empty string when provided" };
  }
  if (raw.publishedAt !== undefined && (typeof raw.publishedAt !== "string" || !raw.publishedAt.trim())) {
    return { ok: false, error: "product.publishedAt must be a non-empty string when provided" };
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
      ...(typeof raw.handle === "string" && raw.handle.trim() ? { handle: raw.handle.trim() } : {}),
      ...(typeof raw.category === "string" && raw.category.trim() ? { category: raw.category.trim() } : {}),
      ...(Array.isArray(raw.tags) && raw.tags.length > 0
        ? {
            tags: raw.tags
              .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
              .map((entry) => entry.trim()),
          }
        : {}),
      ...(typeof raw.seoTitle === "string" && raw.seoTitle.trim() ? { seoTitle: raw.seoTitle.trim() } : {}),
      ...(typeof raw.seoDescription === "string" && raw.seoDescription.trim()
        ? { seoDescription: raw.seoDescription.trim() }
        : {}),
      ...(typeof raw.onlineStoreUrl === "string" && raw.onlineStoreUrl.trim()
        ? { onlineStoreUrl: raw.onlineStoreUrl.trim() }
        : {}),
      ...(typeof raw.publishedAt === "string" && raw.publishedAt.trim() ? { publishedAt: raw.publishedAt.trim() } : {}),
      variantCount: raw.variantCount,
      priceText: raw.priceText.trim(),
      updatedAt: raw.updatedAt.trim(),
    },
  };
}

function parseComparisonEvidenceValues(
  raw: unknown,
  fieldName: string,
): ParseSuccess<ShopifyComparisonEvidenceValues> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: `${fieldName} must be an object` };
  }
  if (raw.status !== "fetched" && raw.status !== "not_fetched" && raw.status !== "unavailable") {
    return { ok: false, error: `${fieldName}.status must be fetched, not_fetched, or unavailable` };
  }
  if (!Array.isArray(raw.values) || raw.values.some((entry) => typeof entry !== "string")) {
    return { ok: false, error: `${fieldName}.values must be an array of strings` };
  }
  return {
    ok: true,
    value: {
      status: raw.status,
      values: raw.values.map((entry) => entry.trim()).filter(Boolean),
    },
  };
}

function parsePricePosition(raw: unknown): ParseSuccess<ShopifyProductPricePosition> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "comparisonReady.priceLadder entries must be objects" };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    return { ok: false, error: "comparisonReady.priceLadder.title is required" };
  }
  if (typeof raw.priceText !== "string" || !raw.priceText.trim()) {
    return { ok: false, error: "comparisonReady.priceLadder.priceText is required" };
  }
  if (
    raw.relativePosition !== "only" &&
    raw.relativePosition !== "lowest" &&
    raw.relativePosition !== "middle" &&
    raw.relativePosition !== "highest"
  ) {
    return {
      ok: false,
      error: "comparisonReady.priceLadder.relativePosition must be only, lowest, middle, or highest",
    };
  }
  return {
    ok: true,
    value: {
      title: raw.title.trim(),
      priceText: raw.priceText.trim(),
      relativePosition: raw.relativePosition,
    },
  };
}

function parseComparisonReady(raw: unknown): ParseSuccess<ShopifyProductsComparisonReady> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response comparisonReady must be an object" };
  }
  if (
    typeof raw.catalogProductCount !== "number" ||
    !Number.isInteger(raw.catalogProductCount) ||
    raw.catalogProductCount < 0
  ) {
    return { ok: false, error: "comparisonReady.catalogProductCount must be a non-negative integer" };
  }
  if (typeof raw.singleVendorCatalog !== "boolean") {
    return { ok: false, error: "comparisonReady.singleVendorCatalog must be a boolean" };
  }
  if (!isRecord(raw.knownDimensions)) {
    return { ok: false, error: "comparisonReady.knownDimensions must be an object" };
  }
  if (!Array.isArray(raw.priceLadder)) {
    return { ok: false, error: "comparisonReady.priceLadder must be an array" };
  }
  if (!Array.isArray(raw.unknowns) || raw.unknowns.some((entry) => typeof entry !== "string")) {
    return { ok: false, error: "comparisonReady.unknowns must be an array of strings" };
  }

  const vendors = parseComparisonEvidenceValues(raw.knownDimensions.vendors, "comparisonReady.knownDimensions.vendors");
  if (!vendors.ok) return vendors;
  const productTypes = parseComparisonEvidenceValues(
    raw.knownDimensions.productTypes,
    "comparisonReady.knownDimensions.productTypes",
  );
  if (!productTypes.ok) return productTypes;
  const categories = parseComparisonEvidenceValues(
    raw.knownDimensions.categories,
    "comparisonReady.knownDimensions.categories",
  );
  if (!categories.ok) return categories;
  const tags = parseComparisonEvidenceValues(raw.knownDimensions.tags, "comparisonReady.knownDimensions.tags");
  if (!tags.ok) return tags;
  const handles = parseComparisonEvidenceValues(raw.knownDimensions.handles, "comparisonReady.knownDimensions.handles");
  if (!handles.ok) return handles;
  const seoTitles = parseComparisonEvidenceValues(
    raw.knownDimensions.seoTitles,
    "comparisonReady.knownDimensions.seoTitles",
  );
  if (!seoTitles.ok) return seoTitles;
  const seoDescriptions = parseComparisonEvidenceValues(
    raw.knownDimensions.seoDescriptions,
    "comparisonReady.knownDimensions.seoDescriptions",
  );
  if (!seoDescriptions.ok) return seoDescriptions;
  const onlineStoreUrls = parseComparisonEvidenceValues(
    raw.knownDimensions.onlineStoreUrls,
    "comparisonReady.knownDimensions.onlineStoreUrls",
  );
  if (!onlineStoreUrls.ok) return onlineStoreUrls;
  const publishedAt = parseComparisonEvidenceValues(
    raw.knownDimensions.publishedAt,
    "comparisonReady.knownDimensions.publishedAt",
  );
  if (!publishedAt.ok) return publishedAt;

  const priceLadder: ShopifyProductPricePosition[] = [];
  for (const entry of raw.priceLadder) {
    const parsed = parsePricePosition(entry);
    if (!parsed.ok) {
      return parsed;
    }
    priceLadder.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      catalogProductCount: raw.catalogProductCount,
      singleVendorCatalog: raw.singleVendorCatalog,
      knownDimensions: {
        vendors: vendors.value,
        productTypes: productTypes.value,
        categories: categories.value,
        tags: tags.value,
        handles: handles.value,
        seoTitles: seoTitles.value,
        seoDescriptions: seoDescriptions.value,
        onlineStoreUrls: onlineStoreUrls.value,
        publishedAt: publishedAt.value,
      },
      priceLadder,
      unknowns: raw.unknowns.map((entry) => entry.trim()).filter(Boolean),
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
  const comparisonReady = parseComparisonReady(raw.comparisonReady);
  if (!comparisonReady.ok) {
    return comparisonReady;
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
      comparisonReady: comparisonReady.value,
      hasMore: raw.hasMore,
      asOf: raw.asOf.trim(),
    },
  };
}
