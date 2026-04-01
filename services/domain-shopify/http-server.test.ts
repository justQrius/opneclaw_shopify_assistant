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
      executeProducts: async () => ({ ok: true, text: "ok", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async () => ({ ok: true, text: "ok", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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
      executeProducts: async () => ({ ok: true, text: "unused", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async () => ({ ok: true, text: "unused", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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
      executeProducts: async () => ({ ok: true, text: "ok", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async () => ({ ok: true, text: "ok", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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

  it("accepts a valid products request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({ storeDomain: "test.myshopify.com" }),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeProducts: async (args, pluginConfig) => ({
        ok: true,
        text: `products for ${(pluginConfig as { storeDomain: string }).storeDomain} query=${args.query ?? ""} first=${args.first ?? 10}`,
        products: [
          {
            title: "Green Hoodie",
            status: "ACTIVE",
            productType: "Apparel",
            vendor: "Snowdevil",
            variantCount: 2,
            priceText: "$45.00",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      }),
      executeOrders: async () => ({ ok: true, text: "unused", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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
          variantCount: 2,
          priceText: "$45.00",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });
  });

  it("rejects an invalid products request", async () => {
    const server = createDomainShopifyServer({
      loadPluginConfig: async () => ({}),
      executeStatus: async () => ({ ok: true, text: "unused" }),
      executeProducts: async () => ({ ok: true, text: "unused", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async () => ({ ok: true, text: "unused", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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
      executeProducts: async () => ({ ok: true, text: "unused", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async (args) => ({
        ok: true,
        text: `orders status=${args.status ?? "any"} first=${args.first ?? 10}`,
        orders: [
          {
            name: "#1001",
            createdAt: "2026-04-01T00:00:00.000Z",
            totalPriceText: "$45.00",
            customerFirstName: "Ava",
            fulfillmentStatus: "UNFULFILLED",
            lineItemCount: 2,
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
      body: JSON.stringify({ first: 5, status: "open" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      text: "orders status=open first=5",
      orders: [
        {
          name: "#1001",
          createdAt: "2026-04-01T00:00:00.000Z",
          totalPriceText: "$45.00",
          customerFirstName: "Ava",
          fulfillmentStatus: "UNFULFILLED",
          lineItemCount: 2,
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
      executeProducts: async () => ({ ok: true, text: "unused", products: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
      executeOrders: async () => ({ ok: true, text: "unused", orders: [], hasMore: false, asOf: "2026-04-01T00:00:00.000Z" }),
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
});
