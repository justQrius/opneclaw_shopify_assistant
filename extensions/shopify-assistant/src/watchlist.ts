import * as path from "node:path";
import { ensureStorageLayout, readJsonFile, withLock, writeJsonFile } from "./storage.js";
import { normalizeStoreDomain } from "./utils.js";

type ToolContext = {
  pluginConfig?: unknown;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
};

type WatchlistEntry = {
  key: string;
  productTitle: string;
  variantTitle?: string;
  variantId?: string;
  addedAt: string;
};

type WatchlistFile = {
  version: 1;
  updatedAt: string;
  items: WatchlistEntry[];
};

export type WatchlistAddArgs = {
  productTitle: string;
  variantTitle?: string;
  variantId?: string;
};

const WATCHLIST_FILENAME = "restock-watchlist.json";

function parseConfig(raw: unknown): { ok: true; storeDomain: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Config must be an object" };
  }
  const storeDomain = normalizeStoreDomain((raw as Partial<ShopifyAssistantConfig>).storeDomain);
  if (!storeDomain) {
    return { ok: false, error: "storeDomain must be a valid Shopify hostname" };
  }
  return { ok: true, storeDomain };
}

export function makeWatchlistKey(args: { productTitle: string; variantTitle?: string; variantId?: string }): string {
  const parts = [args.productTitle.trim().toLowerCase()];
  if (args.variantId?.trim()) parts.push(args.variantId.trim().toLowerCase());
  else if (args.variantTitle?.trim()) parts.push(args.variantTitle.trim().toLowerCase());
  return parts.join("::");
}

export function formatWatchlistEntry(entry: Pick<WatchlistEntry, "productTitle" | "variantTitle">): string {
  const product = entry.productTitle.trim();
  const variant = entry.variantTitle?.trim() ?? "";
  return variant && variant !== "Default Title" ? `${product} — ${variant}` : product;
}

export async function readWatchlist(storeDomain: string): Promise<WatchlistFile> {
  const layout = await ensureStorageLayout(storeDomain.toLowerCase());
  const targetPath = path.join(layout.baseDir, WATCHLIST_FILENAME);
  const read = await readJsonFile<WatchlistFile | null>(targetPath, null).catch(() => ({
    value: null as WatchlistFile | null,
    exists: false,
  }));
  const file = read.value;
  if (!read.exists || !file || !Array.isArray(file.items)) {
    return { version: 1, updatedAt: "", items: [] };
  }
  return {
    version: 1,
    updatedAt: typeof file.updatedAt === "string" ? file.updatedAt : "",
    items: file.items
      .filter((entry) => entry && typeof entry.key === "string" && typeof entry.productTitle === "string")
      .map((entry) => ({
        key: entry.key,
        productTitle: entry.productTitle,
        variantTitle: entry.variantTitle,
        variantId: entry.variantId,
        addedAt: typeof entry.addedAt === "string" ? entry.addedAt : "",
      })),
  };
}

export async function addWatchlistEntry(args: WatchlistAddArgs, context?: ToolContext) {
  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    return {
      content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }],
      details: { ok: false, error: parsed.error },
    };
  }

  const productTitle = typeof args.productTitle === "string" ? args.productTitle.trim() : "";
  const variantTitle = typeof args.variantTitle === "string" ? args.variantTitle.trim() : "";
  const variantId = typeof args.variantId === "string" ? args.variantId.trim() : "";
  if (!productTitle) {
    return {
      content: [{ type: "text" as const, text: "productTitle is required" }],
      details: { ok: false, error: "productTitle is required" },
    };
  }

  const layout = await ensureStorageLayout(parsed.storeDomain.toLowerCase());
  const targetPath = path.join(layout.baseDir, WATCHLIST_FILENAME);
  const key = makeWatchlistKey({ productTitle, variantTitle, variantId });
  const now = new Date().toISOString();

  const result = await withLock(targetPath, async () => {
    const current = await readWatchlist(parsed.storeDomain);
    const existing = current.items.find((entry) => entry.key === key);
    if (existing) {
      return { created: false, entry: existing, count: current.items.length };
    }
    const entry: WatchlistEntry = {
      key,
      productTitle,
      ...(variantTitle ? { variantTitle } : {}),
      ...(variantId ? { variantId } : {}),
      addedAt: now,
    };
    const next: WatchlistFile = {
      version: 1,
      updatedAt: now,
      items: [...current.items, entry].sort((left, right) => left.productTitle.localeCompare(right.productTitle)),
    };
    await writeJsonFile(targetPath, next);
    return { created: true, entry, count: next.items.length };
  });

  return {
    content: [
      {
        type: "text" as const,
        text: result.created
          ? `Added ${formatWatchlistEntry(result.entry)} to the restock watchlist.`
          : `${formatWatchlistEntry(result.entry)} is already on the restock watchlist.`,
      },
    ],
    details: {
      ok: true,
      created: result.created,
      count: result.count,
      entry: result.entry,
      tier: "draft_only",
    },
  };
}

export const watchlistAddTool = {
  name: "shopify.watchlistAdd",
  label: "Add Restock Watchlist Item",
  description: "Add a product or variant to the local restock watchlist. Draft-only tier: local state only, no Shopify writes.",
  parameters: {
    type: "object",
    properties: {
      productTitle: { type: "string" },
      variantTitle: { type: "string" },
      variantId: { type: "string" },
    },
    required: ["productTitle"],
  },
  async execute(args: WatchlistAddArgs, context?: ToolContext) {
    return addWatchlistEntry(args, context);
  },
};
