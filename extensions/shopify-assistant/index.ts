import type { OpenClawPluginApi, SecretRef } from "openclaw/plugin-sdk";
import { evaluateAlertsTool } from "./src/alerts.js";
import { dailyBriefTool } from "./src/brief.js";
import { installCronTool } from "./src/cron.js";
import { queryTool } from "./src/query.js";
import { resolveSecretRef } from "./src/secrets.js";
import { statusTool } from "./src/status.js";
import { syncNowTool } from "./src/sync.js";
import { toSafeErrorMessage } from "./src/utils.js";
import { handleShopifyWebhookRequest, type ShopifyWebhookHandlerDeps } from "./src/webhook.js";

type TestConnectionDetails =
  | { ok: true; shop: string; apiVersion: string }
  | { ok: false; error: string; apiVersion?: string };

export interface ShopifyConfig {
  enabled?: boolean;
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: SecretRef;
  webhooks?: { enabled?: boolean; secret?: SecretRef; path?: string };
  /** Where proactive messages (daily brief, alerts, cron results) are delivered. */
  delivery: { channel?: string; to: string };
  timezone: string;
  refresh?: { everyHours?: number };
  brief?: { atLocalTime?: string };
  alerts?: { enabled?: boolean; lowStockThreshold?: number };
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

  return { ok: true };
}

const plugin = {
  id: "shopify-assistant",
  name: "Shopify Assistant",
  description: "OpenClaw Shopify Assistant plugin",
  register(api: OpenClawPluginApi) {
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
    api.registerTool(installCronTool);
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
