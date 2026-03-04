import { describe, expect, it, vi } from "vitest";
import type { ShopifyClient } from "./client.js";
import {
  buildWebhookCallbackUrl,
  REQUIRED_WEBHOOK_TOPICS,
  setupWebhookSubscriptions,
} from "./webhook-setup.js";

type MockResponse = {
  data?: unknown;
  errors?: Array<{ message: string }>;
};

type MockClient = {
  request: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
};

function makeMockClient(handler: (query: string, vars?: Record<string, unknown>) => MockResponse | Promise<MockResponse>): MockClient {
  return {
    request: vi.fn(async (query: string, vars?: Record<string, unknown>) => handler(query, vars)),
    close: vi.fn(async () => undefined),
  };
}

describe("webhook setup module", () => {
  it("buildWebhookCallbackUrl normalizes path and requires https", () => {
    const callback = buildWebhookCallbackUrl({
      webhookPublicUrl: " https://example.com/ ",
      webhookPath: "/webhooks/shopify/",
    });
    expect(callback).toBe("https://example.com/webhooks/shopify");

    expect(() =>
      buildWebhookCallbackUrl({
        webhookPublicUrl: "http://example.com",
        webhookPath: "/webhooks/shopify",
      })
    ).toThrow(/https/i);
  });

  it("setupWebhookSubscriptions skips existing topic+callback subscriptions", async () => {
    const createdTopics: string[] = [];
    const client = makeMockClient((query, vars) => {
      if (query.includes("webhookSubscriptions(")) {
        return {
          data: {
            webhookSubscriptions: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  id: "gid://shopify/WebhookSubscription/1",
                  topic: "PRODUCTS_UPDATE",
                  endpoint: { __typename: "WebhookHttpEndpoint", callbackUrl: "https://example.com/webhooks/shopify/" },
                },
              ],
            },
          },
        };
      }

      createdTopics.push(String(vars?.topic ?? ""));
      return {
        data: {
          webhookSubscriptionCreate: {
            webhookSubscription: { id: `gid://shopify/WebhookSubscription/${createdTopics.length + 1}` },
            userErrors: [],
          },
        },
      };
    });

    const result = await setupWebhookSubscriptions(
      {
        storeDomain: "test.myshopify.com",
        adminApiToken: "token",
        webhookPublicUrl: "https://example.com",
      },
      // Inject a client to keep this unit test hermetic.
      { createClient: () => client as unknown as ShopifyClient }
    );

    const productsUpdate = result.results.find((r) => r.topic === "PRODUCTS_UPDATE");
    expect(productsUpdate).toMatchObject({ ok: true, action: "existing" });
    expect(createdTopics).toEqual(["ORDERS_CREATE", "ORDERS_UPDATED", "APP_UNINSTALLED"]);
    expect(client.close).toHaveBeenCalledTimes(1);
  });

  it("returns failed results for all topics when listing existing webhooks fails", async () => {
    const client = makeMockClient((query) => {
      if (query.includes("webhookSubscriptions(")) {
        throw new Error("network exploded");
      }
      return { data: {} };
    });

    const result = await setupWebhookSubscriptions(
      {
        storeDomain: "test.myshopify.com",
        adminApiToken: "token",
        webhookPublicUrl: "https://example.com",
      },
      { createClient: () => client as unknown as ShopifyClient }
    );

    expect(result.results).toHaveLength(REQUIRED_WEBHOOK_TOPICS.length);
    expect(result.results.every((r) => r.ok === false && r.action === "failed")).toBe(true);
    expect(result.results[0]?.error).toContain("Failed to list existing webhook subscriptions");
  });

  it("captures GraphQL userErrors per topic as failed entries", async () => {
    const client = makeMockClient((query, vars) => {
      if (query.includes("webhookSubscriptions(")) {
        return {
          data: {
            webhookSubscriptions: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        };
      }

      const topic = String(vars?.topic ?? "");
      if (topic === "ORDERS_CREATE") {
        return {
          data: {
            webhookSubscriptionCreate: {
              webhookSubscription: null,
              userErrors: [{ field: ["topic"], message: "Topic not allowed" }],
            },
          },
        };
      }

      return {
        data: {
          webhookSubscriptionCreate: {
            webhookSubscription: { id: `gid://shopify/WebhookSubscription/${topic}` },
            userErrors: [],
          },
        },
      };
    });

    const result = await setupWebhookSubscriptions(
      {
        storeDomain: "test.myshopify.com",
        adminApiToken: "token",
        webhookPublicUrl: "https://example.com",
      },
      { createClient: () => client as unknown as ShopifyClient }
    );

    const failed = result.results.find((r) => r.topic === "ORDERS_CREATE");
    expect(failed).toMatchObject({ ok: false, action: "failed" });
    expect(failed?.error).toContain("Topic not allowed");

    const createdCount = result.results.filter((r) => r.action === "created").length;
    expect(createdCount).toBe(3);
  });

  it("captures transport/graphql errors from create mutation as failed result", async () => {
    const client = makeMockClient((query, vars) => {
      if (query.includes("webhookSubscriptions(")) {
        return {
          data: {
            webhookSubscriptions: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        };
      }

      const topic = String(vars?.topic ?? "");
      if (topic === "ORDERS_UPDATED") {
        return { errors: [{ message: "throttled" }] };
      }

      return {
        data: {
          webhookSubscriptionCreate: {
            webhookSubscription: { id: `gid://shopify/WebhookSubscription/${topic}` },
            userErrors: [],
          },
        },
      };
    });

    const result = await setupWebhookSubscriptions(
      {
        storeDomain: "test.myshopify.com",
        adminApiToken: "token",
        webhookPublicUrl: "https://example.com",
      },
      { createClient: () => client as unknown as ShopifyClient }
    );

    const failed = result.results.find((r) => r.topic === "ORDERS_UPDATED");
    expect(failed).toMatchObject({ ok: false, action: "failed" });
    expect(failed?.error).toContain("throttled");
  });

  it("supports dryRun by reporting planned topics without create mutations", async () => {
    const createdTopics: string[] = [];
    const client = makeMockClient((query, vars) => {
      if (query.includes("webhookSubscriptions(")) {
        return {
          data: {
            webhookSubscriptions: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        };
      }

      createdTopics.push(String(vars?.topic ?? ""));
      return {
        data: {
          webhookSubscriptionCreate: {
            webhookSubscription: { id: "gid://shopify/WebhookSubscription/never-used" },
            userErrors: [],
          },
        },
      };
    });

    const result = await setupWebhookSubscriptions(
      {
        storeDomain: "test.myshopify.com",
        adminApiToken: "token",
        webhookPublicUrl: "https://example.com",
        dryRun: true,
      },
      { createClient: () => client as unknown as ShopifyClient }
    );

    expect(createdTopics).toHaveLength(0);
    expect(result.results).toHaveLength(REQUIRED_WEBHOOK_TOPICS.length);
    expect(result.results.every((r) => r.action === "planned" && r.ok)).toBe(true);
  });
});
