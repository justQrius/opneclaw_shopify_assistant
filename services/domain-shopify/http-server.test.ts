import { afterEach, describe, expect, it } from "vitest";

import { createDomainShopifyServer } from "./http-server.js";

async function listen(server: ReturnType<typeof createDomainShopifyServer>) {
  await new Promise<void>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve());
    server.on("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("server did not bind to a TCP port");
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

const attentionOk = {
  ok: true as const,
  text: "Store looks stable right now.\n\nAttention Now:\n- No immediate issues detected from the current store data.",
  openingLine: "Store looks stable right now.",
  recommendedActions: ["No urgent action needed right now. Keep monitoring the next sync."],
  issues: [],
  asOf: "2026-04-01T00:00:00.000Z",
};

const briefContextOk = {
  ok: true as const,
  text: "Latest brief context from 2026-04-01\n\nStore needs attention today.\n\nLatest brief issues:\n1. [Critical] unfulfilled_order_aging — 2 open orders are aging past 48h.\n   Evidence: Oldest open orders: #1001 (3d old), #1002 (2d old).\n   Recommended next action: Review fulfillment on #1001 and #1002 first.\n\nUse this as continuity context only. Refresh the relevant current facts before making a current-state claim.",
  generatedAt: "2026-04-01T00:00:00.000Z",
  openingLine: "Store needs attention today.",
  issueCount: 1,
  topIssueTitle: "2 open orders are aging past 48h.",
  issues: [
    {
      kind: "unfulfilled_order_aging" as const,
      severity: "critical" as const,
      title: "2 open orders are aging past 48h.",
      evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
      recommendation: "Review fulfillment on #1001 and #1002 first.",
    },
  ],
};

const inventoryOk = {
  ok: true as const,
  text: "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand",
  items: [
    {
      productTitle: "Green Hoodie",
      variantTitle: "Small",
      onHand: 3,
      state: "low_stock" as const,
      updatedAt: "2026-04-01T00:00:00.000Z",
    },
  ],
  hasMore: false,
  asOf: "2026-04-01T00:00:00.000Z",
  mode: "watch" as const,
};

const emptyComparisonReady = {
  catalogProductCount: 0,
  singleVendorCatalog: true,
  knownDimensions: {
    vendors: { status: "fetched" as const, values: [] },
    productTypes: { status: "fetched" as const, values: [] },
    categories: { status: "fetched" as const, values: [] },
    tags: { status: "fetched" as const, values: [] },
    handles: { status: "fetched" as const, values: [] },
    seoTitles: { status: "fetched" as const, values: [] },
    seoDescriptions: { status: "fetched" as const, values: [] },
    onlineStoreUrls: { status: "fetched" as const, values: [] },
    publishedAt: { status: "fetched" as const, values: [] },
  },
  priceLadder: [],
  unknowns: [
    "Detailed product features and specs are not exposed by this store read.",
    "Target buyer segment is not exposed by this store read.",
    "Customer reviews are not exposed by this store read.",
    "Competitive positioning is not exposed by this store read.",
  ],
};

const productComparisonReady = {
  catalogProductCount: 1,
  singleVendorCatalog: true,
  knownDimensions: {
    vendors: { status: "fetched" as const, values: ["Snowdevil"] },
    productTypes: { status: "fetched" as const, values: ["Apparel"] },
    categories: { status: "fetched" as const, values: ["Apparel & Accessories > Clothing"] },
    tags: { status: "fetched" as const, values: ["hoodie", "green"] },
    handles: { status: "fetched" as const, values: ["green-hoodie"] },
    seoTitles: { status: "fetched" as const, values: ["Green Hoodie | Snowdevil"] },
    seoDescriptions: { status: "fetched" as const, values: ["Lightweight green hoodie for everyday wear."] },
    onlineStoreUrls: { status: "fetched" as const, values: ["https://test.myshopify.com/products/green-hoodie"] },
    publishedAt: { status: "fetched" as const, values: ["2026-04-01T00:00:00.000Z"] },
  },
  priceLadder: [{ title: "Green Hoodie", priceText: "$45.00", relativePosition: "only" as const }],
  unknowns: emptyComparisonReady.unknowns,
};

describe("domain Shopify HTTP server", () => {
  const closers: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop();
      if (close) {
        await close();
      }
    }
  });

  it("serves healthz", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "ok" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "ok",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "ok",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/healthz`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("accepts a valid status request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async (_args, pluginConfig) => ({
        ok: true,
        text: `status for ${(pluginConfig as { storeDomain: string }).storeDomain}`,
      }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stateDir: "/tmp/state" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "status for test.myshopify.com",
    });
  });

  it("rejects a non-object request body", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "ok" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "ok",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "ok",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(["bad"]),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Request body must be a JSON object",
    });
  });

  it("accepts a valid attention request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async (args) => ({
        ok: true,
        text: `attention age=${args.orderAgeHours ?? 48}`,
        openingLine: "Store needs attention today.",
        recommendedActions: ["Review the oldest open orders first."],
        issues: [
          {
            kind: "unfulfilled_order_aging",
            severity: "critical",
            title: "2 open orders are aging past 72h.",
            evidence: "Oldest open orders: #1001 (4d old), #1002 (3d old).",
            recommendation: "Review the oldest open orders first.",
          },
        ],
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/attention`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderAgeHours: 72 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "attention age=72",
      openingLine: "Store needs attention today.",
      recommendedActions: ["Review the oldest open orders first."],
      issues: [
        {
          kind: "unfulfilled_order_aging",
          severity: "critical",
          title: "2 open orders are aging past 72h.",
          evidence: "Oldest open orders: #1001 (4d old), #1002 (3d old).",
          recommendation: "Review the oldest open orders first.",
        },
      ],
      asOf: "2026-04-01T00:00:00.000Z",
    });
  });

  it("accepts a valid brief-context request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/brief-context`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(briefContextOk);
  });

  it("rejects an invalid attention request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/attention`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderAgeHours: 999 }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "orderAgeHours must be between 1 and 168",
    });
  });

  it("accepts a valid products request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async (args, pluginConfig) => ({
        ok: true,
        text: `products for ${(pluginConfig as { storeDomain: string }).storeDomain} query=${args.query ?? ""} first=${args.first ?? 10}`,
        products: [
          {
            title: "Green Hoodie",
            status: "ACTIVE",
            productType: "Apparel",
            vendor: "Snowdevil",
            handle: "green-hoodie",
            category: "Apparel & Accessories > Clothing",
            tags: ["hoodie", "green"],
            seoTitle: "Green Hoodie | Snowdevil",
            seoDescription: "Lightweight green hoodie for everyday wear.",
            onlineStoreUrl: "https://test.myshopify.com/products/green-hoodie",
            publishedAt: "2026-04-01T00:00:00.000Z",
            variantCount: 2,
            priceText: "$45.00",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        comparisonReady: productComparisonReady,
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first: 5, query: "title:hoodie" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "products for test.myshopify.com query=title:hoodie first=5",
      products: [
        {
          title: "Green Hoodie",
          status: "ACTIVE",
          productType: "Apparel",
          vendor: "Snowdevil",
          handle: "green-hoodie",
          category: "Apparel & Accessories > Clothing",
          tags: ["hoodie", "green"],
          seoTitle: "Green Hoodie | Snowdevil",
          seoDescription: "Lightweight green hoodie for everyday wear.",
          onlineStoreUrl: "https://test.myshopify.com/products/green-hoodie",
          publishedAt: "2026-04-01T00:00:00.000Z",
          variantCount: 2,
          priceText: "$45.00",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      comparisonReady: productComparisonReady,
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });
  });

  it("rejects an invalid products request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first: 50 }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "first must be between 1 and 25",
    });
  });

  it("accepts a valid orders request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async (args) => ({
        ok: true,
        text: `inventory first=${args.first ?? 10} query=${args.query ?? ""}`,
        items: [
          {
            productTitle: "Green Hoodie",
            variantTitle: "Small",
            onHand: 3,
            state: "low_stock",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
        mode: args.query ? "query" : "watch",
      }),
      executeOrders: async (args) => ({
        ok: true,
        text: `orders status=${args.status ?? "any"} first=${args.first ?? 10} query=${args.query ?? ""}`,
        orders: [
          {
            name: "#1001",
            createdAt: "2026-04-01T00:00:00.000Z",
            totalPriceText: "$45.00",
            customerFirstName: "Ava",
            fulfillmentStatus: "UNFULFILLED",
            lineItemCount: 2,
            lineItems: ["Green Hoodie (Small) x1", "Daily Greens x1"],
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first: 5, status: "open", query: "name:#1001" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "orders status=open first=5 query=name:#1001",
      orders: [
        {
          name: "#1001",
          createdAt: "2026-04-01T00:00:00.000Z",
          totalPriceText: "$45.00",
          customerFirstName: "Ava",
          fulfillmentStatus: "UNFULFILLED",
          lineItemCount: 2,
          lineItems: ["Green Hoodie (Small) x1", "Daily Greens x1"],
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });
  });

  it("rejects an invalid orders request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "paid" }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "status must be open, closed, or any",
    });
  });

  it("accepts a valid inventory request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async (args) => ({
        ok: true,
        text: `inventory first=${args.first ?? 10} query=${args.query ?? ""}`,
        items: [
          {
            productTitle: "Green Hoodie",
            variantTitle: "Small",
            onHand: 3,
            state: "low_stock",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
        mode: "query",
      }),
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/inventory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first: 5, query: "title:hoodie" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "inventory first=5 query=title:hoodie",
      items: [
        {
          productTitle: "Green Hoodie",
          variantTitle: "Small",
          onHand: 3,
          state: "low_stock",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
      mode: "query",
    });
  });

  it("accepts a valid search request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeSearch: async (args) => ({
        ok: true,
        text: `search query=${args.query} first=${args.first ?? 3} resources=${(args.resources ?? []).join(",")}`,
        query: args.query,
        searched: args.resources ?? ["products", "orders", "inventory"],
        products: [{ title: "AgentPi Max", status: "ACTIVE", priceText: "$349.00" }],
        orders: [],
        inventory: [],
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "AgentPi", resources: ["products"], first: 5 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "search query=AgentPi first=5 resources=products",
      query: "AgentPi",
      searched: ["products"],
      products: [{ title: "AgentPi Max", status: "ACTIVE", priceText: "$349.00" }],
      orders: [],
      inventory: [],
      asOf: "2026-04-01T00:00:00.000Z",
    });
  });

  it("accepts a valid metrics request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeMetrics: async (args) => ({
        ok: true,
        text: `metrics mode=${args.mode ?? "overview"} window=${args.windowDays ?? 7}`,
        mode: args.mode ?? "overview",
        asOf: "2026-04-01T00:00:00.000Z",
        latestDate: "2026-04-01",
        windowDays: args.windowDays ?? 7,
        compareDays: args.compareDays ?? args.windowDays ?? 7,
        current: {
          startDate: "2026-03-26",
          endDate: "2026-04-01",
          revenueAmount: 1200,
          orders: 8,
          aovAmount: 150,
          currencyCode: "USD",
        },
        prior: {
          startDate: "2026-03-19",
          endDate: "2026-03-25",
          revenueAmount: 800,
          orders: 6,
          aovAmount: 133.33,
          currencyCode: "USD",
        },
        topProducts: [
          {
            productId: "gid://shopify/Product/1",
            title: "AgentPi Starter",
            unitsSold: 4,
            revenueAmount: 596,
            currencyCode: "USD",
          },
        ],
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/metrics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "sales", windowDays: 7, topN: 3 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "metrics mode=sales window=7",
      mode: "sales",
      asOf: "2026-04-01T00:00:00.000Z",
      latestDate: "2026-04-01",
      windowDays: 7,
      compareDays: 7,
      current: {
        startDate: "2026-03-26",
        endDate: "2026-04-01",
        revenueAmount: 1200,
        orders: 8,
        aovAmount: 150,
        currencyCode: "USD",
      },
      prior: {
        startDate: "2026-03-19",
        endDate: "2026-03-25",
        revenueAmount: 800,
        orders: 6,
        aovAmount: 133.33,
        currencyCode: "USD",
      },
      topProducts: [
        {
          productId: "gid://shopify/Product/1",
          title: "AgentPi Starter",
          unitsSold: 4,
          revenueAmount: 596,
          currencyCode: "USD",
        },
      ],
    });
  });

  it("accepts a valid changes request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeChanges: async (args) => ({
        ok: true,
        text: `changes focus=${args.focus ?? "overview"}`,
        focus: args.focus ?? "overview",
        asOf: "2026-04-02T00:00:00.000Z",
        currentDate: "2026-04-02",
        previousDate: "2026-04-01",
        revenueDeltaAmount: 50,
        ordersDelta: 1,
        lowStockDelta: -1,
        outOfStockDelta: 0,
        newIssueTitles: ["1 watched variant is out of stock."],
        resolvedIssueTitles: [],
      }),
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/changes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ focus: "inventory" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "changes focus=inventory",
      focus: "inventory",
      asOf: "2026-04-02T00:00:00.000Z",
      currentDate: "2026-04-02",
      previousDate: "2026-04-01",
      revenueDeltaAmount: 50,
      ordersDelta: 1,
      lowStockDelta: -1,
      outOfStockDelta: 0,
      newIssueTitles: ["1 watched variant is out of stock."],
      resolvedIssueTitles: [],
    });
  });

  it("accepts a valid get request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeChanges: async () => ({
        ok: true,
        text: "unused",
        focus: "overview",
        asOf: "2026-04-02T00:00:00.000Z",
        currentDate: "2026-04-02",
        newIssueTitles: [],
        resolvedIssueTitles: [],
      }),
      executeGet: async (args) => ({
        ok: true,
        text: `get query=${args.query} resource=${args.resource ?? "auto"} first=${args.first ?? 5}`,
        query: args.query,
        requestedResource: args.resource ?? "auto",
        resolvedResource: "order",
        asOf: "2026-04-02T00:00:00.000Z",
      }),
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/get`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "#1001", resource: "order", first: 3 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "get query=#1001 resource=order first=3",
      query: "#1001",
      requestedResource: "order",
      resolvedResource: "order",
      asOf: "2026-04-02T00:00:00.000Z",
    });
  });

  it("rejects an invalid inventory request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeAttention: async () => attentionOk,
      executeBriefContext: async () => briefContextOk,
      executeProducts: async () => ({
        ok: true,
        text: "unused",
        products: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeInventory: async () => inventoryOk,
      executeOrders: async () => ({
        ok: true,
        text: "unused",
        orders: [],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/shopify/inventory`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "   " }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "query must be a non-empty string when provided",
    });
  });
});
