import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const normalizeWebhookPathMock = vi.hoisted(() => vi.fn());
const rejectNonPostWebhookRequestMock = vi.hoisted(() => vi.fn());
const readRequestBodyWithLimitMock = vi.hoisted(() => vi.fn());
const isRequestBodyLimitErrorMock = vi.hoisted(() => vi.fn());
const requestBodyErrorToTextMock = vi.hoisted(() => vi.fn());

const resolveSecretRefMock = vi.hoisted(() => vi.fn());
const scheduleDebouncedSyncMock = vi.hoisted(() => vi.fn());
const handleUninstallMock = vi.hoisted(() => vi.fn());
const ensureStorageLayoutMock = vi.hoisted(() => vi.fn());
const createAuditLoggerMock = vi.hoisted(() => vi.fn());
const logWebhookMock = vi.hoisted(() => vi.fn());
const generateReplayKeyMock = vi.hoisted(() => vi.fn());
const isReplayMock = vi.hoisted(() => vi.fn());
const markReplayMock = vi.hoisted(() => vi.fn());

vi.mock("openclaw/plugin-sdk", () => ({
  normalizeWebhookPath: normalizeWebhookPathMock,
  rejectNonPostWebhookRequest: rejectNonPostWebhookRequestMock,
  readRequestBodyWithLimit: readRequestBodyWithLimitMock,
  isRequestBodyLimitError: isRequestBodyLimitErrorMock,
  requestBodyErrorToText: requestBodyErrorToTextMock,
}));

vi.mock("./secrets.js", () => ({
  resolveSecretRef: resolveSecretRefMock,
}));

vi.mock("./sync-debounced.js", () => ({
  scheduleDebouncedSync: scheduleDebouncedSyncMock,
}));

vi.mock("./uninstall.js", () => ({
  handleUninstall: handleUninstallMock,
}));

vi.mock("./storage.js", () => ({
  ensureStorageLayout: ensureStorageLayoutMock,
}));

vi.mock("./audit.js", () => ({
  createAuditLogger: createAuditLoggerMock,
}));

vi.mock("./webhook-replay.js", () => ({
  generateReplayKey: generateReplayKeyMock,
  isReplay: isReplayMock,
  markReplay: markReplayMock,
}));

import { handleShopifyWebhookRequest, verifyShopifyHmac } from "./webhook.js";

type HandlerDeps = Parameters<typeof handleShopifyWebhookRequest>[2];

function makeReq(
  overrides: Partial<IncomingMessage> & { headers?: IncomingMessage["headers"] } = {},
): IncomingMessage {
  const req = {
    method: "POST",
    url: "/webhooks/shopify",
    headers: {},
    ...overrides,
  };
  return req as IncomingMessage;
}

function makeRes(): ServerResponse & { end: ReturnType<typeof vi.fn> } {
  const end = vi.fn();
  return { statusCode: 200, end } as unknown as ServerResponse & { end: ReturnType<typeof vi.fn> };
}

function makeDeps(overrides: Partial<HandlerDeps> = {}): HandlerDeps {
  return {
    config: {
      storeDomain: "test.myshopify.com",
      webhooks: {
        enabled: true,
        secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" },
      },
    },
    logger: {
      warn: vi.fn(),
      error: vi.fn(),
    },
    ...overrides,
  };
}

describe("webhook handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    normalizeWebhookPathMock.mockImplementation((rawPath: string) => {
      const trimmed = String(rawPath ?? "/").trim();
      if (!trimmed) return "/";
      return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    });

    rejectNonPostWebhookRequestMock.mockImplementation(
      (req: IncomingMessage, res: ServerResponse) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          (res.end as (value?: string) => void)("Method Not Allowed");
          return true;
        }
        return false;
      },
    );

    readRequestBodyWithLimitMock.mockResolvedValue('{"id":1}');
    isRequestBodyLimitErrorMock.mockReturnValue(false);
    requestBodyErrorToTextMock.mockImplementation((code: string) => `Body error: ${code}`);

    resolveSecretRefMock.mockResolvedValue({ value: "top-secret" });
    scheduleDebouncedSyncMock.mockResolvedValue(undefined);
    handleUninstallMock.mockResolvedValue({ removed: true, path: "/tmp/shopify/store" });
    generateReplayKeyMock.mockReturnValue("replay-key");
    isReplayMock.mockResolvedValue(false);
    markReplayMock.mockResolvedValue(undefined);

    ensureStorageLayoutMock.mockResolvedValue({
      baseDir: "/tmp/shopify",
      snapshotsDir: "/tmp/shopify/snapshots",
      auditDir: "/tmp/shopify/audit",
    });
    logWebhookMock.mockResolvedValue(undefined);
    createAuditLoggerMock.mockReturnValue({ logWebhook: logWebhookMock });
  });

  it("verifyShopifyHmac returns true for a valid signature", () => {
    const rawBody = '{"id":123}';
    const secret = "top-secret";
    const signature = crypto
      .createHmac("sha256", secret)
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");

    expect(verifyShopifyHmac(rawBody, signature, secret)).toBe(true);
  });

  it("verifyShopifyHmac returns false for an invalid signature", () => {
    expect(verifyShopifyHmac('{"id":123}', "invalid-signature", "top-secret")).toBe(false);
  });

  it("handles valid webhook request and schedules debounced sync", async () => {
    const rawBody = '{"id":1}';
    readRequestBodyWithLimitMock.mockResolvedValue(rawBody);
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(200);
    expect(res.end).toHaveBeenCalledWith("ok");
    expect(readRequestBodyWithLimitMock).toHaveBeenCalledWith(req, {
      maxBytes: 1_048_576,
      timeoutMs: 4_000,
    });
    expect(isReplayMock).toHaveBeenCalledWith("test.myshopify.com", "replay-key");
    expect(markReplayMock).toHaveBeenCalledWith("test.myshopify.com", "replay-key");
    expect(scheduleDebouncedSyncMock).toHaveBeenCalledWith(
      "test.myshopify.com",
      "webhook:orders/create",
    );
    expect(handleUninstallMock).not.toHaveBeenCalled();
  });

  it("returns 400 when required headers are missing", async () => {
    const req = makeReq({
      headers: {
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": "sig",
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(400);
    expect(res.end).toHaveBeenCalledWith("Missing required Shopify headers");
    expect(readRequestBodyWithLimitMock).not.toHaveBeenCalled();
  });

  it("returns 401 when signature header is missing", async () => {
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(401);
    expect(res.end).toHaveBeenCalledWith("Missing Shopify signature");
    expect(readRequestBodyWithLimitMock).not.toHaveBeenCalled();
  });

  it("returns 401 when signature is invalid", async () => {
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": "bad-signature",
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(401);
    expect(res.end).toHaveBeenCalledWith("Invalid Shopify signature");
    expect(scheduleDebouncedSyncMock).not.toHaveBeenCalled();
  });

  it("returns 401 when x-shopify-shop-domain does not match configured storeDomain", async () => {
    const rawBody = '{"id":1}';
    readRequestBodyWithLimitMock.mockResolvedValue(rawBody);
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "other-store.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(401);
    expect(res.end).toHaveBeenCalledWith("Unexpected Shopify shop domain");
    expect(scheduleDebouncedSyncMock).not.toHaveBeenCalled();
    expect(handleUninstallMock).not.toHaveBeenCalled();
  });

  it("returns 200 without scheduling sync on replay", async () => {
    const rawBody = '{"id":1}';
    readRequestBodyWithLimitMock.mockResolvedValue(rawBody);
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    isReplayMock.mockResolvedValue(true);
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(200);
    expect(res.end).toHaveBeenCalledWith("ok");
    expect(markReplayMock).not.toHaveBeenCalled();
    expect(scheduleDebouncedSyncMock).not.toHaveBeenCalled();
  });

  it("returns false when webhooks are disabled", async () => {
    const req = makeReq();
    const res = makeRes();
    const deps = makeDeps({
      config: { storeDomain: "test.myshopify.com", webhooks: { enabled: false } },
    });

    const handled = await handleShopifyWebhookRequest(req, res, deps);

    expect(handled).toBe(false);
    expect(readRequestBodyWithLimitMock).not.toHaveBeenCalled();
    expect(resolveSecretRefMock).not.toHaveBeenCalled();
  });

  it("returns 405 for non-POST requests", async () => {
    const req = makeReq({
      method: "GET",
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(405);
    expect(res.end).toHaveBeenCalledWith("Method Not Allowed");
    expect(readRequestBodyWithLimitMock).not.toHaveBeenCalled();
  });

  it("returns request body limit status when body is too large", async () => {
    const rawBody = '{"id":1}';
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();
    const limitError = { statusCode: 413, code: "PAYLOAD_TOO_LARGE" };
    readRequestBodyWithLimitMock.mockRejectedValue(limitError);
    isRequestBodyLimitErrorMock.mockImplementation(
      (error: unknown) => (error as { code?: string })?.code === "PAYLOAD_TOO_LARGE",
    );
    requestBodyErrorToTextMock.mockReturnValue("Payload Too Large");

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(413);
    expect(res.end).toHaveBeenCalledWith("Payload Too Large");
    expect(resolveSecretRefMock).not.toHaveBeenCalled();
  });

  it("returns generic body error text when request body read fails", async () => {
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": "sig",
      },
    });
    const res = makeRes();
    readRequestBodyWithLimitMock.mockRejectedValue(new Error("socket hang up: internal parser detail"));
    isRequestBodyLimitErrorMock.mockReturnValue(false);

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(400);
    expect(res.end).toHaveBeenCalledWith("Invalid webhook request body");
  });

  it("returns false when request path does not match webhook path", async () => {
    const req = makeReq({
      url: "/not-webhook",
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": "sig",
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(false);
    expect(rejectNonPostWebhookRequestMock).not.toHaveBeenCalled();
    expect(readRequestBodyWithLimitMock).not.toHaveBeenCalled();
  });

  it("routes app/uninstalled topic to uninstall handler without scheduling sync", async () => {
    const rawBody = '{"id":1}';
    readRequestBodyWithLimitMock.mockResolvedValue(rawBody);
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    const req = makeReq({
      headers: {
        "x-shopify-topic": "  APP/UNINSTALLED  ",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(200);
    expect(handleUninstallMock).toHaveBeenCalledWith(
      "test.myshopify.com",
      expect.objectContaining({
        warn: expect.any(Function),
        error: expect.any(Function),
      }),
    );
    expect(scheduleDebouncedSyncMock).not.toHaveBeenCalled();
  });

  it("routes non-uninstall topics to debounced sync without uninstall handler", async () => {
    const rawBody = '{"id":1}';
    readRequestBodyWithLimitMock.mockResolvedValue(rawBody);
    const signature = crypto
      .createHmac("sha256", "top-secret")
      .update(Buffer.from(rawBody, "utf8"))
      .digest("base64");
    const req = makeReq({
      headers: {
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
        "x-shopify-hmac-sha256": signature,
      },
    });
    const res = makeRes();

    const handled = await handleShopifyWebhookRequest(req, res, makeDeps());

    expect(handled).toBe(true);
    expect(res.statusCode).toBe(200);
    expect(scheduleDebouncedSyncMock).toHaveBeenCalledWith(
      "test.myshopify.com",
      "webhook:orders/create",
    );
    expect(handleUninstallMock).not.toHaveBeenCalled();
  });
});
