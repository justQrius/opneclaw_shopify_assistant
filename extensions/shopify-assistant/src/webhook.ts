import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  isRequestBodyLimitError,
  normalizeWebhookPath,
  readRequestBodyWithLimit,
  rejectNonPostWebhookRequest,
  requestBodyErrorToText,
} from "openclaw/plugin-sdk";
import type { SecretRef } from "openclaw/plugin-sdk";
import { createAuditLogger } from "./audit.js";
import { resolveSecretRef } from "./secrets.js";
import { scheduleDebouncedSync } from "./sync-debounced.js";
import { handleUninstall } from "./uninstall.js";
import { ensureStorageLayout } from "./storage.js";
import { generateReplayKey, isReplay, markReplay } from "./webhook-replay.js";
import { mapShopifyTopicToPolicyTopic } from "./notification-policy.js";
import { normalizeStoreDomain } from "./utils.js";

const WEBHOOK_MAX_BYTES = 1_048_576;
const WEBHOOK_TIMEOUT_MS = 4_000;
const DEFAULT_WEBHOOK_PATH = "/webhooks/shopify";

type ShopifyWebhookConfig = {
  enabled?: boolean;
  secret?: SecretRef;
  path?: string;
};

export type ShopifyWebhookHandlerConfig = {
  storeDomain: string;
  webhooks?: ShopifyWebhookConfig;
};

export type ShopifyWebhookHandlerDeps = {
  config: ShopifyWebhookHandlerConfig;
  logger?: {
    warn?: (...args: unknown[]) => void;
    error?: (...args: unknown[]) => void;
  };
};

function getHeader(headers: IncomingMessage["headers"], name: string): string | null {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) {
    const first = value[0]?.trim();
    return first ? first : null;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function timingSafeEqualString(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");

  if (leftBuffer.length !== rightBuffer.length) {
    const length = Math.max(1, leftBuffer.length, rightBuffer.length);
    const paddedLeft = Buffer.alloc(length);
    const paddedRight = Buffer.alloc(length);
    leftBuffer.copy(paddedLeft);
    rightBuffer.copy(paddedRight);
    crypto.timingSafeEqual(paddedLeft, paddedRight);
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyShopifyHmac(rawBody: string, signature: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(Buffer.from(rawBody, "utf8"))
    .digest("base64");

  return timingSafeEqualString(signature, expectedSignature);
}

async function writeWebhookIngestAudit(params: {
  storeDomain: string;
  topic: string;
  policyTopic: string;
  shopDomain: string;
  processed: boolean;
  ok: boolean;
}): Promise<void> {
  const storeKey = params.storeDomain.toLowerCase();
  const layout = await ensureStorageLayout(storeKey);
  const audit = createAuditLogger(layout, storeKey);
  await audit.logWebhook(
    {
      topic: params.topic,
      policyTopic: params.policyTopic,
      shopDomain: params.shopDomain,
      processed: params.processed,
    },
    params.ok,
  );
}

export async function handleShopifyWebhookRequest(
  req: IncomingMessage,
  res: ServerResponse,
  deps: ShopifyWebhookHandlerDeps,
): Promise<boolean> {
  const config = deps.config;
  const logger = deps.logger;
  const webhooks = config.webhooks;
  const configuredStoreDomain = normalizeStoreDomain(config.storeDomain);

  if (webhooks?.enabled !== true) {
    return false;
  }

  if (!configuredStoreDomain) {
    logger?.error?.("[shopify-assistant] Invalid configured storeDomain for webhook handling", {
      storeDomain: config.storeDomain,
    });
    res.statusCode = 500;
    res.end("Webhook handler misconfigured");
    return true;
  }

  const webhookPath = normalizeWebhookPath(webhooks.path ?? DEFAULT_WEBHOOK_PATH);
  const reqUrl = new URL(req.url ?? "/", "http://localhost");
  if (normalizeWebhookPath(reqUrl.pathname) !== webhookPath) {
    return false;
  }

  if (rejectNonPostWebhookRequest(req, res)) {
    return true;
  }

  const topic = getHeader(req.headers, "x-shopify-topic");
  const shopDomain = getHeader(req.headers, "x-shopify-shop-domain");
  const signature = getHeader(req.headers, "x-shopify-hmac-sha256");

  if (!topic || !shopDomain) {
    res.statusCode = 400;
    res.end("Missing required Shopify headers");
    return true;
  }

  if (!signature) {
    res.statusCode = 401;
    res.end("Missing Shopify signature");
    return true;
  }

  let rawBody = "";
  try {
    rawBody = await readRequestBodyWithLimit(req, {
      maxBytes: WEBHOOK_MAX_BYTES,
      timeoutMs: WEBHOOK_TIMEOUT_MS,
    });
  } catch (error) {
    if (isRequestBodyLimitError(error)) {
      res.statusCode = error.statusCode;
      res.end(requestBodyErrorToText(error.code));
      return true;
    }
    logger?.warn?.("[shopify-assistant] Failed to read webhook request body", error);
    res.statusCode = 400;
    res.end("Invalid webhook request body");
    return true;
  }

  let secret = "";
  try {
    if (!webhooks.secret) {
      res.statusCode = 500;
      res.end("Webhook secret is not configured");
      return true;
    }
    ({ value: secret } = await resolveSecretRef(webhooks.secret));
  } catch (error) {
    logger?.error?.("[shopify-assistant] Failed to resolve webhook secret", error);
    res.statusCode = 500;
    res.end("Webhook secret resolution failed");
    return true;
  }

  if (!verifyShopifyHmac(rawBody, signature, secret)) {
    res.statusCode = 401;
    res.end("Invalid Shopify signature");
    return true;
  }

  const normalizedShopDomain = shopDomain.trim().toLowerCase();
  if (normalizedShopDomain !== configuredStoreDomain) {
    logger?.warn?.("[shopify-assistant] Rejected webhook for unexpected shop domain", {
      receivedShopDomain: normalizedShopDomain,
      expectedStoreDomain: configuredStoreDomain,
      topic,
    });
    res.statusCode = 401;
    res.end("Unexpected Shopify shop domain");
    return true;
  }

  const storeKey = configuredStoreDomain;
  const replayKey = generateReplayKey(topic, normalizedShopDomain, rawBody);

  let replayDetected = false;
  try {
    replayDetected = await isReplay(storeKey, replayKey);
  } catch (error) {
    logger?.warn?.("[shopify-assistant] Failed to check webhook replay store", error);
  }

  if (replayDetected) {
    res.statusCode = 200;
    res.end("ok");
    const policyTopic = mapShopifyTopicToPolicyTopic(topic);
    void writeWebhookIngestAudit({
      storeDomain: configuredStoreDomain,
      topic,
      policyTopic,
      shopDomain: normalizedShopDomain,
      processed: false,
      ok: true,
    }).catch((error) => {
      logger?.warn?.("[shopify-assistant] Failed to write webhook audit event", error);
    });
    return true;
  }

  try {
    await markReplay(storeKey, replayKey);
  } catch (error) {
    logger?.warn?.("[shopify-assistant] Failed to mark webhook replay key", error);
  }

  res.statusCode = 200;
  res.end("ok");

  const normalizedTopic = topic.trim().toLowerCase();
  const policyTopic = mapShopifyTopicToPolicyTopic(topic);
  if (normalizedTopic === "app/uninstalled") {
    await handleUninstall(storeKey, logger);
  } else {
    await scheduleDebouncedSync(storeKey, `webhook:${topic}`);
  }

  void writeWebhookIngestAudit({
    storeDomain: configuredStoreDomain,
    topic,
    policyTopic,
    shopDomain: normalizedShopDomain,
    processed: true,
    ok: true,
  }).catch((error) => {
    logger?.warn?.("[shopify-assistant] Failed to write webhook audit event", error);
  });

  return true;
}
