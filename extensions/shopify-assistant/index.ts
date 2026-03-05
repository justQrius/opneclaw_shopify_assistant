import type { OpenClawPluginApi, SecretRef } from "openclaw/plugin-sdk";
import { evaluateAlertsTool } from "./src/alerts.js";
import { dailyBriefTool } from "./src/brief.js";
import { installCronTool, type InstallCronArgs } from "./src/cron.js";
import {
  resolveEffectiveNotificationPolicy,
  type NotificationsConfig,
} from "./src/notification-policy.js";
import { queryTool } from "./src/query.js";
import { resolveSecretRef } from "./src/secrets.js";
import { statusTool } from "./src/status.js";
import { executeScheduledSync } from "./src/sync-debounced.js";
import { syncNowTool } from "./src/sync.js";
import { toSafeErrorMessage } from "./src/utils.js";
import { handleShopifyWebhookRequest, type ShopifyWebhookHandlerDeps } from "./src/webhook.js";
import {
  setupWebhookSubscriptions,
  type SetupWebhookTopicResult,
} from "./src/webhook-setup.js";

type TestConnectionDetails =
  | { ok: true; shop: string; apiVersion: string }
  | { ok: false; error: string; apiVersion?: string };

type SetupWebhooksDetails =
  | {
      ok: true;
      callbackUrl: string;
      created: number;
      existing: number;
      planned: number;
      failed: number;
      results: SetupWebhookTopicResult[];
    }
  | {
      ok: false;
      error: string;
      callbackUrl?: string;
      created?: number;
      existing?: number;
      planned?: number;
      failed?: number;
      results?: SetupWebhookTopicResult[];
    };

export interface ShopifyConfig {
  enabled?: boolean;
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: SecretRef;
  webhooks?: { enabled?: boolean; secret?: SecretRef; path?: string };
  webhookPublicUrl?: string;
  /** Where proactive messages (daily brief, alerts, cron results) are delivered. */
  delivery: { channel?: string; to: string };
  timezone: string;
  refresh?: { everyHours?: number };
  brief?: { atLocalTime?: string };
  alerts?: { enabled?: boolean; lowStockThreshold?: number };
  notifications?: NotificationsConfig;
}

export function validateConfig(
  config: unknown
): { ok: true } | { ok: false; error: string } {
  if (!config || typeof config !== "object") {
    return { ok: false, error: "Config must be an object" };
  }

  const c = config as ShopifyConfig;

  // Validate storeDomain
  if (!c.storeDomain) {
    return { ok: false, error: "storeDomain is required" };
  }
  if (!c.storeDomain.endsWith(".myshopify.com")) {
    return { ok: false, error: "storeDomain must end with .myshopify.com" };
  }

  // Validate timezone
  if (!c.timezone) {
    return { ok: false, error: "timezone is required" };
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: c.timezone }).format();
  } catch {
    return { ok: false, error: `Invalid IANA timezone: ${c.timezone}` };
  }

  // Validate adminApiToken
  if (!c.adminApiToken || typeof c.adminApiToken !== "object") {
    return { ok: false, error: "adminApiToken is required" };
  }
  const token = c.adminApiToken as Record<string, unknown>;
  if (typeof token.source !== "string" || !token.source.trim()) {
    return { ok: false, error: "adminApiToken.source is required" };
  }
  if (typeof token.id !== "string" || !token.id.trim()) {
    return { ok: false, error: "adminApiToken.id is required" };
  }

  // Validate delivery.to
  if (!c.delivery?.to || typeof c.delivery.to !== "string" || !c.delivery.to.trim()) {
    return { ok: false, error: "delivery.to is required (the chat/peer ID for proactive messages)" };
  }

  // Validate brief.atLocalTime (if provided)
  if (c.brief?.atLocalTime) {
    const timePattern = /^\d{2}:\d{2}$/;
    if (!timePattern.test(c.brief.atLocalTime)) {
      return { ok: false, error: "brief.atLocalTime must be in HH:MM format" };
    }
    const [hours, minutes] = c.brief.atLocalTime.split(":").map(Number);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return { ok: false, error: "brief.atLocalTime has invalid hours or minutes" };
    }
  }

  // Validate refresh.everyHours (if provided)
  if (c.refresh?.everyHours !== undefined) {
    if (c.refresh.everyHours < 1 || c.refresh.everyHours > 24) {
      return { ok: false, error: "refresh.everyHours must be between 1 and 24" };
    }
  }

  // Validate webhooks.secret when webhooks.enabled is true
  if (c.webhooks?.enabled) {
    if (!c.webhooks.secret || typeof c.webhooks.secret !== "object") {
      return { ok: false, error: "webhooks.secret is required when webhooks.enabled is true" };
    }
    const secret = c.webhooks.secret as Record<string, unknown>;
    if (typeof secret.source !== "string" || !secret.source.trim()) {
      return { ok: false, error: "webhooks.secret.source is required" };
    }
    if (typeof secret.id !== "string" || !secret.id.trim()) {
      return { ok: false, error: "webhooks.secret.id is required" };
    }
  }

  // Validate notifications policy if provided.
  const policyValidation = resolveEffectiveNotificationPolicy(c, {
    defaultBriefAtLocalTime: c.brief?.atLocalTime,
    legacyAlertsEnabled: typeof c.alerts?.enabled === "boolean" ? c.alerts.enabled : true,
  });
  if (!policyValidation.ok) {
    return { ok: false, error: policyValidation.error };
  }

  return { ok: true };
}

const WEBHOOK_SYNC_POLL_INTERVAL_MS = 2 * 60 * 1000;
let webhookSyncPoller: ReturnType<typeof setInterval> | null = null;

function stopWebhookSyncPoller(): void {
  if (!webhookSyncPoller) return;
  clearInterval(webhookSyncPoller);
  webhookSyncPoller = null;
}

const plugin = {
  id: "shopify-assistant",
  name: "Shopify Assistant",
  description: "OpenClaw Shopify Assistant plugin",
  register(api: OpenClawPluginApi) {
    stopWebhookSyncPoller();

    const pluginConfig = (api.pluginConfig ?? {}) as Partial<ShopifyConfig>;
    const webhookPath =
      typeof pluginConfig.webhooks?.path === "string" && pluginConfig.webhooks.path
        ? pluginConfig.webhooks.path
        : "/webhooks/shopify";
    api.registerHttpRoute({
      path: webhookPath,
      auth: "plugin",
      match: "exact",
      handler: (req, res) => {
        const deps: ShopifyWebhookHandlerDeps = {
          config: {
            storeDomain:
              typeof pluginConfig.storeDomain === "string" ? pluginConfig.storeDomain : "",
            webhooks: pluginConfig.webhooks,
          },
          logger: api.logger,
        };
        return handleShopifyWebhookRequest(req, res, deps);
      },
    });

    const pollerStoreKeyRaw =
      typeof pluginConfig.storeDomain === "string" ? pluginConfig.storeDomain.trim().toLowerCase() : "";
    const pollerStoreKey = pollerStoreKeyRaw.endsWith(".myshopify.com") ? pollerStoreKeyRaw : "";
    if (pluginConfig.webhooks?.enabled === true && pollerStoreKey) {
      webhookSyncPoller = setInterval(async () => {
        try {
          await executeScheduledSync(pollerStoreKey, { pluginConfig: api.pluginConfig });
        } catch (err) {
          api.logger.warn?.(`[shopify-assistant] webhook sync poller error: ${toSafeErrorMessage(err)}`);
        }
      }, WEBHOOK_SYNC_POLL_INTERVAL_MS);
      if (typeof webhookSyncPoller.unref === "function") {
        webhookSyncPoller.unref();
      }
    }

    api.on?.("gateway_stop", () => {
      stopWebhookSyncPoller();
    });

    // Register a trivial ping tool
    api.registerTool({
      name: "shopify.ping",
      label: "Shopify Ping",
      description: "A simple ping tool to verify the Shopify assistant plugin is working.",
      parameters: {
        type: "object",
        properties: {},
      },
      async execute() {
        return {
          content: [{ type: "text" as const, text: "pong" }],
          details: { response: "pong" },
        };
      },
    });

    api.registerTool({
      name: "shopify.testConnection",
      label: "Test Shopify Connection",
      description: "Test connection to Shopify store using configured credentials",
      parameters: {
        type: "object",
        properties: {},
      },
      async execute(_toolCallId: string, _args: unknown) {
        const rawConfig = api.pluginConfig as unknown;
        const apiVersion = (() => {
          if (!rawConfig || typeof rawConfig !== "object") return "2026-01";
          const v = (rawConfig as { adminApiVersion?: unknown }).adminApiVersion;
          return typeof v === "string" && v.trim() !== "" ? v : "2026-01";
        })();

        const validation = validateConfig(rawConfig);
        if (!validation.ok) {
          const details: TestConnectionDetails = {
            ok: false,
            apiVersion,
            error: validation.error,
          };
          return {
            content: [{ type: "text" as const, text: `Config error: ${validation.error}` }],
            details,
          };
        }

        const config = rawConfig as ShopifyConfig;

        let token: string | undefined;
        try {
          ({ value: token } = await resolveSecretRef(config.adminApiToken));

          const response = await fetch(
            `https://${config.storeDomain}/admin/api/${apiVersion}/graphql.json`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Shopify-Access-Token": token,
              },
              body: JSON.stringify({
                query: "query TestConnection { shop { name myshopifyDomain } }",
              }),
            }
          );

          if (!response.ok) {
            const details: TestConnectionDetails = {
              ok: false,
              apiVersion,
              error: `HTTP ${response.status}`,
            };
            return {
              content: [
                {
                  type: "text" as const,
                  text: `Connection failed: HTTP ${response.status}`,
                },
              ],
              details,
            };
          }

          const json: unknown = await response.json();
          const parsed = json as {
            data?: { shop?: { name?: unknown; myshopifyDomain?: unknown } };
            errors?: Array<{ message?: unknown }>;
          };

          const graphQLError = parsed.errors?.[0]?.message;
          if (typeof graphQLError === "string" && graphQLError.trim() !== "") {
            const details: TestConnectionDetails = {
              ok: false,
              apiVersion,
              error: `GraphQL error: ${graphQLError}`,
            };
            return {
              content: [{ type: "text" as const, text: `Connection failed: ${details.error}` }],
              details,
            };
          }

          const shopName = parsed.data?.shop?.name;
          if (typeof shopName !== "string" || shopName.trim() === "") {
            const details: TestConnectionDetails = {
              ok: false,
              apiVersion,
              error: "Unexpected response: missing shop name",
            };
            return {
              content: [{ type: "text" as const, text: "Connection failed: invalid response" }],
              details,
            };
          }

          const details: TestConnectionDetails = {
            ok: true,
            apiVersion,
            shop: shopName,
          };
          return {
            content: [{ type: "text" as const, text: `Connected to ${shopName}` }],
            details,
          };
        } catch (err) {
          let message = toSafeErrorMessage(err);
          if (token) {
            message = message.split(token).join("[REDACTED]");
          }

          const details: TestConnectionDetails = {
            ok: false,
            apiVersion,
            error: message,
          };
          return {
            content: [{ type: "text" as const, text: `Connection error: ${message}` }],
            details,
          };
        }
      },
    });

    api.registerTool({
      name: "shopify.setupWebhooks",
      label: "Register Shopify Webhooks",
      description:
        "Register Shopify webhook subscriptions for real-time updates. Requires webhooks.enabled and webhookPublicUrl.",
      parameters: {
        type: "object",
        properties: {
          dryRun: {
            type: "boolean",
            description:
              "If true, only report which topic subscriptions already exist or would be created; no Shopify mutations are performed.",
          },
        },
      },
      async execute(_toolCallId: string, rawArgs: unknown) {
        const rawConfig = api.pluginConfig as unknown;
        const validation = validateConfig(rawConfig);
        if (!validation.ok) {
          const details: SetupWebhooksDetails = { ok: false, error: validation.error };
          return {
            content: [{ type: "text" as const, text: `Config error: ${validation.error}` }],
            details,
          };
        }

        const config = rawConfig as ShopifyConfig;
        const args = (rawArgs && typeof rawArgs === "object" ? rawArgs : {}) as { dryRun?: unknown };
        const dryRun = args.dryRun === true;
        if (config.webhooks?.enabled !== true) {
          const details: SetupWebhooksDetails = {
            ok: false,
            error: "webhooks.enabled must be true to register Shopify webhooks",
          };
          return {
            content: [{ type: "text" as const, text: details.error }],
            details,
          };
        }

        const webhookPublicUrl =
          typeof config.webhookPublicUrl === "string" ? config.webhookPublicUrl.trim() : "";
        if (!webhookPublicUrl) {
          const details: SetupWebhooksDetails = {
            ok: false,
            error: "webhookPublicUrl is required (absolute HTTPS base URL)",
          };
          return {
            content: [{ type: "text" as const, text: details.error }],
            details,
          };
        }

        const apiVersion =
          typeof config.adminApiVersion === "string" && config.adminApiVersion.trim()
            ? config.adminApiVersion.trim()
            : "2026-01";

        let token: string | undefined;
        try {
          ({ value: token } = await resolveSecretRef(config.adminApiToken));
          const setup = await setupWebhookSubscriptions({
            storeDomain: config.storeDomain,
            adminApiVersion: apiVersion,
            adminApiToken: token,
            webhookPublicUrl,
            webhookPath: config.webhooks?.path,
            dryRun,
          });

          const created = setup.results.filter((r) => r.action === "created").length;
          const existing = setup.results.filter((r) => r.action === "existing").length;
          const planned = setup.results.filter((r) => r.action === "planned").length;
          const failed = setup.results.filter((r) => r.action === "failed").length;
          const ok = failed === 0;

          const details: SetupWebhooksDetails = {
            ok,
            callbackUrl: setup.callbackUrl,
            created,
            existing,
            planned,
            failed,
            results: setup.results,
            ...(ok ? {} : { error: "Some webhook topics failed to register" }),
          };

          const lines = [
            `Webhook setup ${ok ? "completed" : "completed with errors"} for ${config.storeDomain}`,
            `Callback URL: ${setup.callbackUrl}`,
            `Mode: ${dryRun ? "dry-run" : "apply"}`,
            `Created: ${created}, Existing: ${existing}, Planned: ${planned}, Failed: ${failed}`,
            ...setup.results.map((r) =>
              r.ok
                ? `- ${r.topic}: ${r.action}${r.id ? ` (${r.id})` : ""}`
                : `- ${r.topic}: failed (${r.error ?? "Unknown error"})`
            ),
          ];

          return {
            content: [{ type: "text" as const, text: lines.join("\n") }],
            details,
          };
        } catch (err) {
          let message = toSafeErrorMessage(err);
          if (token) {
            message = message.split(token).join("[REDACTED]");
          }
          const details: SetupWebhooksDetails = { ok: false, error: message };
          return {
            content: [{ type: "text" as const, text: `Webhook setup failed: ${message}` }],
            details,
          };
        }
      },
    });

    // Register Shopify Assistant tools
    api.registerTool({
      name: syncNowTool.name,
      label: syncNowTool.label,
      description: syncNowTool.description,
      parameters: syncNowTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return syncNowTool.execute(args as Parameters<typeof syncNowTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: installCronTool.name,
      label: installCronTool.label,
      description: installCronTool.description,
      parameters: installCronTool.parameters,
      async execute(toolCallId: string, rawArgs: unknown) {
        const args =
          rawArgs && typeof rawArgs === "object" ? (rawArgs as InstallCronArgs) : ({} as InstallCronArgs);

        const rawConfig = api.pluginConfig as unknown;
        const validation = validateConfig(rawConfig);
        if (!validation.ok) {
          return {
            content: [{ type: "text" as const, text: `Config error: ${validation.error}` }],
            details: { ok: false, error: validation.error },
          };
        }

        const config = rawConfig as ShopifyConfig;
        const policyResult = resolveEffectiveNotificationPolicy(config, {
          defaultBriefAtLocalTime: config.brief?.atLocalTime,
          legacyAlertsEnabled:
            typeof config.alerts?.enabled === "boolean" ? config.alerts.enabled : true,
        });
        if (!policyResult.ok) {
          return {
            content: [{ type: "text" as const, text: `Notification policy error: ${policyResult.error}` }],
            details: { ok: false, error: policyResult.error },
          };
        }
        const policy = policyResult.policy;

        const resolvedStoreKey =
          typeof args.storeKey === "string" && args.storeKey.trim()
            ? args.storeKey.trim().toLowerCase()
            : config.storeDomain.toLowerCase();
        const resolvedChatId =
          typeof args.chatId === "string" && args.chatId.trim()
            ? args.chatId.trim()
            : config.delivery.to.trim();
        const resolvedChannel =
          typeof args.channel === "string" && args.channel.trim()
            ? args.channel.trim()
            : typeof config.delivery.channel === "string" && config.delivery.channel.trim()
              ? config.delivery.channel.trim()
              : undefined;

        const mergedArgs: InstallCronArgs = {
          ...args,
          storeKey: resolvedStoreKey,
          chatId: resolvedChatId,
          channel: resolvedChannel,
          refreshEveryHours:
            typeof args.refreshEveryHours === "number"
              ? args.refreshEveryHours
              : config.refresh?.everyHours,
          dailyBriefAtLocalTime:
            typeof args.dailyBriefAtLocalTime === "string" && args.dailyBriefAtLocalTime.trim()
              ? args.dailyBriefAtLocalTime.trim()
              : policy.briefDaily.atLocalTime,
          timezone:
            typeof args.timezone === "string" && args.timezone.trim()
              ? args.timezone.trim()
              : config.timezone,
          dailyBriefEnabled:
            typeof args.dailyBriefEnabled === "boolean"
              ? args.dailyBriefEnabled
              : policy.briefDaily.mode === "cron",
          alertsEnabled:
            typeof args.alertsEnabled === "boolean"
              ? args.alertsEnabled
              : policy.alertsEvaluate.mode === "cron",
          alertsEveryMinutes:
            typeof args.alertsEveryMinutes === "number"
              ? args.alertsEveryMinutes
              : policy.alertsEvaluate.everyMinutes,
        };

        return installCronTool.execute(toolCallId, mergedArgs);
      },
    });
    api.registerTool({
      name: dailyBriefTool.name,
      label: dailyBriefTool.label,
      description: dailyBriefTool.description,
      parameters: dailyBriefTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return dailyBriefTool.execute(args as Parameters<typeof dailyBriefTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: evaluateAlertsTool.name,
      label: evaluateAlertsTool.label,
      description: evaluateAlertsTool.description,
      parameters: evaluateAlertsTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return evaluateAlertsTool.execute(args as Parameters<typeof evaluateAlertsTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: queryTool.name,
      label: queryTool.label,
      description: queryTool.description,
      parameters: queryTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return queryTool.execute(args as Parameters<typeof queryTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: statusTool.name,
      label: statusTool.label,
      description: statusTool.description,
      parameters: statusTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return statusTool.execute(args as Parameters<typeof statusTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });

    // Register send test message tool
    api.registerTool({
      name: "shopify.sendTestMessage",
      label: "Send Test Delivery Message",
      description: "Send a deterministic test message to the configured delivery target to verify proactive message delivery works.",
      parameters: {
        type: "object",
        properties: {},
      },
      async execute(_toolCallId: string, _args: unknown) {
        const rawConfig = api.pluginConfig as unknown;
        const validation = validateConfig(rawConfig);

        if (!validation.ok) {
          return {
            content: [{ type: "text" as const, text: `Config error: ${validation.error}` }],
            details: { ok: false, error: validation.error },
          };
        }

        const config = rawConfig as ShopifyConfig;
        const deliveryTo = config.delivery?.to;
        const deliveryChannel = config.delivery?.channel;

        if (!deliveryTo) {
          return {
            content: [{ type: "text" as const, text: "delivery.to is not configured" }],
            details: { ok: false, error: "MISSING_DELIVERY_TARGET" },
          };
        }

        const channelLabel = deliveryChannel ?? "configured channel";
        const text = `Shopify Assistant test message from ${config.storeDomain}\n\nIf you see this, delivery via ${channelLabel} is working correctly.`;

        return {
          content: [{ type: "text" as const, text }],
          details: {
            ok: true,
            storeDomain: config.storeDomain,
            deliveryChannel,
            deliveryTo,
            message: text,
          },
        };
      },
    });
  },
};

export default plugin;
