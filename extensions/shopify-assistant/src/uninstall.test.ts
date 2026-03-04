import { appendFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveStateDirMock = vi.hoisted(() => vi.fn());
const resolveStorageLayoutMock = vi.hoisted(() => vi.fn());

vi.mock("./storage.js", () => ({
  resolveStateDir: resolveStateDirMock,
  resolveStorageLayout: resolveStorageLayoutMock,
}));

vi.mock("node:fs/promises", () => ({
  mkdir: vi.fn(),
  appendFile: vi.fn(),
  rm: vi.fn(),
}));

import { handleUninstall } from "./uninstall.js";

describe("handleUninstall", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveStateDirMock.mockReturnValue("/state");
    resolveStorageLayoutMock.mockImplementation((storeKey: string) => ({
      baseDir: `/state/shopify-assistant/${storeKey}`,
      snapshotsDir: `/state/shopify-assistant/${storeKey}/snapshots`,
      auditDir: `/state/shopify-assistant/${storeKey}/audit`,
    }));
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(appendFile).mockResolvedValue(undefined);
    vi.mocked(rm).mockResolvedValue(undefined);
  });

  it("removes tenant directory and writes uninstall audit on success", async () => {
    const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };

    const result = await handleUninstall("test.myshopify.com", logger);

    const expectedTenantRoot = path.resolve("/state/shopify-assistant/test.myshopify.com");
    const expectedPluginRoot = path.resolve("/state/shopify-assistant");
    expect(result).toEqual({
      removed: true,
      path: expectedTenantRoot,
    });
    expect(mkdir).toHaveBeenCalledWith(expectedPluginRoot, {
      recursive: true,
      mode: 0o700,
    });
    expect(appendFile).toHaveBeenCalledWith(
      path.resolve("/state/shopify-assistant/uninstalls.jsonl"),
      expect.stringContaining('"storeKey":"test.myshopify.com"'),
      { encoding: "utf8" },
    );
    expect(rm).toHaveBeenCalledWith(expectedTenantRoot, {
      recursive: true,
      force: true,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("is idempotent when tenant directory does not exist", async () => {
    const result = await handleUninstall("missing.myshopify.com", {
      warn: vi.fn(),
      error: vi.fn(),
    });

    const expectedPath = path.resolve("/state/shopify-assistant/missing.myshopify.com");
    expect(result).toEqual({
      removed: true,
      path: expectedPath,
    });
    expect(rm).toHaveBeenCalledWith(expectedPath, {
      recursive: true,
      force: true,
    });
  });

  it("logs and swallows fs.rm errors", async () => {
    vi.mocked(rm).mockRejectedValue(new Error("rm failed"));
    const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };

    const result = await handleUninstall("test.myshopify.com", logger);

    const expectedTenantRoot = path.resolve("/state/shopify-assistant/test.myshopify.com");
    expect(result).toEqual({
      removed: false,
      path: expectedTenantRoot,
    });
    expect(logger.error).toHaveBeenCalledWith(
      "[shopify-assistant] Failed uninstall cleanup",
      expect.objectContaining({
        storeKey: "test.myshopify.com",
        tenantRoot: expectedTenantRoot,
      }),
    );
  });

  it("rejects malformed storeKey traversal input", async () => {
    const result = await handleUninstall("../etc", { warn: vi.fn(), error: vi.fn() });

    expect(result).toEqual({ removed: false, path: "" });
    expect(resolveStorageLayoutMock).not.toHaveBeenCalled();
    expect(rm).not.toHaveBeenCalled();
  });

  it("rejects empty storeKey", async () => {
    const result = await handleUninstall("   ", { warn: vi.fn(), error: vi.fn() });

    expect(result).toEqual({ removed: false, path: "" });
    expect(resolveStorageLayoutMock).not.toHaveBeenCalled();
    expect(rm).not.toHaveBeenCalled();
  });

  it("rejects cleanup when resolved tenant path escapes plugin root", async () => {
    resolveStorageLayoutMock.mockReturnValue({
      baseDir: "/other/path/store",
      snapshotsDir: "/other/path/store/snapshots",
      auditDir: "/other/path/store/audit",
    });
    const logger = { warn: vi.fn(), error: vi.fn() };

    const result = await handleUninstall("test.myshopify.com", logger);

    const expectedTenantRoot = path.resolve("/other/path/store");
    const expectedPluginRoot = path.resolve("/state/shopify-assistant");
    expect(result).toEqual({ removed: false, path: expectedTenantRoot });
    expect(rm).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      "[shopify-assistant] Refusing uninstall cleanup outside plugin root",
      expect.objectContaining({
        storeKey: "test.myshopify.com",
        pluginRoot: expectedPluginRoot,
        tenantRoot: expectedTenantRoot,
      }),
    );
  });
});
