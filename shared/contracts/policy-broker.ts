import {
  parseShopifyAttentionRequest,
  parseShopifyAttentionResponse,
  type ShopifyAttentionRequest,
  type ShopifyAttentionResponse,
} from "./shopify-attention.js";
import {
  parseShopifyBriefContextRequest,
  parseShopifyBriefContextResponse,
  type ShopifyBriefContextRequest,
  type ShopifyBriefContextResponse,
} from "./shopify-brief-context.js";
import {
  parseShopifyChangesRequest,
  parseShopifyChangesResponse,
  type ShopifyChangesRequest,
  type ShopifyChangesResponse,
} from "./shopify-changes.js";
import {
  parseShopifyGetRequest,
  parseShopifyGetResponse,
  type ShopifyGetRequest,
  type ShopifyGetResponse,
} from "./shopify-get.js";
import {
  parseShopifyInventoryRequest,
  parseShopifyInventoryResponse,
  type ShopifyInventoryRequest,
  type ShopifyInventoryResponse,
} from "./shopify-inventory.js";
import {
  parseShopifyMetricsRequest,
  parseShopifyMetricsResponse,
  type ShopifyMetricsRequest,
  type ShopifyMetricsResponse,
} from "./shopify-metrics.js";
import {
  parseShopifyOrdersRequest,
  parseShopifyOrdersResponse,
  type ShopifyOrdersRequest,
  type ShopifyOrdersResponse,
} from "./shopify-orders.js";
import {
  parseShopifyProductsRequest,
  parseShopifyProductsResponse,
  type ShopifyProductsRequest,
  type ShopifyProductsResponse,
} from "./shopify-products.js";
import {
  parseShopifySearchRequest,
  parseShopifySearchResponse,
  type ShopifySearchRequest,
  type ShopifySearchResponse,
} from "./shopify-search.js";
import {
  parseShopifyStatusRequest,
  parseShopifyStatusResponse,
  type ShopifyStatusRequest,
  type ShopifyStatusResponse,
} from "./shopify-status.js";

export type PolicyDecision = "allow" | "deny" | "pending";

export type PolicyActor = {
  runtime: string;
  channel?: string;
  subject?: string;
  sessionId?: string;
};

export type PolicyExecuteRequest = {
  operation: string;
  actor: PolicyActor;
  input?: unknown;
};

export type PolicyExecuteResponse = {
  decision: PolicyDecision;
  operation: string;
  message: string;
  result?: unknown;
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parsePolicyActor(raw: unknown): ParseSuccess<PolicyActor> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "actor must be a JSON object" };
  }
  if (typeof raw.runtime !== "string" || !raw.runtime.trim()) {
    return { ok: false, error: "actor.runtime is required" };
  }
  if (raw.channel !== undefined && typeof raw.channel !== "string") {
    return { ok: false, error: "actor.channel must be a string when provided" };
  }
  if (raw.subject !== undefined && typeof raw.subject !== "string") {
    return { ok: false, error: "actor.subject must be a string when provided" };
  }
  if (raw.sessionId !== undefined && typeof raw.sessionId !== "string") {
    return { ok: false, error: "actor.sessionId must be a string when provided" };
  }

  return {
    ok: true,
    value: {
      runtime: raw.runtime.trim(),
      ...(typeof raw.channel === "string" && raw.channel.trim() ? { channel: raw.channel.trim() } : {}),
      ...(typeof raw.subject === "string" && raw.subject.trim() ? { subject: raw.subject.trim() } : {}),
      ...(typeof raw.sessionId === "string" && raw.sessionId.trim() ? { sessionId: raw.sessionId.trim() } : {}),
    },
  };
}

export function parsePolicyExecuteRequest(raw: unknown): ParseSuccess<PolicyExecuteRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  if (typeof raw.operation !== "string" || !raw.operation.trim()) {
    return { ok: false, error: "operation is required" };
  }

  const actor = parsePolicyActor(raw.actor);
  if (!actor.ok) {
    return actor;
  }

  return {
    ok: true,
    value: {
      operation: raw.operation.trim(),
      actor: actor.value,
      ...(Object.prototype.hasOwnProperty.call(raw, "input") ? { input: raw.input } : {}),
    },
  };
}

export function parsePolicyExecuteResponse(raw: unknown): ParseSuccess<PolicyExecuteResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (raw.decision !== "allow" && raw.decision !== "deny" && raw.decision !== "pending") {
    return { ok: false, error: "decision must be allow, deny, or pending" };
  }
  if (typeof raw.operation !== "string" || !raw.operation.trim()) {
    return { ok: false, error: "operation is required" };
  }
  if (typeof raw.message !== "string") {
    return { ok: false, error: "message must be a string" };
  }

  return {
    ok: true,
    value: {
      decision: raw.decision,
      operation: raw.operation.trim(),
      message: raw.message,
      ...(Object.prototype.hasOwnProperty.call(raw, "result") ? { result: raw.result } : {}),
    },
  };
}

export function parsePolicyBrokerShopifyStatusInput(raw: unknown): ParseSuccess<ShopifyStatusRequest> | ParseFailure {
  return parseShopifyStatusRequest(raw);
}

export function parsePolicyBrokerShopifyStatusResult(raw: unknown): ParseSuccess<ShopifyStatusResponse> | ParseFailure {
  return parseShopifyStatusResponse(raw);
}

export function parsePolicyBrokerShopifyAttentionInput(
  raw: unknown,
): ParseSuccess<ShopifyAttentionRequest> | ParseFailure {
  return parseShopifyAttentionRequest(raw);
}

export function parsePolicyBrokerShopifyAttentionResult(
  raw: unknown,
): ParseSuccess<ShopifyAttentionResponse> | ParseFailure {
  return parseShopifyAttentionResponse(raw);
}

export function parsePolicyBrokerShopifyBriefContextInput(
  raw: unknown,
): ParseSuccess<ShopifyBriefContextRequest> | ParseFailure {
  return parseShopifyBriefContextRequest(raw);
}

export function parsePolicyBrokerShopifyBriefContextResult(
  raw: unknown,
): ParseSuccess<ShopifyBriefContextResponse> | ParseFailure {
  return parseShopifyBriefContextResponse(raw);
}

export function parsePolicyBrokerShopifyChangesInput(raw: unknown): ParseSuccess<ShopifyChangesRequest> | ParseFailure {
  return parseShopifyChangesRequest(raw);
}

export function parsePolicyBrokerShopifyChangesResult(raw: unknown): ParseSuccess<ShopifyChangesResponse> | ParseFailure {
  return parseShopifyChangesResponse(raw);
}

export function parsePolicyBrokerShopifyGetInput(raw: unknown): ParseSuccess<ShopifyGetRequest> | ParseFailure {
  return parseShopifyGetRequest(raw);
}

export function parsePolicyBrokerShopifyGetResult(raw: unknown): ParseSuccess<ShopifyGetResponse> | ParseFailure {
  return parseShopifyGetResponse(raw);
}

export function parsePolicyBrokerShopifyProductsInput(raw: unknown): ParseSuccess<ShopifyProductsRequest> | ParseFailure {
  return parseShopifyProductsRequest(raw);
}

export function parsePolicyBrokerShopifyProductsResult(
  raw: unknown,
): ParseSuccess<ShopifyProductsResponse> | ParseFailure {
  return parseShopifyProductsResponse(raw);
}

export function parsePolicyBrokerShopifyMetricsInput(raw: unknown): ParseSuccess<ShopifyMetricsRequest> | ParseFailure {
  return parseShopifyMetricsRequest(raw);
}

export function parsePolicyBrokerShopifyMetricsResult(raw: unknown): ParseSuccess<ShopifyMetricsResponse> | ParseFailure {
  return parseShopifyMetricsResponse(raw);
}

export function parsePolicyBrokerShopifyInventoryInput(
  raw: unknown,
): ParseSuccess<ShopifyInventoryRequest> | ParseFailure {
  return parseShopifyInventoryRequest(raw);
}

export function parsePolicyBrokerShopifyInventoryResult(
  raw: unknown,
): ParseSuccess<ShopifyInventoryResponse> | ParseFailure {
  return parseShopifyInventoryResponse(raw);
}

export function parsePolicyBrokerShopifyOrdersInput(raw: unknown): ParseSuccess<ShopifyOrdersRequest> | ParseFailure {
  return parseShopifyOrdersRequest(raw);
}

export function parsePolicyBrokerShopifyOrdersResult(raw: unknown): ParseSuccess<ShopifyOrdersResponse> | ParseFailure {
  return parseShopifyOrdersResponse(raw);
}

export function parsePolicyBrokerShopifySearchInput(raw: unknown): ParseSuccess<ShopifySearchRequest> | ParseFailure {
  return parseShopifySearchRequest(raw);
}

export function parsePolicyBrokerShopifySearchResult(raw: unknown): ParseSuccess<ShopifySearchResponse> | ParseFailure {
  return parseShopifySearchResponse(raw);
}
