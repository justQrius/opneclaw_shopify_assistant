export type ShopifyAttentionRequest = {
  orderAgeHours?: number;
};

export type ShopifyAttentionIssue = {
  kind: "unfulfilled_order_aging" | "inventory_out_of_stock" | "inventory_low_stock" | "sales_change";
  severity: "critical" | "warning" | "info";
  title: string;
  evidence: string;
  recommendation: string;
};

export type ShopifyAttentionResponse = {
  ok: boolean;
  text: string;
  openingLine: string;
  recommendedActions: string[];
  issues: ShopifyAttentionIssue[];
  asOf: string;
  warnings?: string[];
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

const DEFAULT_ORDER_AGE_HOURS = 48;
const MIN_ORDER_AGE_HOURS = 1;
const MAX_ORDER_AGE_HOURS = 168;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseShopifyAttentionRequest(raw: unknown): ParseSuccess<ShopifyAttentionRequest> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { orderAgeHours: DEFAULT_ORDER_AGE_HOURS } };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  let orderAgeHours = DEFAULT_ORDER_AGE_HOURS;
  if (raw.orderAgeHours !== undefined) {
    if (typeof raw.orderAgeHours !== "number" || !Number.isInteger(raw.orderAgeHours)) {
      return { ok: false, error: "orderAgeHours must be an integer when provided" };
    }
    if (raw.orderAgeHours < MIN_ORDER_AGE_HOURS || raw.orderAgeHours > MAX_ORDER_AGE_HOURS) {
      return {
        ok: false,
        error: `orderAgeHours must be between ${MIN_ORDER_AGE_HOURS} and ${MAX_ORDER_AGE_HOURS}`,
      };
    }
    orderAgeHours = raw.orderAgeHours;
  }

  return { ok: true, value: { orderAgeHours } };
}

function parseIssue(raw: unknown): ParseSuccess<ShopifyAttentionIssue> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "issue must be a JSON object" };
  }

  if (
    raw.kind !== "unfulfilled_order_aging" &&
    raw.kind !== "inventory_out_of_stock" &&
    raw.kind !== "inventory_low_stock" &&
    raw.kind !== "sales_change"
  ) {
    return { ok: false, error: "issue.kind is invalid" };
  }
  if (raw.severity !== "critical" && raw.severity !== "warning" && raw.severity !== "info") {
    return { ok: false, error: "issue.severity is invalid" };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    return { ok: false, error: "issue.title is required" };
  }
  if (typeof raw.evidence !== "string" || !raw.evidence.trim()) {
    return { ok: false, error: "issue.evidence is required" };
  }
  if (typeof raw.recommendation !== "string" || !raw.recommendation.trim()) {
    return { ok: false, error: "issue.recommendation is required" };
  }

  return {
    ok: true,
    value: {
      kind: raw.kind,
      severity: raw.severity,
      title: raw.title.trim(),
      evidence: raw.evidence.trim(),
      recommendation: raw.recommendation.trim(),
    },
  };
}

export function parseShopifyAttentionResponse(raw: unknown): ParseSuccess<ShopifyAttentionResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (typeof raw.openingLine !== "string" || !raw.openingLine.trim()) {
    return { ok: false, error: "Response openingLine must be a non-empty string" };
  }
  if (!Array.isArray(raw.recommendedActions) || raw.recommendedActions.some((entry) => typeof entry !== "string")) {
    return { ok: false, error: "Response recommendedActions must be an array of strings" };
  }
  if (!Array.isArray(raw.issues)) {
    return { ok: false, error: "Response issues must be an array" };
  }
  if (typeof raw.asOf !== "string" || !raw.asOf.trim()) {
    return { ok: false, error: "Response asOf must be a non-empty string" };
  }
  if (raw.warnings !== undefined && (!Array.isArray(raw.warnings) || raw.warnings.some((entry) => typeof entry !== "string"))) {
    return { ok: false, error: "Response warnings must be an array of strings when provided" };
  }

  const issues: ShopifyAttentionIssue[] = [];
  for (const entry of raw.issues) {
    const parsed = parseIssue(entry);
    if (!parsed.ok) {
      return parsed;
    }
    issues.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      openingLine: raw.openingLine.trim(),
      recommendedActions: raw.recommendedActions.map((entry) => entry.trim()),
      issues,
      asOf: raw.asOf.trim(),
      ...(raw.warnings ? { warnings: raw.warnings.map((entry) => entry.trim()) } : {}),
    },
  };
}
