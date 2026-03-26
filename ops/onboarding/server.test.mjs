import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  sanitizeChatId,
  sanitizeShopDomain,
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
