import { beforeEach, describe, expect, it, vi } from "vitest";

const ensureStorageLayoutMock = vi.hoisted(() => vi.fn());
const readJsonFileMock = vi.hoisted(() => vi.fn());
const withLockMock = vi.hoisted(() => vi.fn());
const writeJsonFileMock = vi.hoisted(() => vi.fn());

vi.mock("./storage.js", () => ({
  ensureStorageLayout: ensureStorageLayoutMock,
  readJsonFile: readJsonFileMock,
  withLock: withLockMock,
  writeJsonFile: writeJsonFileMock,
}));

import { addWatchlistEntry, makeWatchlistKey, readWatchlist } from "./watchlist.js";

describe("watchlist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureStorageLayoutMock.mockResolvedValue({
      baseDir: "/state/shopify-assistant/test.myshopify.com",
      snapshotsDir: "/state/shopify-assistant/test.myshopify.com/snapshots",
      auditDir: "/state/shopify-assistant/test.myshopify.com/audit",
    });
    readJsonFileMock.mockResolvedValue({ exists: false, value: null });
    withLockMock.mockImplementation(async (_targetPath: string, fn: () => Promise<unknown>) => await fn());
    writeJsonFileMock.mockResolvedValue(undefined);
  });

  it("builds a stable key from product and variant identity", () => {
    expect(makeWatchlistKey({ productTitle: "Blue Cap", variantTitle: "Large" })).toBe("blue cap::large");
    expect(makeWatchlistKey({ productTitle: "Blue Cap", variantId: "gid://shopify/ProductVariant/1" })).toBe(
      "blue cap::gid://shopify/productvariant/1",
    );
  });

  it("adds a new watchlist entry as a draft-only action", async () => {
    const result = await addWatchlistEntry(
      { productTitle: "Blue Cap", variantTitle: "Large" },
      { pluginConfig: { storeDomain: "test.myshopify.com" } },
    );

    expect(result.details).toMatchObject({
      ok: true,
      created: true,
      tier: "draft_only",
      count: 1,
    });
    expect(writeJsonFileMock).toHaveBeenCalledWith(
      expect.stringContaining("restock-watchlist.json"),
      expect.objectContaining({
        version: 1,
        items: [
          expect.objectContaining({
            productTitle: "Blue Cap",
            variantTitle: "Large",
            key: "blue cap::large",
          }),
        ],
      }),
    );
  });

  it("treats duplicate additions as idempotent", async () => {
    readJsonFileMock.mockResolvedValue({
      exists: true,
      value: {
        version: 1,
        updatedAt: "2026-03-26T00:00:00Z",
        items: [
          {
            key: "blue cap::large",
            productTitle: "Blue Cap",
            variantTitle: "Large",
            addedAt: "2026-03-26T00:00:00Z",
          },
        ],
      },
    });

    const result = await addWatchlistEntry(
      { productTitle: "Blue Cap", variantTitle: "Large" },
      { pluginConfig: { storeDomain: "test.myshopify.com" } },
    );

    expect(result.details).toMatchObject({ ok: true, created: false, count: 1 });
    expect(writeJsonFileMock).not.toHaveBeenCalled();
  });

  it("reads an empty watchlist when the file is missing", async () => {
    await expect(readWatchlist("test.myshopify.com")).resolves.toEqual({
      version: 1,
      updatedAt: "",
      items: [],
    });
  });
});
