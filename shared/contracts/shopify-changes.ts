export type ShopifyChangesFocus = "overview" | "sales" | "inventory" | "issues";

export type ShopifyChangesRequest = {
  focus?: ShopifyChangesFocus;
};

export type ShopifyChangesResponse = {
  ok: boolean;
  text: string;
  focus: ShopifyChangesFocus;
  asOf: string;
  currentDate: string;
  previousDate?: string;
  revenueDeltaAmount?: number;
  ordersDelta?: number;
  lowStockDelta?: number;
  outOfStockDelta?: number;
  newIssueTitles: string[];
  resolvedIssueTitles: string[];
  warnings?: string[];
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const ALLOWED_FOCUS: ShopifyChangesFocus[] = ["overview", "sales", "inventory", "issues"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseShopifyChangesRequest(raw: unknown): ParseSuccess<ShopifyChangesRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  let focus: ShopifyChangesFocus = "overview";
  if (raw.focus !== undefined) {
    if (typeof raw.focus !== "string" || !ALLOWED_FOCUS.includes(raw.focus as ShopifyChangesFocus)) {
      return { ok: false, error: `focus must be one of: ${ALLOWED_FOCUS.join(", ")}` };
    }
    focus = raw.focus as ShopifyChangesFocus;
  }

  return { ok: true, value: { focus } };
}

function parseStringArray(value: unknown, fieldName: string): ParseSuccess<string[]> | ParseFailure {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    return { ok: false, error: `${fieldName} must be an array of strings` };
  }
  return { ok: true, value: value.map((entry) => entry.trim()).filter(Boolean) };
}

export function parseShopifyChangesResponse(raw: unknown): ParseSuccess<ShopifyChangesResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (typeof raw.focus !== "string" || !ALLOWED_FOCUS.includes(raw.focus as ShopifyChangesFocus)) {
    return { ok: false, error: `Response focus must be one of: ${ALLOWED_FOCUS.join(", ")}` };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a string" };
  }
  if (typeof raw.currentDate !== "string" || !raw.currentDate.trim()) {
    return { ok: false, error: "Response currentDate must be a string" };
  }
  if (raw.previousDate !== undefined && (typeof raw.previousDate !== "string" || !raw.previousDate.trim())) {
    return { ok: false, error: "Response previousDate must be a non-empty string when provided" };
  }
  for (const fieldName of ["revenueDeltaAmount", "ordersDelta", "lowStockDelta", "outOfStockDelta"] as const) {
    const value = raw[fieldName];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
      return { ok: false, error: `Response ${fieldName} must be a finite number when provided` };
    }
  }
  const newIssueTitles = parseStringArray(raw.newIssueTitles, "newIssueTitles");
  if (!newIssueTitles.ok) return newIssueTitles;
  const resolvedIssueTitles = parseStringArray(raw.resolvedIssueTitles, "resolvedIssueTitles");
  if (!resolvedIssueTitles.ok) return resolvedIssueTitles;
  if (raw.warnings !== undefined) {
    const warnings = parseStringArray(raw.warnings, "warnings");
    if (!warnings.ok) return warnings;
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      focus: raw.focus as ShopifyChangesFocus,
      asOf: raw.asOf.trim(),
      currentDate: raw.currentDate.trim(),
      ...(typeof raw.previousDate === "string" && raw.previousDate.trim()
        ? { previousDate: raw.previousDate.trim() }
        : {}),
      ...(typeof raw.revenueDeltaAmount === "number" ? { revenueDeltaAmount: raw.revenueDeltaAmount } : {}),
      ...(typeof raw.ordersDelta === "number" ? { ordersDelta: raw.ordersDelta } : {}),
      ...(typeof raw.lowStockDelta === "number" ? { lowStockDelta: raw.lowStockDelta } : {}),
      ...(typeof raw.outOfStockDelta === "number" ? { outOfStockDelta: raw.outOfStockDelta } : {}),
      newIssueTitles: newIssueTitles.value,
      resolvedIssueTitles: resolvedIssueTitles.value,
      ...(Array.isArray(raw.warnings) ? { warnings: raw.warnings.map((entry) => String(entry).trim()).filter(Boolean) } : {}),
    },
  };
}
