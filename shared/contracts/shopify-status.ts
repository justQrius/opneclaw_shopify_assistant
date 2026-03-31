export type ShopifyStatusRequest = {
  stateDir?: string;
};

export type ShopifyStatusResponse = {
  ok: boolean;
  text: string;
  details?: unknown;
};

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseShopifyStatusRequest(raw: unknown): ParseSuccess<ShopifyStatusRequest> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: {} };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const stateDir = raw.stateDir;
  if (stateDir !== undefined && typeof stateDir !== "string") {
    return { ok: false, error: "stateDir must be a string when provided" };
  }

  return {
    ok: true,
    value: {
      ...(typeof stateDir === "string" && stateDir.trim() ? { stateDir: stateDir.trim() } : {}),
    },
  };
}

export function parseShopifyStatusResponse(raw: unknown): ParseSuccess<ShopifyStatusResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (typeof raw.ok !== "boolean") {
    return { ok: false, error: "Response ok must be a boolean" };
  }
  if (typeof raw.text !== "string") {
    return { ok: false, error: "Response text must be a string" };
  }

  return {
    ok: true,
    value: {
      ok: raw.ok,
      text: raw.text,
      ...(Object.prototype.hasOwnProperty.call(raw, "details") ? { details: raw.details } : {}),
    },
  };
}
