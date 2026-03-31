import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { status, type StatusArgs } from "../../extensions/shopify-assistant/src/status.js";
import {
  parseShopifyStatusRequest,
  type ShopifyStatusResponse,
} from "../../shared/contracts/shopify-status.js";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8787;
const MAX_BODY_BYTES = 64 * 1024;

type PluginConfigLoader = () => Promise<unknown>;
type StatusExecutor = (args: StatusArgs, pluginConfig: unknown) => Promise<ShopifyStatusResponse>;

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error(`Request body exceeds ${MAX_BODY_BYTES} bytes`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
}

function writeJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export async function loadPluginConfigFromFile(configPath: string): Promise<unknown> {
  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export async function executeStatusRequest(args: StatusArgs, pluginConfig: unknown): Promise<ShopifyStatusResponse> {
  const result = await status(args, { pluginConfig });
  const text =
    result.content.find((entry) => entry.type === "text")?.text ??
    "No status text returned from Shopify domain service.";
  const details =
    result.details && typeof result.details === "object" ? result.details : undefined;

  return {
    ok: details && typeof details === "object" && "ok" in details ? (details as { ok: boolean }).ok : false,
    text,
    ...(details ? { details } : {}),
  };
}

export function createDomainShopifyServer(options: {
  loadPluginConfig: PluginConfigLoader;
  executeStatus: StatusExecutor;
}) {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/healthz") {
        writeJson(res, 200, { ok: true });
        return;
      }

      if (req.method !== "POST" || req.url !== "/v1/shopify/status") {
        writeJson(res, 404, { ok: false, error: "Not found" });
        return;
      }

      const body = await readJsonBody(req);
      const parsed = parseShopifyStatusRequest(body);
      if (!parsed.ok) {
        writeJson(res, 400, { ok: false, error: parsed.error });
        return;
      }

      const pluginConfig = await options.loadPluginConfig();
      const response = await options.executeStatus(parsed.value, pluginConfig);
      writeJson(res, 200, response);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      writeJson(res, 500, { ok: false, error: message });
    }
  });
}

async function main() {
  const configPath = process.env.SHOPIFY_ASSISTANT_CONFIG_PATH;
  if (!configPath) {
    throw new Error("SHOPIFY_ASSISTANT_CONFIG_PATH is required");
  }

  const host = process.env.SHOPIFY_DOMAIN_SERVICE_HOST?.trim() || DEFAULT_HOST;
  const port = Number.parseInt(process.env.SHOPIFY_DOMAIN_SERVICE_PORT ?? "", 10);
  const bindPort = Number.isFinite(port) ? port : DEFAULT_PORT;

  const server = createDomainShopifyServer({
    loadPluginConfig: () => loadPluginConfigFromFile(configPath),
    executeStatus: executeStatusRequest,
  });

  server.listen(bindPort, host, () => {
    console.log(`shopify-domain-service listening on http://${host}:${bindPort}`);
  });
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exitCode = 1;
  });
}
