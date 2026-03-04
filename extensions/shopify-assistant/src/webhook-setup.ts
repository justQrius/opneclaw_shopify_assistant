import {
  createShopifyClient,
  type GraphQLResponse,
  type ShopifyClient,
  ShopifyClientError,
} from "./client.js";
import { toSafeErrorMessage } from "./utils.js";

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const DEFAULT_WEBHOOK_PATH = "/webhooks/shopify";
const MAX_LIST_PAGES = 20;

export const REQUIRED_WEBHOOK_TOPICS = [
  "PRODUCTS_UPDATE",
  "ORDERS_CREATE",
  "ORDERS_UPDATED",
  "APP_UNINSTALLED",
] as const;

export type RequiredWebhookTopic = (typeof REQUIRED_WEBHOOK_TOPICS)[number];

export type SetupWebhookTopicResult = {
  topic: string;
  ok: boolean;
  action: "existing" | "created" | "planned" | "failed";
  id?: string;
  error?: string;
};

export type SetupWebhookSubscriptionsInput = {
  storeDomain: string;
  adminApiToken: string;
  adminApiVersion?: string;
  webhookPublicUrl: string;
  webhookPath?: string;
  topics?: readonly string[];
  dryRun?: boolean;
};

export type SetupWebhookSubscriptionsOutput = {
  callbackUrl: string;
  results: SetupWebhookTopicResult[];
};

type SetupWebhookSubscriptionsDeps = {
  createClient?: (params: {
    storeDomain: string;
    adminApiVersion: string;
    token: string;
  }) => ShopifyClient;
};

type ExistingHttpWebhook = {
  id: string;
  topic: string;
  callbackUrl: string;
};

const QUERY_LIST_WEBHOOK_SUBSCRIPTIONS = `
query ShopifyAssistant_WebhookSubscriptions($first: Int!, $after: String) {
  webhookSubscriptions(first: $first, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id
      topic
      endpoint {
        __typename
        ... on WebhookHttpEndpoint { callbackUrl }
      }
    }
  }
}
`;

const MUTATION_CREATE_WEBHOOK_SUBSCRIPTION = `
mutation ShopifyAssistant_CreateWebhookSubscription(
  $topic: WebhookSubscriptionTopic!,
  $callbackUrl: URL!
) {
  webhookSubscriptionCreate(
    topic: $topic,
    webhookSubscription: {
      callbackUrl: $callbackUrl
      format: JSON
    }
  ) {
    webhookSubscription { id }
    userErrors { field message }
  }
}
`;

type ListWebhookSubscriptionsResponse = {
  webhookSubscriptions?: {
    pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
    nodes?: Array<{
      id?: string;
      topic?: string;
      endpoint?: { __typename?: string; callbackUrl?: string } | null;
    }>;
  };
};

type CreateWebhookSubscriptionResponse = {
  webhookSubscriptionCreate?: {
    webhookSubscription?: { id?: string };
    userErrors?: Array<{ field?: string[]; message?: string }>;
  };
};

function normalizeWebhookPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "/";
  }
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (withSlash.length > 1 && withSlash.endsWith("/")) {
    return withSlash.slice(0, -1);
  }
  return withSlash;
}

function normalizeComparableCallbackUrl(raw: string): string {
  const parsed = new URL(raw.trim());
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }
  parsed.hash = "";
  parsed.search = "";
  if ((parsed.protocol === "https:" && parsed.port === "443") || (parsed.protocol === "http:" && parsed.port === "80")) {
    parsed.port = "";
  }
  return parsed.toString();
}

export function buildWebhookCallbackUrl(params: {
  webhookPublicUrl: string;
  webhookPath?: string;
}): string {
  const rawBaseUrl = params.webhookPublicUrl.trim();
  if (!rawBaseUrl) {
    throw new Error("webhookPublicUrl is required");
  }

  let base: URL;
  try {
    base = new URL(rawBaseUrl);
  } catch {
    throw new Error("webhookPublicUrl must be an absolute URL");
  }

  if (base.protocol !== "https:") {
    throw new Error("webhookPublicUrl must use https");
  }

  const path = normalizeWebhookPath(params.webhookPath ?? DEFAULT_WEBHOOK_PATH);
  const callbackUrl = new URL(path, base);
  callbackUrl.hash = "";
  callbackUrl.search = "";
  return normalizeComparableCallbackUrl(callbackUrl.toString());
}

function normalizeTopics(topics: readonly string[] | undefined): string[] {
  const source = topics && topics.length > 0 ? topics : REQUIRED_WEBHOOK_TOPICS;
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const topic of source) {
    const value = typeof topic === "string" ? topic.trim().toUpperCase() : "";
    if (!value) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    normalized.push(value);
  }

  return normalized;
}

async function listHttpWebhookSubscriptions(client: ShopifyClient): Promise<ExistingHttpWebhook[]> {
  const all: ExistingHttpWebhook[] = [];
  let after: string | null = null;

  for (let page = 0; page < MAX_LIST_PAGES; page++) {
    const response: GraphQLResponse<ListWebhookSubscriptionsResponse> =
      await client.request<ListWebhookSubscriptionsResponse>(QUERY_LIST_WEBHOOK_SUBSCRIPTIONS, {
        first: 100,
        after,
      });

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(
        `GraphQL errors: ${response.errors.map((e) => e.message).join(", ")}`
      );
    }

    const nodes = response.data?.webhookSubscriptions?.nodes ?? [];
    for (const node of nodes) {
      const id = typeof node?.id === "string" ? node.id : "";
      const topic = typeof node?.topic === "string" ? node.topic : "";
      const endpoint = node?.endpoint;
      const callbackUrl =
        endpoint && endpoint.__typename === "WebhookHttpEndpoint" && typeof endpoint.callbackUrl === "string"
          ? endpoint.callbackUrl
          : "";
      if (!id || !topic || !callbackUrl) continue;

      all.push({
        id,
        topic: topic.trim().toUpperCase(),
        callbackUrl: normalizeComparableCallbackUrl(callbackUrl),
      });
    }

    const pageInfo = response.data?.webhookSubscriptions?.pageInfo;
    if (!pageInfo?.hasNextPage || !pageInfo.endCursor) {
      break;
    }
    after = pageInfo.endCursor;
  }

  return all;
}

async function createWebhookSubscription(params: {
  client: ShopifyClient;
  topic: string;
  callbackUrl: string;
}): Promise<SetupWebhookTopicResult> {
  try {
    const response: GraphQLResponse<CreateWebhookSubscriptionResponse> =
      await params.client.request<CreateWebhookSubscriptionResponse>(
        MUTATION_CREATE_WEBHOOK_SUBSCRIPTION,
        {
          topic: params.topic,
          callbackUrl: params.callbackUrl,
        }
      );

    if (response.errors && response.errors.length > 0) {
      return {
        topic: params.topic,
        ok: false,
        action: "failed",
        error: response.errors.map((e) => e.message).join(", "),
      };
    }

    const payload = response.data?.webhookSubscriptionCreate;
    const userErrors = payload?.userErrors ?? [];
    if (userErrors.length > 0) {
      const message = userErrors
        .map((e) => (typeof e.message === "string" ? e.message : "Unknown user error"))
        .join("; ");
      return {
        topic: params.topic,
        ok: false,
        action: "failed",
        error: message,
      };
    }

    const id = payload?.webhookSubscription?.id;
    if (typeof id !== "string" || !id.trim()) {
      return {
        topic: params.topic,
        ok: false,
        action: "failed",
        error: "Webhook created without subscription id",
      };
    }

    return {
      topic: params.topic,
      ok: true,
      action: "created",
      id,
    };
  } catch (err) {
    return {
      topic: params.topic,
      ok: false,
      action: "failed",
      error: toSafeErrorMessage(err),
    };
  }
}

export async function setupWebhookSubscriptions(
  input: SetupWebhookSubscriptionsInput,
  deps: SetupWebhookSubscriptionsDeps = {}
): Promise<SetupWebhookSubscriptionsOutput> {
  const callbackUrl = buildWebhookCallbackUrl({
    webhookPublicUrl: input.webhookPublicUrl,
    webhookPath: input.webhookPath,
  });
  const targetTopics = normalizeTopics(input.topics);
  const adminApiVersion =
    typeof input.adminApiVersion === "string" && input.adminApiVersion.trim()
      ? input.adminApiVersion.trim()
      : DEFAULT_ADMIN_API_VERSION;
  const createClient = deps.createClient ?? createShopifyClient;

  const client = createClient({
    storeDomain: input.storeDomain,
    adminApiVersion,
    token: input.adminApiToken,
  });

  try {
    let existing: ExistingHttpWebhook[];
    try {
      existing = await listHttpWebhookSubscriptions(client);
    } catch (err) {
      const error = `Failed to list existing webhook subscriptions: ${toSafeErrorMessage(err)}`;
      return {
        callbackUrl,
        results: targetTopics.map((topic) => ({
          topic,
          ok: false,
          action: "failed",
          error,
        })),
      };
    }

    const existingByKey = new Map<string, string>();
    for (const entry of existing) {
      const key = `${entry.topic}\n${entry.callbackUrl}`;
      if (!existingByKey.has(key)) {
        existingByKey.set(key, entry.id);
      }
    }

    const results: SetupWebhookTopicResult[] = [];
    for (const topic of targetTopics) {
      const key = `${topic}\n${callbackUrl}`;
      const existingId = existingByKey.get(key);
      if (existingId) {
        results.push({
          topic,
          ok: true,
          action: "existing",
          id: existingId,
        });
        continue;
      }

      if (input.dryRun === true) {
        results.push({
          topic,
          ok: true,
          action: "planned",
        });
        continue;
      }

      results.push(
        await createWebhookSubscription({
          client,
          topic,
          callbackUrl,
        })
      );
    }

    return { callbackUrl, results };
  } finally {
    await client.close().catch(() => undefined);
  }
}
