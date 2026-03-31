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
});
