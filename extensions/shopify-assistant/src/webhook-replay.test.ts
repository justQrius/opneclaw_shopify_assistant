import crypto from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resolveStorageLayout } from "./storage.js";
import { generateReplayKey, isReplay, markReplay } from "./webhook-replay.js";

describe("webhook replay store", () => {
  let tmpDir: string;
  let priorStateDir: string | undefined;

  beforeEach(async () => {
    priorStateDir = process.env.OPENCLAW_STATE_DIR;
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "openclaw-webhook-replay-"));
    process.env.OPENCLAW_STATE_DIR = tmpDir;
  });

  afterEach(async () => {
    process.env.OPENCLAW_STATE_DIR = priorStateDir;
    await rm(tmpDir, { recursive: true, force: true });
  });

  it("generateReplayKey matches sha256(topic + newline + shopDomain + newline + rawBody)", () => {
    const topic = "orders/create";
    const shopDomain = "example.myshopify.com";
    const rawBody = "{\"id\":123}";

    const expected = crypto
      .createHash("sha256")
      .update(`${topic}\n${shopDomain}\n${rawBody}`, "utf8")
      .digest("hex");

    expect(generateReplayKey(topic, shopDomain, rawBody)).toBe(expected);
  });

  it("markReplay then isReplay returns true within the TTL window", async () => {
    const storeKey = "store.myshopify.com";
    const key = generateReplayKey("products/update", "store.myshopify.com", "{}");

    await markReplay(storeKey, key);
    await expect(isReplay(storeKey, key)).resolves.toBe(true);
  });

  it("isReplay returns false after the TTL window", async () => {
    const storeKey = "store.myshopify.com";
    const key = generateReplayKey("orders/create", "store.myshopify.com", "{}");

    const layout = resolveStorageLayout(storeKey, { stateDir: tmpDir });
    const storePath = path.join(layout.baseDir, "webhook-replay.json");
    await mkdir(layout.baseDir, { recursive: true });

    const ttlMs = 10 * 60 * 1000;
    const oldTs = new Date(Date.now() - (ttlMs + 1)).toISOString();
    await writeFile(
      storePath,
      JSON.stringify({
        entries: [{ key, timestamp: oldTs }],
        prunedAt: oldTs,
      }),
      "utf8",
    );

    await expect(isReplay(storeKey, key)).resolves.toBe(false);
  });

  it("prunes old entries on every write", async () => {
    const storeKey = "store.myshopify.com";
    const key1 = generateReplayKey("a", "store.myshopify.com", "1");
    const key2 = generateReplayKey("b", "store.myshopify.com", "2");

    const layout = resolveStorageLayout(storeKey, { stateDir: tmpDir });
    const storePath = path.join(layout.baseDir, "webhook-replay.json");
    await mkdir(layout.baseDir, { recursive: true });

    const ttlMs = 10 * 60 * 1000;
    const oldTs = new Date(Date.now() - (ttlMs + 1)).toISOString();
    await writeFile(
      storePath,
      JSON.stringify({
        entries: [{ key: key1, timestamp: oldTs }],
        prunedAt: oldTs,
      }),
      "utf8",
    );

    await markReplay(storeKey, key2);

    const raw = await readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as { entries?: Array<{ key?: string }>; prunedAt?: string };
    const keys = (parsed.entries ?? []).map((e) => e.key);

    expect(keys).toEqual([key2]);
    expect(typeof parsed.prunedAt).toBe("string");
  });
});
