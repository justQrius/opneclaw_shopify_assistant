export type ShopifyMetricsMode = "overview" | "sales" | "top_products";

export type ShopifyMetricsRequest = {
  mode?: ShopifyMetricsMode;
  windowDays?: number;
  compareDays?: number;
  topN?: number;
};

export type ShopifyMetricsWindowSummary = {
  startDate: string;
  endDate: string;
  revenueAmount: number;
  orders: number;
  aovAmount: number;
  currencyCode: string;
};

export type ShopifyMetricsTopProduct = {
  productId: string;
  title: string;
  unitsSold: number;
  revenueAmount: number;
  currencyCode: string;
};

export type ShopifyMetricsResponse = {
  ok: boolean;
  text: string;
  mode: ShopifyMetricsMode;
  asOf: string;
  latestDate: string;
  windowDays: number;
  compareDays: number;
  current: ShopifyMetricsWindowSummary;
  prior?: ShopifyMetricsWindowSummary;
  topProducts: ShopifyMetricsTopProduct[];
  warnings?: string[];
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const DEFAULT_MODE: ShopifyMetricsMode = "overview";
const DEFAULT_WINDOW_DAYS = 7;
const DEFAULT_COMPARE_DAYS = 7;
const DEFAULT_TOP_N = 5;
const MAX_WINDOW_DAYS = 30;
const MAX_TOP_N = 10;
const ALLOWED_MODES: ShopifyMetricsMode[] = ["overview", "sales", "top_products"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parsePositiveInt(
  value: unknown,
  fieldName: string,
  max: number,
): ParseSuccess<number> | ParseFailure {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return { ok: false, error: `${fieldName} must be an integer when provided` };
  }
  if (value < 1 || value > max) {
    return { ok: false, error: `${fieldName} must be between 1 and ${max}` };
  }
  return { ok: true, value };
}

export function parseShopifyMetricsRequest(raw: unknown): ParseSuccess<ShopifyMetricsRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  let mode: ShopifyMetricsMode = DEFAULT_MODE;
  if (raw.mode !== undefined) {
    if (typeof raw.mode !== "string" || !ALLOWED_MODES.includes(raw.mode as ShopifyMetricsMode)) {
      return { ok: false, error: `mode must be one of: ${ALLOWED_MODES.join(", ")}` };
    }
    mode = raw.mode as ShopifyMetricsMode;
  }

  let windowDays = DEFAULT_WINDOW_DAYS;
  if (raw.windowDays !== undefined) {
    const parsed = parsePositiveInt(raw.windowDays, "windowDays", MAX_WINDOW_DAYS);
    if (!parsed.ok) return parsed;
    windowDays = parsed.value;
  }

  let compareDays = DEFAULT_COMPARE_DAYS;
  if (raw.compareDays !== undefined) {
    const parsed = parsePositiveInt(raw.compareDays, "compareDays", MAX_WINDOW_DAYS);
    if (!parsed.ok) return parsed;
    compareDays = parsed.value;
  }

  let topN = DEFAULT_TOP_N;
  if (raw.topN !== undefined) {
    const parsed = parsePositiveInt(raw.topN, "topN", MAX_TOP_N);
    if (!parsed.ok) return parsed;
    topN = parsed.value;
  }

  return {
    ok: true,
    value: {
      mode,
      windowDays,
      compareDays,
      topN,
    },
  };
}

function parseWindowSummary(raw: unknown, fieldName: string): ParseSuccess<ShopifyMetricsWindowSummary> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: `${fieldName} must be a JSON object` };
  }
  if (typeof raw.startDate !== "string" || !raw.startDate.trim()) {
    return { ok: false, error: `${fieldName}.startDate is required` };
  }
  if (typeof raw.endDate !== "string" || !raw.endDate.trim()) {
    return { ok: false, error: `${fieldName}.endDate is required` };
  }
  if (typeof raw.revenueAmount !== "number" || !Number.isFinite(raw.revenueAmount)) {
    return { ok: false, error: `${fieldName}.revenueAmount must be a finite number` };
  }
  if (typeof raw.orders !== "number" || !Number.isInteger(raw.orders)) {
    return { ok: false, error: `${fieldName}.orders must be an integer` };
  }
  if (typeof raw.aovAmount !== "number" || !Number.isFinite(raw.aovAmount)) {
    return { ok: false, error: `${fieldName}.aovAmount must be a finite number` };
  }
  if (typeof raw.currencyCode !== "string") {
    return { ok: false, error: `${fieldName}.currencyCode must be a string` };
  }

  return {
    ok: true,
    value: {
      startDate: raw.startDate.trim(),
      endDate: raw.endDate.trim(),
      revenueAmount: raw.revenueAmount,
      orders: raw.orders,
      aovAmount: raw.aovAmount,
      currencyCode: raw.currencyCode.trim(),
    },
  };
}

function parseTopProduct(raw: unknown): ParseSuccess<ShopifyMetricsTopProduct> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "top product must be a JSON object" };
  }
  if (typeof raw.productId !== "string" || !raw.productId.trim()) {
    return { ok: false, error: "topProducts.productId is required" };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    return { ok: false, error: "topProducts.title is required" };
  }
  if (typeof raw.unitsSold !== "number" || !Number.isInteger(raw.unitsSold)) {
    return { ok: false, error: "topProducts.unitsSold must be an integer" };
  }
  if (typeof raw.revenueAmount !== "number" || !Number.isFinite(raw.revenueAmount)) {
    return { ok: false, error: "topProducts.revenueAmount must be a finite number" };
  }
  if (typeof raw.currencyCode !== "string") {
    return { ok: false, error: "topProducts.currencyCode must be a string" };
  }
  return {
    ok: true,
    value: {
      productId: raw.productId.trim(),
      title: raw.title.trim(),
      unitsSold: raw.unitsSold,
      revenueAmount: raw.revenueAmount,
      currencyCode: raw.currencyCode.trim(),
    },
  };
}

export function parseShopifyMetricsResponse(raw: unknown): ParseSuccess<ShopifyMetricsResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (typeof raw.mode !== "string" || !ALLOWED_MODES.includes(raw.mode as ShopifyMetricsMode)) {
    return { ok: false, error: `Response mode must be one of: ${ALLOWED_MODES.join(", ")}` };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }
  if (typeof raw.latestDate !== "string" || !raw.latestDate.trim()) {
    return { ok: false, error: "Response latestDate must be a string" };
  }
  if (typeof raw.windowDays !== "number" || !Number.isInteger(raw.windowDays)) {
    return { ok: false, error: "Response windowDays must be an integer" };
  }
  if (typeof raw.compareDays !== "number" || !Number.isInteger(raw.compareDays)) {
    return { ok: false, error: "Response compareDays must be an integer" };
  }
  if (!Array.isArray(raw.topProducts)) {
    return { ok: false, error: "Response topProducts must be an array" };
  }
  if (raw.warnings !== undefined) {
    if (!Array.isArray(raw.warnings) || raw.warnings.some((entry) => typeof entry !== "string")) {
      return { ok: false, error: "Response warnings must be an array of strings when provided" };
    }
  }

  const current = parseWindowSummary(raw.current, "current");
  if (!current.ok) return current;

  let prior: ShopifyMetricsWindowSummary | undefined;
  if (raw.prior !== undefined) {
    const parsedPrior = parseWindowSummary(raw.prior, "prior");
    if (!parsedPrior.ok) return parsedPrior;
    prior = parsedPrior.value;
  }

  const topProducts: ShopifyMetricsTopProduct[] = [];
  for (const entry of raw.topProducts) {
    const parsedEntry = parseTopProduct(entry);
    if (!parsedEntry.ok) return parsedEntry;
    topProducts.push(parsedEntry.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      mode: raw.mode as ShopifyMetricsMode,
      asOf: raw.asOf.trim(),
      latestDate: raw.latestDate.trim(),
      windowDays: raw.windowDays,
      compareDays: raw.compareDays,
      current: current.value,
      ...(prior ? { prior } : {}),
      topProducts,
      ...(Array.isArray(raw.warnings) ? { warnings: raw.warnings.map((entry) => entry.trim()) } : {}),
    },
  };
}
