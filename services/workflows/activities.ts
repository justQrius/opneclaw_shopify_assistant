import { readFile } from "node:fs/promises";

import { dailyBrief } from "../../extensions/shopify-assistant/src/brief.js";
import { syncNow } from "../../extensions/shopify-assistant/src/sync.js";
import type { RefreshAndBriefStartInput } from "../../shared/contracts/refresh-and-brief.js";

type LoadedWorkflowConfig = {
  pluginConfig: unknown;
  storeDomain: string;
  deliveryChannel: string;
  deliveryTo: string;
};

type ToolExecutionResult = {
  ok: boolean;
  text: string;
  details?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function loadWorkflowConfig(configPath: string): Promise<LoadedWorkflowConfig> {
  const raw = JSON.parse(await readFile(configPath, "utf8")) as unknown;
  if (!isRecord(raw)) {
    throw new Error("Shopify workflow config must be a JSON object");
  }

  const storeDomain = typeof raw.storeDomain === "string" ? raw.storeDomain.trim() : "";
  const delivery = isRecord(raw.delivery) ? raw.delivery : {};
  const deliveryChannel =
    typeof delivery.channel === "string" && delivery.channel.trim() ? delivery.channel.trim() : "telegram";
  const deliveryTo = typeof delivery.to === "string" ? delivery.to.trim() : "";

  if (!storeDomain) {
    throw new Error("Shopify workflow config.storeDomain is required");
  }
  if (!deliveryTo) {
    throw new Error("Shopify workflow config.delivery.to is required");
  }

  return {
    pluginConfig: raw,
    storeDomain,
    deliveryChannel,
    deliveryTo,
  };
}

function extractToolExecutionResult(result: {
  content: Array<{ type: string; text?: string }>;
  details?: unknown;
}): ToolExecutionResult {
  const text =
    result.content.find((entry) => entry.type === "text" && typeof entry.text === "string")?.text?.trim() ??
    "No text returned.";
  const details = result.details && typeof result.details === "object" ? result.details : undefined;
  const ok =
    details && typeof details === "object" && "ok" in details && typeof (details as { ok: unknown }).ok === "boolean"
      ? (details as { ok: boolean }).ok
      : false;

  return {
    ok,
    text,
    ...(details ? { details } : {}),
  };
}

async function postTelegramMessage(params: { token: string; chatId: string; text: string }): Promise<void> {
  const response = await fetch(`https://api.telegram.org/bot${params.token}/sendMessage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: params.chatId,
      text: params.text,
    }),
  });

  const payload = (await response.json()) as unknown;
  if (!response.ok || !isRecord(payload) || payload.ok !== true) {
    const detail = isRecord(payload) && typeof payload.description === "string" ? payload.description : response.statusText;
    throw new Error(`Telegram sendMessage failed: ${response.status} ${detail}`.trim());
  }
}

export function createWorkflowActivities(options: { configPath: string; telegramBotToken: string }) {
  return {
    async runShopifySync(input: RefreshAndBriefStartInput): Promise<ToolExecutionResult> {
      const { pluginConfig } = await loadWorkflowConfig(options.configPath);
      const result = await syncNow(
        {
          triggeredBy: input.triggeredBy ?? "manual",
        },
        { pluginConfig },
      );
      return extractToolExecutionResult(result);
    },

    async generateDailyBrief(): Promise<ToolExecutionResult> {
      const { pluginConfig } = await loadWorkflowConfig(options.configPath);
      const result = await dailyBrief({}, { pluginConfig });
      return extractToolExecutionResult(result);
    },

    async sendOwnerTelegramMessage(input: { text: string }): Promise<{ ok: true }> {
      if (typeof input?.text !== "string" || !input.text.trim()) {
        throw new Error("Telegram message text is required");
      }

      const config = await loadWorkflowConfig(options.configPath);
      if (config.deliveryChannel !== "telegram") {
        throw new Error(`Unsupported delivery channel for WP-032 proof flow: ${config.deliveryChannel}`);
      }

      await postTelegramMessage({
        token: options.telegramBotToken,
        chatId: config.deliveryTo,
        text: input.text.trim(),
      });

      return { ok: true };
    },

    async getStoreDomain(): Promise<string> {
      const config = await loadWorkflowConfig(options.configPath);
      return config.storeDomain;
    },
  };
}

export type WorkflowActivities = ReturnType<typeof createWorkflowActivities>;
