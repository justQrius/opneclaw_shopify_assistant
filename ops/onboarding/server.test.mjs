import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createApp,
  findMerchantStatusLocation,
  loadConfig,
  sanitizeChatId,
  sanitizeShopDomain,
  renderTelegramConnectPage,
  storePendingToken,
  verifySessionCookie,
} from "./server.mjs";

describe("onboarding server helpers", () => {
  it("accepts only valid shop domains", () => {
    expect(sanitizeShopDomain("Test-Store.myshopify.com")).toBe("test-store.myshopify.com");
    expect(sanitizeShopDomain("https://test-store.myshopify.com/admin")).toBe("test-store.myshopify.com");
    expect(sanitizeShopDomain("example.com")).toBeNull();
  });

  it("accepts only non-zero integer telegram chat ids", () => {
    expect(sanitizeChatId("123456789")).toBe("123456789");
    expect(sanitizeChatId("-100123456")).toBe("-100123456");
    expect(sanitizeChatId("0")).toBeNull();
    expect(sanitizeChatId("abc")).toBeNull();
  });

  it("rejects malformed or mismatched session cookies", () => {
    const config = {
      sessionSecret: "test-secret",
      sessionTtlMs: 60 * 60 * 1000,
    };

    expect(verifySessionCookie(config, "", "shop.myshopify.com")).toMatchObject({ ok: false });
    expect(verifySessionCookie(config, Buffer.from("bad|cookie", "utf8").toString("base64url"), "shop.myshopify.com")).toMatchObject({
      ok: false,
    });
  });

  it("renders @userinfobot for chat id discovery and keeps the delivery bot visible", () => {
    const html = renderTelegramConnectPage({ telegramBotUsername: "CleverBetabot" }, "example.myshopify.com");
    expect(html).toContain("https://t.me/userinfobot");
    expect(html).toContain("@userinfobot");
    expect(html).toContain("https://t.me/CleverBetabot");
    expect(html).toContain("@CleverBetabot");
  });
});

describe("storePendingToken", () => {
  const tempRoots = [];

  afterEach(async () => {
    for (const root of tempRoots.splice(0, tempRoots.length)) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("creates a fresh pending request even when an archived provisioned record exists", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "onboarding-test-"));
    tempRoots.push(root);
    const pendingRoot = path.join(root, "pending");
    const provisionedRoot = path.join(root, "provisioned");
    const shop = "example.myshopify.com";
    const requestDir = path.join(provisionedRoot, "example-myshopify-com");
    await mkdir(requestDir, { recursive: true });
    await writeFile(
      path.join(requestDir, "metadata.json"),
      `${JSON.stringify(
        {
          shop,
          createdAt: "2026-03-01T00:00:00Z",
          updatedAt: "2026-03-02T00:00:00Z",
          suggestedTenant: "existing-tenant",
          shopifyTokenPath: path.join(requestDir, "shopify-token.txt"),
          status: "provisioned",
          tenant: "existing-tenant",
          delivery: { channel: "telegram", chatId: "111" },
          provisioning: { tenant: "existing-tenant" },
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await writeFile(path.join(requestDir, "shopify-token.txt"), "old-token\n", "utf8");

    await storePendingToken({ pendingRoot, provisionedRoot }, shop, "new-token", ["read_orders"]);

    const pendingMetadata = JSON.parse(await readFile(path.join(pendingRoot, "example-myshopify-com", "metadata.json"), "utf8"));
    const archivedMetadata = JSON.parse(await readFile(path.join(requestDir, "metadata.json"), "utf8"));
    const pendingToken = await readFile(path.join(pendingRoot, "example-myshopify-com", "shopify-token.txt"), "utf8");

    expect(pendingMetadata.status).toBe("pending");
    expect(pendingMetadata.shopifyTokenPath).toBe(path.join(pendingRoot, "example-myshopify-com", "shopify-token.txt"));
    expect(pendingMetadata.suggestedTenant).toBe("existing-tenant");
    expect(pendingMetadata.tenant).toBeUndefined();
    expect(pendingMetadata.provisioning).toBeUndefined();
    expect(pendingMetadata.delivery).toEqual({ channel: "telegram", chatId: "111" });
    expect(pendingMetadata.scopes).toEqual(["read_orders"]);
    expect(pendingToken.trim()).toBe("new-token");
    expect(archivedMetadata.status).toBe("provisioned");
    expect(archivedMetadata.tenant).toBe("existing-tenant");
  });
});

describe("findMerchantStatusLocation", () => {
  const tempRoots = [];

  afterEach(async () => {
    for (const root of tempRoots.splice(0, tempRoots.length)) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("prefers the provisioned record when pending is failed, even if stale provisioning data exists", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "onboarding-status-"));
    tempRoots.push(root);
    const pendingRoot = path.join(root, "pending");
    const provisionedRoot = path.join(root, "provisioned");
    const slug = "example-myshopify-com";
    await mkdir(path.join(pendingRoot, slug), { recursive: true });
    await mkdir(path.join(provisionedRoot, slug), { recursive: true });

    await writeFile(
      path.join(pendingRoot, slug, "metadata.json"),
      `${JSON.stringify(
        {
          shop: "example.myshopify.com",
          status: "failed",
          lastError: "timeout",
          provisioning: { tenant: "stale-tenant" },
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await writeFile(
      path.join(provisionedRoot, slug, "metadata.json"),
      `${JSON.stringify({ shop: "example.myshopify.com", status: "provisioned", tenant: "example-tenant" }, null, 2)}\n`,
      "utf8",
    );

    const location = await findMerchantStatusLocation({ pendingRoot, provisionedRoot }, "example.myshopify.com");

    expect(location?.root).toBe(provisionedRoot);
    expect(location?.metadata?.tenant).toBe("example-tenant");
  });
});

describe("triggerProvisioning retry path", () => {
  const tempRoots = [];
  const servers = [];

  afterEach(async () => {
    for (const server of servers.splice(0, servers.length)) {
      await new Promise((resolve) => server.close(resolve));
    }
    for (const root of tempRoots.splice(0, tempRoots.length)) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("retries after a spawn failure instead of wedging on provisioningSpawnedAt", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "onboarding-retry-"));
    tempRoots.push(root);
    const pendingRoot = path.join(root, "pending");
    const provisionedRoot = path.join(root, "provisioned");
    const slug = "example-myshopify-com";
    const requestDir = path.join(pendingRoot, slug);
    await mkdir(requestDir, { recursive: true });
    await writeFile(path.join(requestDir, "shopify-token.txt"), "shpat_test\n", "utf8");
    await writeFile(
      path.join(requestDir, "metadata.json"),
      `${JSON.stringify(
        {
          shop: "example.myshopify.com",
          scopes: ["read_orders"],
          createdAt: "2026-03-26T00:00:00Z",
          updatedAt: "2026-03-26T00:00:00Z",
          suggestedTenant: "example-tenant",
          shopifyTokenPath: path.join(requestDir, "shopify-token.txt"),
          status: "pending",
        },
        null,
        2,
      )}\n`,
      "utf8",
    );

    const config = {
      ...loadConfig({
        HOST: "127.0.0.1",
        PORT: "0",
        SHOPIFY_CLIENT_ID: "client-id",
        SHOPIFY_CLIENT_SECRET: "client-secret",
        PUBLIC_ORIGIN: "https://example.test",
        TELEGRAM_BOT_USERNAME: "CleverBetabot",
        SESSION_SECRET: "session-secret",
      }),
      pendingRoot,
      provisionedRoot,
      approveCommand: ["definitely-missing-command"],
      tenantStatusCommand: ["echo"],
      tenantRemoveCommand: ["echo"],
      provisioningTimeoutMs: 60_000,
    };

    const server = http.createServer(createApp(config));
    servers.push(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    async function submit() {
      const body = new URLSearchParams({ shop: "example.myshopify.com", chatId: "123456789" });
      const response = await fetch(`${baseUrl}/onboard/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      expect(response.status).toBe(200);
    }

    async function waitForFailure(previousSpawnedAt = "") {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const metadata = JSON.parse(await readFile(path.join(requestDir, "metadata.json"), "utf8"));
        if (metadata.status === "failed" && metadata.lastError === "provisioning_spawn_failed") {
          if (!previousSpawnedAt || metadata.provisioningSpawnedAt !== previousSpawnedAt) {
            return metadata;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error("timed out waiting for failed provisioning state");
    }

    await submit();
    const firstFailure = await waitForFailure();
    expect(firstFailure.provisioningSpawnedAt).toBeTruthy();

    await submit();
    const secondFailure = await waitForFailure(firstFailure.provisioningSpawnedAt);
    expect(secondFailure.provisioningSpawnedAt).toBeTruthy();
    expect(secondFailure.provisioningSpawnedAt).not.toBe(firstFailure.provisioningSpawnedAt);
    expect(secondFailure.lastFailure?.step).toBe("spawn");
  });
});

describe("existing provisioned tenant flow", () => {
  const tempRoots = [];
  const servers = [];

  afterEach(async () => {
    for (const server of servers.splice(0, servers.length)) {
      await new Promise((resolve) => server.close(resolve));
    }
    for (const root of tempRoots.splice(0, tempRoots.length)) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("reports provisioned and redirects to status when a failed pending record shadows an active tenant", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "onboarding-existing-"));
    tempRoots.push(root);
    const pendingRoot = path.join(root, "pending");
    const provisionedRoot = path.join(root, "provisioned");
    const slug = "example-myshopify-com";
    const pendingDir = path.join(pendingRoot, slug);
    const provisionedDir = path.join(provisionedRoot, slug);
    await mkdir(pendingDir, { recursive: true });
    await mkdir(provisionedDir, { recursive: true });

    await writeFile(
      path.join(pendingDir, "metadata.json"),
      `${JSON.stringify(
        {
          shop: "example.myshopify.com",
          status: "failed",
          lastError: "ERROR: tenant already exists: example-myshopify-com",
          shopifyTokenPath: path.join(pendingDir, "shopify-token.txt"),
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await writeFile(path.join(pendingDir, "shopify-token.txt"), "shpat_pending\n", "utf8");

    await writeFile(
      path.join(provisionedDir, "metadata.json"),
      `${JSON.stringify(
        {
          shop: "example.myshopify.com",
          status: "provisioned",
          tenant: "example-myshopify-com",
          shopifyTokenPath: path.join(provisionedDir, "shopify-token.txt"),
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await writeFile(path.join(provisionedDir, "shopify-token.txt"), "shpat_live\n", "utf8");

    const config = {
      ...loadConfig({
        HOST: "127.0.0.1",
        PORT: "0",
        SHOPIFY_CLIENT_ID: "client-id",
        SHOPIFY_CLIENT_SECRET: "client-secret",
        PUBLIC_ORIGIN: "https://example.test",
        TELEGRAM_BOT_USERNAME: "CleverBetabot",
        SESSION_SECRET: "session-secret",
      }),
      pendingRoot,
      provisionedRoot,
      approveCommand: ["definitely-missing-command"],
      tenantStatusCommand: ["echo"],
      tenantRemoveCommand: ["echo"],
    };

    const server = http.createServer(createApp(config));
    servers.push(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const statusResponse = await fetch(`${baseUrl}/onboard/status?shop=example.myshopify.com`);
    expect(statusResponse.status).toBe(200);
    expect(await statusResponse.json()).toMatchObject({
      status: "provisioned",
      shop: "example.myshopify.com",
      tenant: "example-myshopify-com",
    });

    const completeResponse = await fetch(`${baseUrl}/onboard/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      redirect: "manual",
      body: new URLSearchParams({ shop: "example.myshopify.com", chatId: "123456789" }),
    });
    expect(completeResponse.status).toBe(302);
    expect(completeResponse.headers.get("location")).toBe("/status/auth?shop=example.myshopify.com");
  });
});
