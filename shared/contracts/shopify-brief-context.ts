import type { ShopifyAttentionIssue } from "./shopify-attention.js";

export type ShopifyBriefContextRequest = Record<string, never>;

export type ShopifyBriefContextIssue = ShopifyAttentionIssue;

export type ShopifyBriefContextResponse = {
  ok: boolean;
  text: string;
  generatedAt: string;
  openingLine: string;
  issueCount: number;
  topIssueTitle?: string;
  issues: ShopifyBriefContextIssue[];
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseIssue(raw: unknown): ParseSuccess<ShopifyBriefContextIssue> | ParseFailure {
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

export function parseShopifyBriefContextRequest(
  raw: unknown,
): ParseSuccess<ShopifyBriefContextRequest> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: {} };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  if (Object.keys(raw).length > 0) {
    return { ok: false, error: "Request body must be empty" };
  }
  return { ok: true, value: {} };
}

export function parseShopifyBriefContextResponse(
  raw: unknown,
): ParseSuccess<ShopifyBriefContextResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }
  if (typeof raw.generatedAt !== "string" || !raw.generatedAt.trim()) {
    return { ok: false, error: "Response generatedAt must be a non-empty string" };
  }
  if (typeof raw.openingLine !== "string" || !raw.openingLine.trim()) {
    return { ok: false, error: "Response openingLine must be a non-empty string" };
  }
  if (typeof raw.issueCount !== "number" || !Number.isInteger(raw.issueCount) || raw.issueCount < 0) {
    return { ok: false, error: "Response issueCount must be a non-negative integer" };
  }
  if (raw.topIssueTitle !== undefined && (typeof raw.topIssueTitle !== "string" || !raw.topIssueTitle.trim())) {
    return { ok: false, error: "Response topIssueTitle must be a non-empty string when provided" };
  }
  if (!Array.isArray(raw.issues)) {
    return { ok: false, error: "Response issues must be an array" };
  }

  const issues: ShopifyBriefContextIssue[] = [];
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
      generatedAt: raw.generatedAt.trim(),
      openingLine: raw.openingLine.trim(),
      issueCount: raw.issueCount,
      ...(typeof raw.topIssueTitle === "string" && raw.topIssueTitle.trim()
        ? { topIssueTitle: raw.topIssueTitle.trim() }
        : {}),
      issues,
    },
  };
}
