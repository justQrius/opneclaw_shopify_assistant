import { describe, expect, it } from "vitest";

import {
  sanitizeChatId,
  sanitizeShopDomain,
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
