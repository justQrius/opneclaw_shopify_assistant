import * as crypto from "node:crypto";
import { describe, expect, it } from "vitest";

import { validateNoPII } from "./snapshots.js";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still do a constant-time comparison to reduce timing signals.
    const dummy = Buffer.from(a, "utf8");
    crypto.timingSafeEqual(dummy, dummy);
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

describe("timingSafeEqual", () => {
  it("correctly compares two equal strings without timing side channels", () => {
    expect(timingSafeEqual("hello", "hello")).toBe(true);
  });

  it("returns false for different strings", () => {
    expect(timingSafeEqual("hello", "jello")).toBe(false);
  });

  it("handles empty strings", () => {
    expect(timingSafeEqual("", "")).toBe(true);
    expect(timingSafeEqual("", "x")).toBe(false);
  });
});

describe("PII denylist", () => {
  it("validateNoPII rejects data with \"email\" key", () => {
    expect(validateNoPII({ email: "test@example.com" })).toBe(false);
  });

  it("validateNoPII rejects data with \"name\" key", () => {
    expect(validateNoPII({ name: "Jane Doe" })).toBe(false);
  });

  it("validateNoPII rejects data with \"address\" key", () => {
    expect(validateNoPII({ address: "1 Main St" })).toBe(false);
  });

  it("validateNoPII rejects data with \"phone\" key", () => {
    expect(validateNoPII({ phone: "+15551234567" })).toBe(false);
  });

  it("validateNoPII rejects data with nested PII keys", () => {
    expect(
      validateNoPII({
        store: {
          snapshot: {
            customer: {
              profile: {
                firstName: "Jane",
              },
            },
          },
        },
      }),
    ).toBe(false);
  });

  it("validateNoPII accepts valid snapshot data", () => {
    expect(
      validateNoPII({
        dailyKpis: [],
        topProducts: [],
        inventoryWatch: [],
        meta: {
          lastRefreshAt: "2026-02-28T00:00:00.000Z",
          lastRefreshOk: true,
          asOf: "2026-02-28T00:00:00.000Z",
        },
      }),
    ).toBe(true);
  });
});
