import { appendFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { resolveStateDir, resolveStorageLayout } from "./storage.js";

export type UninstallSummary = {
  removed: boolean;
  path: string;
};

type UninstallLogger = {
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
  info?: (...args: unknown[]) => void;
};

function isMalformedStoreKey(value: string): boolean {
  return value.includes("..") || value.includes("/") || value.includes("\\");
}

function isWithinPluginRoot(pluginRoot: string, tenantRoot: string): boolean {
  const relative = path.relative(pluginRoot, tenantRoot);
  if (!relative) {
    return false;
  }
  if (path.isAbsolute(relative)) {
    return false;
  }
  return !relative.startsWith("..");
}

async function writeUninstallAudit(params: {
  pluginRoot: string;
  storeKey: string;
  tenantRoot: string;
  logger?: UninstallLogger;
}): Promise<void> {
  const filePath = path.join(params.pluginRoot, "uninstalls.jsonl");
  const payload = {
    ts: new Date().toISOString(),
    kind: "uninstall",
    storeKey: params.storeKey,
    tenantRoot: params.tenantRoot,
  };

  try {
    await mkdir(params.pluginRoot, { recursive: true, mode: 0o700 });
    await appendFile(filePath, `${JSON.stringify(payload)}\n`, { encoding: "utf8" });
  } catch (error) {
    params.logger?.warn?.("[shopify-assistant] Failed to write uninstall audit record", error);
  }
}

export async function handleUninstall(
  storeKey: string,
  logger?: UninstallLogger,
): Promise<UninstallSummary> {
  const normalizedStoreKey = typeof storeKey === "string" ? storeKey.trim().toLowerCase() : "";
  if (!normalizedStoreKey || isMalformedStoreKey(normalizedStoreKey)) {
    logger?.warn?.("[shopify-assistant] Invalid storeKey for uninstall cleanup", { storeKey });
    return { removed: false, path: "" };
  }

  const pluginRoot = path.resolve(path.join(resolveStateDir(), "shopify-assistant"));
  const tenantRoot = path.resolve(resolveStorageLayout(normalizedStoreKey).baseDir);

  if (!isWithinPluginRoot(pluginRoot, tenantRoot)) {
    logger?.error?.("[shopify-assistant] Refusing uninstall cleanup outside plugin root", {
      storeKey: normalizedStoreKey,
      pluginRoot,
      tenantRoot,
    });
    return { removed: false, path: tenantRoot };
  }

  await writeUninstallAudit({
    pluginRoot,
    storeKey: normalizedStoreKey,
    tenantRoot,
    logger,
  });

  try {
    await rm(tenantRoot, { recursive: true, force: true });
    logger?.info?.("[shopify-assistant] Tenant state removed after app/uninstalled", {
      storeKey: normalizedStoreKey,
      tenantRoot,
    });
    return { removed: true, path: tenantRoot };
  } catch (error) {
    logger?.error?.("[shopify-assistant] Failed uninstall cleanup", {
      storeKey: normalizedStoreKey,
      tenantRoot,
      error,
    });
    return { removed: false, path: tenantRoot };
  }
}
