import type { OpenClawPluginApi, SecretRef } from "openclaw/plugin-sdk";
import {
  calendarAgendaTool,
  emailReadTool,
  inboxTriageTool,
  meetingPrepTool,
} from "./src/admin-tools.js";
import { financeFollowupsTool, financePrepTool } from "./src/finance-tools.js";
import {
  followupListTool,
  followupResolveTool,
  followupUpsertTool,
} from "./src/followup-tools.js";
import { preferenceConfirmTool, preferenceContextTool } from "./src/memory-tools.js";
import {
  reviewArtifactSearchTool,
  reviewDocumentReadTool,
  reviewPacketPrepTool,
  reviewSheetReadTool,
} from "./src/review-tools.js";
import { supplierContextTool, supplierUpsertTool } from "./src/supplier-tools.js";
import { evaluateAlertsTool } from "./src/alerts.js";
import { dailyBriefTool } from "./src/brief.js";
import { installCronTool, type InstallCronArgs } from "./src/cron.js";
import {
  computeNotificationPolicyApplyChanged,
  computeNotificationPolicyDriftHints,
  createNotificationPolicyPlan,
  extractAppliedCronBindings,
  readNotificationPolicyLastApplyReport,
  resolveInstallCronArgsFromConfig,
  writeNotificationPolicyLastApplyReport,
  type NotificationPolicyAppliedCronBindings,
  type NotificationPolicyDriftHint,
  type NotificationPolicyMode,
  type NotificationPolicyPlannedCronBindings,
} from "./src/notification-policy-ops.js";
import {
  resolveEffectiveNotificationPolicy,
  type NotificationsConfig,
} from "./src/notification-policy.js";
import { queryTool } from "./src/query.js";
import { resolveSecretRef } from "./src/secrets.js";
import { statusTool } from "./src/status.js";
import { executeScheduledSync } from "./src/sync-debounced.js";
import { syncNowTool } from "./src/sync.js";
import { normalizeStoreDomain, toSafeErrorMessage } from "./src/utils.js";
import { handleShopifyWebhookRequest, type ShopifyWebhookHandlerDeps } from "./src/webhook.js";
import {
  setupWebhookSubscriptions,
  type SetupWebhookTopicResult,
} from "./src/webhook-setup.js";
import { watchlistAddTool } from "./src/watchlist.js";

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

type NotificationPolicyAction = "dryRun" | "apply" | "report";

type NotificationPolicyResolvedTarget = {
  storeKey: string;
  chatId: string;
  channel?: string;
  timezone: string;
};

type NotificationPolicySuccessDetailsBase = {
  ok: true;
  action: NotificationPolicyAction;
  dispatchPrimitive: "cron-announce";
  effectivePolicy: Record<string, NotificationPolicyMode>;
  resolvedTarget: NotificationPolicyResolvedTarget;
  plannedCronBindings: NotificationPolicyPlannedCronBindings;
  routing?: {
    profiles: string[];
    topicRoutes: { briefDaily: string[]; alertsEvaluate: string[] };
    quietHoursAdjustedProfiles: string[];
    alertsQuietModesByProfile: Record<string, "ignore" | "suppress" | "defer_flush">;
  };
  warnings: string[];
};

type NotificationPolicyDetails =
  | (NotificationPolicySuccessDetailsBase & {
      action: "dryRun";
    })
  | (NotificationPolicySuccessDetailsBase & {
      action: "apply";
      appliedAt: string;
      appliedCronBindings: NotificationPolicyAppliedCronBindings;
      changed: boolean;
    })
  | (NotificationPolicySuccessDetailsBase & {
      action: "report";
      lastApply?: { appliedAt: string; changed: boolean };
      driftHints: NotificationPolicyDriftHint[];
    })
  | {
      ok: false;
      action: string;
      error: string;
      warnings?: string[];
    };

type PluginStartupService = {
  id: string;
  start: () => Promise<void> | void;
  stop?: () => Promise<void> | void;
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
  if (typeof c.storeDomain !== "string" || c.storeDomain.trim() === "") {
    return { ok: false, error: "storeDomain is required" };
  }
  if (!normalizeStoreDomain(c.storeDomain)) {
    return {
      ok: false,
      error: "storeDomain must be a valid Shopify hostname (for example, your-store.myshopify.com)",
    };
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
  if (token.source === "exec" && process.env.OPENCLAW_ALLOW_SECRET_EXEC !== "1") {
    return {
      ok: false,
      error:
        'adminApiToken.source "exec" is disabled by default. Set OPENCLAW_ALLOW_SECRET_EXEC=1 to enable it.',
    };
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
    if (secret.source === "exec" && process.env.OPENCLAW_ALLOW_SECRET_EXEC !== "1") {
      return {
        ok: false,
        error:
          'webhooks.secret.source "exec" is disabled by default. Set OPENCLAW_ALLOW_SECRET_EXEC=1 to enable it.',
      };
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

function validateResolvedWebhookSecret(secret: string): { ok: true } | { ok: false; error: string } {
  if (typeof secret !== "string" || secret.trim() === "") {
    return { ok: false, error: "webhooks.secret resolved to an empty value" };
  }
  if (!secret.trim().startsWith("shpss_")) {
    return {
      ok: false,
      error:
        "webhooks.secret must resolve to the Shopify app client secret (shpss_...), not an Admin API token or random secret",
    };
  }
  return { ok: true };
}

function readEnvSecretSync(secretRef: SecretRef, env: NodeJS.ProcessEnv): string | null {
  const source = typeof secretRef?.source === "string" ? secretRef.source.trim() : "";
  const id = typeof secretRef?.id === "string" ? secretRef.id.trim() : "";
  if (source !== "env" || !id) {
    return null;
  }
  const value = env[id];
  return typeof value === "string" ? value : "";
}

function runSynchronousDeploymentPreflight(
  config: unknown,
  env: NodeJS.ProcessEnv = process.env,
): { ok: true } | { ok: false; error: string } {
  const validation = validateConfig(config);
  if (!validation.ok) {
    return validation;
  }

  const c = config as ShopifyConfig;
  const adminApiToken = readEnvSecretSync(c.adminApiToken, env);
  if (adminApiToken !== null && adminApiToken.trim() === "") {
    return {
      ok: false,
      error: `adminApiToken env secret ${c.adminApiToken.id} is missing or empty`,
    };
  }

  if (c.webhooks?.enabled === true && c.webhooks.secret) {
    const webhookSecret = readEnvSecretSync(c.webhooks.secret, env);
    if (webhookSecret !== null) {
      if (webhookSecret.trim() === "") {
        return {
          ok: false,
          error: `webhooks.secret env secret ${c.webhooks.secret.id} is missing or empty`,
        };
      }
      const webhookSecretValidation = validateResolvedWebhookSecret(webhookSecret);
      if (!webhookSecretValidation.ok) {
        return webhookSecretValidation;
      }
    }
  }

  return { ok: true };
}

export async function runDeploymentPreflight(
  config: unknown,
  options?: {
    env?: NodeJS.ProcessEnv;
    logger?: { info?: (message: string) => void };
    resolveSecret?: typeof resolveSecretRef;
  }
): Promise<void> {
  const validation = validateConfig(config);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const c = config as ShopifyConfig;
  const env = options?.env ?? process.env;
  const resolveSecret = options?.resolveSecret ?? resolveSecretRef;

  await resolveSecret(c.adminApiToken, env);

  if (c.webhooks?.enabled === true && c.webhooks.secret) {
    const { value: webhookSecret } = await resolveSecret(c.webhooks.secret, env);
    const webhookSecretValidation = validateResolvedWebhookSecret(webhookSecret);
    if (!webhookSecretValidation.ok) {
      throw new Error(webhookSecretValidation.error);
    }
  }

  options?.logger?.info?.("[shopify-assistant] Deployment preflight passed");
}

const WEBHOOK_SYNC_POLL_INTERVAL_MS = 2 * 60 * 1000;
let webhookSyncPoller: ReturnType<typeof setInterval> | null = null;

function stopWebhookSyncPoller(): void {
  if (!webhookSyncPoller) return;
  clearInterval(webhookSyncPoller);
  webhookSyncPoller = null;
}

function formatPlannedBindingLine(
  kind: "refresh" | "dailyBrief" | "alerts",
  bindings: NotificationPolicyPlannedCronBindings
): string {
  if (kind === "refresh") {
    return `- refresh: enabled=${bindings.refresh.enabled}, everyHours=${bindings.refresh.everyHours}, installed=${bindings.refresh.installed}${bindings.refresh.existingJobId ? ` (${bindings.refresh.existingJobId})` : ""}`;
  }
  if (kind === "dailyBrief") {
    return `- dailyBrief: enabled=${bindings.dailyBrief.enabled}, atLocalTime=${bindings.dailyBrief.atLocalTime}, timezone=${bindings.dailyBrief.timezone}, installed=${bindings.dailyBrief.installed}${bindings.dailyBrief.existingJobId ? ` (${bindings.dailyBrief.existingJobId})` : ""}`;
  }
  return `- alerts: enabled=${bindings.alerts.enabled}, everyMinutes=${bindings.alerts.everyMinutes}, installed=${bindings.alerts.installed}${bindings.alerts.existingJobId ? ` (${bindings.alerts.existingJobId})` : ""}`;
}

function formatPlannedRoutedLines(bindings: NotificationPolicyPlannedCronBindings): string[] {
  const lines: string[] = [];
  const dailyByProfile = bindings.dailyBriefByProfile ?? {};
  const alertsByProfile = bindings.alertsByProfile ?? {};
  const alertsFlushByProfile = bindings.alertsFlushByProfile ?? {};
  const dailyProfiles = Object.keys(dailyByProfile).sort();
  const alertProfiles = Object.keys(alertsByProfile).sort();
  const alertFlushProfiles = Object.keys(alertsFlushByProfile).sort();
  if (dailyProfiles.length > 0) {
    lines.push("- dailyBriefByProfile:");
    for (const profileId of dailyProfiles) {
      const binding = dailyByProfile[profileId];
      lines.push(
        `  - ${profileId}: enabled=${binding.enabled}, atLocalTime=${binding.atLocalTime}, timezone=${binding.timezone}, installed=${binding.installed}${binding.existingJobId ? ` (${binding.existingJobId})` : ""}${binding.adjustedForQuietHours ? ", quietHoursAdjusted=true" : ""}`,
      );
    }
  }
  if (alertProfiles.length > 0) {
    lines.push("- alertsByProfile:");
    for (const profileId of alertProfiles) {
      const binding = alertsByProfile[profileId];
      lines.push(
        `  - ${profileId}: enabled=${binding.enabled}, everyMinutes=${binding.everyMinutes}, quietMode=${binding.quietMode}${binding.quietHours ? `, quietHours=${binding.quietHours.startLocalTime}-${binding.quietHours.endLocalTime}` : ""}, installed=${binding.installed}${binding.existingJobId ? ` (${binding.existingJobId})` : ""}`,
      );
    }
  }
  if (alertFlushProfiles.length > 0) {
    lines.push("- alertsFlushByProfile:");
    for (const profileId of alertFlushProfiles) {
      const binding = alertsFlushByProfile[profileId];
      lines.push(
        `  - ${profileId}: enabled=${binding.enabled}, atLocalTime=${binding.atLocalTime}, timezone=${binding.timezone}, installed=${binding.installed}${binding.existingJobId ? ` (${binding.existingJobId})` : ""}`,
      );
    }
  }
  return lines;
}

function formatAppliedRoutedLines(bindings: NotificationPolicyAppliedCronBindings): string[] {
  const lines: string[] = [];
  const dailyByProfile = bindings.dailyBriefByProfile ?? {};
  const alertsByProfile = bindings.alertsByProfile ?? {};
  const alertsFlushByProfile = bindings.alertsFlushByProfile ?? {};
  const dailyProfiles = Object.keys(dailyByProfile).sort();
  const alertProfiles = Object.keys(alertsByProfile).sort();
  const alertFlushProfiles = Object.keys(alertsFlushByProfile).sort();
  if (dailyProfiles.length > 0) {
    lines.push("- dailyBriefByProfile:");
    for (const profileId of dailyProfiles) {
      const binding = dailyByProfile[profileId];
      lines.push(
        `  - ${profileId}: ${binding.jobId} (${binding.name}), enabled=${binding.enabled}, atLocalTime=${binding.atLocalTime}, timezone=${binding.timezone}`,
      );
    }
  }
  if (alertProfiles.length > 0) {
    lines.push("- alertsByProfile:");
    for (const profileId of alertProfiles) {
      const binding = alertsByProfile[profileId];
      lines.push(
        `  - ${profileId}: ${binding.jobId} (${binding.name}), enabled=${binding.enabled}, everyMinutes=${binding.everyMinutes}, quietMode=${binding.quietMode}${binding.quietHours ? `, quietHours=${binding.quietHours.startLocalTime}-${binding.quietHours.endLocalTime}` : ""}`,
      );
    }
  }
  if (alertFlushProfiles.length > 0) {
    lines.push("- alertsFlushByProfile:");
    for (const profileId of alertFlushProfiles) {
      const binding = alertsFlushByProfile[profileId];
      lines.push(
        `  - ${profileId}: ${binding.jobId} (${binding.name}), enabled=${binding.enabled}, atLocalTime=${binding.atLocalTime}, timezone=${binding.timezone}`,
      );
    }
  }
  return lines;
}

const plugin = {
  id: "shopify-assistant",
  name: "Shopify Assistant",
  description: "OpenClaw Shopify Assistant plugin",
  register(api: OpenClawPluginApi) {
    stopWebhookSyncPoller();

    const startupValidation = validateConfig(api.pluginConfig as unknown);
    if (!startupValidation.ok) {
      throw new Error(`[shopify-assistant] Startup config validation failed: ${startupValidation.error}`);
    }
    const synchronousPreflight = runSynchronousDeploymentPreflight(api.pluginConfig as unknown);
    if (!synchronousPreflight.ok) {
      throw new Error(
        `[shopify-assistant] Startup deployment preflight failed: ${synchronousPreflight.error}`,
      );
    }

    const runStartupPreflight = async () => {
      try {
        await runDeploymentPreflight(api.pluginConfig as unknown, {
          logger: {
            info: (message) => api.logger.info?.(message),
          },
        });
      } catch (error) {
        const message = toSafeErrorMessage(error);
        api.logger.error?.(`[shopify-assistant] Deployment preflight failed: ${message}`);
        throw error instanceof Error ? error : new Error(message);
      }
    };

    const serviceApi = api as OpenClawPluginApi & {
      registerService?: (service: PluginStartupService) => void;
    };
    if (typeof serviceApi.registerService === "function") {
      serviceApi.registerService({
        id: "shopify-assistant.preflight",
        start: runStartupPreflight,
      });
    } else {
      api.on?.("gateway_start", runStartupPreflight);
    }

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

    const pollerStoreKey = normalizeStoreDomain(pluginConfig.storeDomain) ?? "";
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
      async execute(_toolCallId: string, _args: unknown) {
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
        const storeDomain = normalizeStoreDomain(config.storeDomain);
        if (!storeDomain) {
          const details: TestConnectionDetails = {
            ok: false,
            apiVersion,
            error: "Invalid storeDomain format",
          };
          return {
            content: [{ type: "text" as const, text: "Config error: Invalid storeDomain format" }],
            details,
          };
        }

        let token: string | undefined;
        try {
          ({ value: token } = await resolveSecretRef(config.adminApiToken));

          const response = await fetch(
            `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`,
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
        if (policyResult.policy.routing) {
          const explicitChatId =
            typeof args.chatId === "string" && args.chatId.trim().length > 0;
          const explicitChannel =
            typeof args.channel === "string" && args.channel.trim().length > 0;
          if (explicitChatId || explicitChannel) {
            const error =
              "notifications.routing is enabled; do not pass installCron chatId/channel args. Configure delivery targets in notifications.routing.profiles instead.";
            return {
              content: [{ type: "text" as const, text: error }],
              details: { ok: false, error },
            };
          }
        }
        const mergedArgs = resolveInstallCronArgsFromConfig(args, config, policyResult.policy);
        return installCronTool.execute(toolCallId, mergedArgs);
      },
    });
    api.registerTool({
      name: "shopify.notificationPolicy",
      label: "Shopify Notification Policy",
      description:
        "Dry-run, apply, or report notification policy rollout using the cron-announce dispatch primitive.",
      parameters: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["dryRun", "apply", "report"],
            description: "Operation mode. Defaults to dryRun.",
          },
          confirm: {
            type: "boolean",
            description: "Required when action=apply. Ignored for dryRun/report.",
          },
          stateDir: {
            type: "string",
            description: "Optional override for OPENCLAW_STATE_DIR / ~/.openclaw.",
          },
        },
      },
      async execute(toolCallId: string, rawArgs: unknown) {
        const args =
          rawArgs && typeof rawArgs === "object"
            ? (rawArgs as { action?: unknown; confirm?: unknown; stateDir?: unknown })
            : {};
        const actionRaw = typeof args.action === "string" ? args.action.trim() : "";
        const action = (actionRaw || "dryRun") as NotificationPolicyAction | string;
        const confirm = args.confirm === true;
        const stateDir = typeof args.stateDir === "string" && args.stateDir.trim() ? args.stateDir.trim() : undefined;
        const warnings: string[] = [];

        const fail = (error: string) => {
          const details: NotificationPolicyDetails = {
            ok: false,
            action,
            error,
            warnings: warnings.length > 0 ? warnings : undefined,
          };
          return {
            content: [{ type: "text" as const, text: `Notification policy ${action} failed: ${error}` }],
            details,
          };
        };

        if (action !== "dryRun" && action !== "apply" && action !== "report") {
          return fail('action must be one of "dryRun", "apply", or "report"');
        }
        if (confirm && action !== "apply") {
          warnings.push('confirm=true was ignored because action is not "apply"');
        }
        if (action === "apply" && !confirm) {
          return fail('apply requires confirm=true. Re-run with {"action":"apply","confirm":true}.');
        }

        const rawConfig = api.pluginConfig as unknown;
        const validation = validateConfig(rawConfig);
        if (!validation.ok) {
          return fail(`Config error: ${validation.error}`);
        }
        const config = rawConfig as ShopifyConfig;
        const policyResult = resolveEffectiveNotificationPolicy(config, {
          defaultBriefAtLocalTime: config.brief?.atLocalTime,
          legacyAlertsEnabled:
            typeof config.alerts?.enabled === "boolean" ? config.alerts.enabled : true,
        });
        if (!policyResult.ok) {
          return fail(`Notification policy error: ${policyResult.error}`);
        }

        try {
          const planResult = await createNotificationPolicyPlan({
            config: {
              storeDomain: config.storeDomain,
              delivery: config.delivery,
              timezone: config.timezone,
              refresh: config.refresh,
            },
            policy: policyResult.policy,
            installArgs: stateDir ? { stateDir } : {},
          });
          if (!planResult.ok) {
            return fail(planResult.error);
          }
          const plan = planResult.plan;
          if (plan.warnings.length > 0) {
            warnings.push(...plan.warnings);
          }

          const baseDetails: NotificationPolicySuccessDetailsBase = {
            ok: true,
            action,
            dispatchPrimitive: plan.dispatchPrimitive,
            effectivePolicy: plan.effectivePolicy,
            resolvedTarget: plan.resolvedTarget,
            plannedCronBindings: plan.plannedCronBindings,
            routing: plan.routing
              ? {
                  profiles: plan.routing.profiles.map((profile) => profile.id),
                  topicRoutes: {
                    briefDaily: [...plan.routing.topicRoutes.briefDaily],
                    alertsEvaluate: [...plan.routing.topicRoutes.alertsEvaluate],
                  },
                  quietHoursAdjustedProfiles: [...plan.routing.quietHoursAdjustedProfiles],
                  alertsQuietModesByProfile: { ...plan.routing.alertsQuietModesByProfile },
                }
              : undefined,
            warnings,
          };
          const plannedLines = [
            "Planned cron bindings:",
            formatPlannedBindingLine("refresh", plan.plannedCronBindings),
            formatPlannedBindingLine("dailyBrief", plan.plannedCronBindings),
            formatPlannedBindingLine("alerts", plan.plannedCronBindings),
            ...formatPlannedRoutedLines(plan.plannedCronBindings),
          ];

          if (action === "dryRun") {
            const details: NotificationPolicyDetails = {
              ...baseDetails,
              action,
            };
            const lines = [
              "Notification policy dry-run",
              `Store: ${plan.resolvedTarget.storeKey}`,
              `Dispatch primitive: ${plan.dispatchPrimitive}`,
              `Plan fingerprint: ${plan.planFingerprint}`,
              ...plannedLines,
            ];
            if (warnings.length > 0) {
              lines.push(`Warnings: ${warnings.join("; ")}`);
            }
            return {
              content: [{ type: "text" as const, text: lines.join("\n") }],
              details,
            };
          }

          if (action === "report") {
            const lastApplyRead = await readNotificationPolicyLastApplyReport(
              plan.resolvedTarget.storeKey,
              plan.stateDir
            );
            const driftHints = computeNotificationPolicyDriftHints({
              lastApply: lastApplyRead.report,
              currentPlanFingerprint: plan.planFingerprint,
              currentCronJobIds: plan.currentCronJobIds,
              cronStateMissing: plan.cronStateMissing,
              routed: Boolean(plan.routing),
            });
            const details: NotificationPolicyDetails = {
              ...baseDetails,
              action,
              lastApply: lastApplyRead.report
                ? {
                    appliedAt: lastApplyRead.report.appliedAt,
                    changed: lastApplyRead.report.changed,
                  }
                : undefined,
              driftHints,
            };
            const lines = [
              "Notification policy report",
              `Store: ${plan.resolvedTarget.storeKey}`,
              `Plan fingerprint: ${plan.planFingerprint}`,
              ...plannedLines,
              `Last apply: ${
                lastApplyRead.report
                  ? `${lastApplyRead.report.appliedAt} (changed=${lastApplyRead.report.changed})`
                  : "none"
              }`,
              `Drift hints: ${driftHints.length > 0 ? driftHints.join(", ") : "none"}`,
            ];
            if (warnings.length > 0) {
              lines.push(`Warnings: ${warnings.join("; ")}`);
            }
            return {
              content: [{ type: "text" as const, text: lines.join("\n") }],
              details,
            };
          }

          const installResult = await installCronTool.execute(toolCallId, plan.installArgs);
          const installDetails =
            installResult && typeof installResult === "object"
              ? (installResult as { details?: unknown }).details
              : null;
          const installOk =
            installDetails && typeof installDetails === "object"
              ? (installDetails as { ok?: unknown }).ok === true
              : false;
          if (!installOk) {
            const installError =
              installDetails && typeof installDetails === "object"
                ? (installDetails as { error?: unknown }).error
                : undefined;
            return fail(
              typeof installError === "string" && installError.trim()
                ? installError
                : "Install cron failed"
            );
          }

          const applied = extractAppliedCronBindings({
            installDetails,
            canonicalBindings: plan.canonicalBindings,
          });
          if (!applied.ok) {
            return fail(applied.error);
          }

          const priorReportRead = await readNotificationPolicyLastApplyReport(
            plan.resolvedTarget.storeKey,
            plan.stateDir
          );
          const changed = computeNotificationPolicyApplyChanged({
            previous: priorReportRead.report,
            planFingerprint: plan.planFingerprint,
            appliedJobIds: applied.jobIds,
            routed: Boolean(plan.routing),
          });
          const appliedAt = new Date().toISOString();

          await writeNotificationPolicyLastApplyReport({
            stateDir: plan.stateDir,
            report: plan.routing
              ? {
                  version: 2,
                  appliedAt,
                  storeKey: plan.resolvedTarget.storeKey,
                  planFingerprint: plan.planFingerprint,
                  bindings: {
                    refresh: plan.canonicalBindings.refresh,
                    dailyBriefByProfile: Object.fromEntries(
                      Object.entries(plan.canonicalBindings.dailyBriefByProfile ?? {})
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([profileId, binding]) => [
                          profileId,
                          {
                            enabled: binding.enabled,
                            atLocalTime: binding.atLocalTime,
                            timezone: binding.timezone,
                          },
                        ]),
                    ),
                    alertsByProfile: Object.fromEntries(
                      Object.entries(plan.canonicalBindings.alertsByProfile ?? {})
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([profileId, binding]) => [
                          profileId,
                          {
                            enabled: binding.enabled,
                            everyMinutes: binding.everyMinutes,
                            quietMode: binding.quietMode,
                            quietHours: binding.quietHours
                              ? {
                                  startLocalTime: binding.quietHours.startLocalTime,
                                  endLocalTime: binding.quietHours.endLocalTime,
                                }
                              : undefined,
                          },
                        ]),
                    ),
                    alertsFlushByProfile:
                      Object.keys(plan.canonicalBindings.alertsFlushByProfile ?? {}).length > 0
                        ? Object.fromEntries(
                            Object.entries(plan.canonicalBindings.alertsFlushByProfile ?? {})
                              .sort(([a], [b]) => a.localeCompare(b))
                              .map(([profileId, binding]) => [
                                profileId,
                                {
                                  enabled: binding.enabled,
                                  atLocalTime: binding.atLocalTime,
                                  timezone: binding.timezone,
                                },
                              ]),
                          )
                        : undefined,
                  },
                  jobIds: {
                    refresh: applied.jobIds.refresh,
                    dailyBriefByProfile: applied.jobIds.dailyBriefByProfile ?? {},
                    alertsByProfile: applied.jobIds.alertsByProfile ?? {},
                    alertsFlushByProfile:
                      Object.keys(applied.jobIds.alertsFlushByProfile ?? {}).length > 0
                        ? (applied.jobIds.alertsFlushByProfile ?? {})
                        : undefined,
                  },
                  changed,
                  warnings: [...warnings],
                }
              : {
                  version: 1,
                  appliedAt,
                  storeKey: plan.resolvedTarget.storeKey,
                  planFingerprint: plan.planFingerprint,
                  bindings: {
                    refresh: plan.canonicalBindings.refresh,
                    dailyBrief: plan.canonicalBindings.dailyBrief,
                    alerts: plan.canonicalBindings.alerts,
                  },
                  jobIds: {
                    refresh: applied.jobIds.refresh,
                    dailyBrief: applied.jobIds.dailyBrief,
                    alerts: applied.jobIds.alerts,
                  },
                  changed,
                  warnings: [...warnings],
                },
          });

          const details: NotificationPolicyDetails = {
            ...baseDetails,
            action,
            appliedAt,
            appliedCronBindings: applied.appliedCronBindings,
            changed,
          };
          const lines = [
            "Notification policy applied",
            `Store: ${plan.resolvedTarget.storeKey}`,
            `Applied at: ${appliedAt}`,
            `Changed: ${changed}`,
            `Plan fingerprint: ${plan.planFingerprint}`,
            "Applied cron bindings:",
            `- refresh: ${applied.appliedCronBindings.refresh.jobId} (${applied.appliedCronBindings.refresh.name})`,
            ...(applied.appliedCronBindings.dailyBrief
              ? [
                  `- dailyBrief: ${applied.appliedCronBindings.dailyBrief.jobId} (${applied.appliedCronBindings.dailyBrief.name})`,
                ]
              : []),
            ...(applied.appliedCronBindings.alerts
              ? [
                  `- alerts: ${applied.appliedCronBindings.alerts.jobId} (${applied.appliedCronBindings.alerts.name})`,
                ]
              : []),
            ...formatAppliedRoutedLines(applied.appliedCronBindings),
          ];
          if (warnings.length > 0) {
            lines.push(`Warnings: ${warnings.join("; ")}`);
          }
          return {
            content: [{ type: "text" as const, text: lines.join("\n") }],
            details,
          };
        } catch (err) {
          return fail(toSafeErrorMessage(err));
        }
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
      name: inboxTriageTool.name,
      label: inboxTriageTool.label,
      description: inboxTriageTool.description,
      parameters: inboxTriageTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return inboxTriageTool.execute(args as Parameters<typeof inboxTriageTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: emailReadTool.name,
      label: emailReadTool.label,
      description: emailReadTool.description,
      parameters: emailReadTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return emailReadTool.execute(args as Parameters<typeof emailReadTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: calendarAgendaTool.name,
      label: calendarAgendaTool.label,
      description: calendarAgendaTool.description,
      parameters: calendarAgendaTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return calendarAgendaTool.execute(args as Parameters<typeof calendarAgendaTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: meetingPrepTool.name,
      label: meetingPrepTool.label,
      description: meetingPrepTool.description,
      parameters: meetingPrepTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return meetingPrepTool.execute(args as Parameters<typeof meetingPrepTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: followupListTool.name,
      label: followupListTool.label,
      description: followupListTool.description,
      parameters: followupListTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return followupListTool.execute(args as Parameters<typeof followupListTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: followupUpsertTool.name,
      label: followupUpsertTool.label,
      description: followupUpsertTool.description,
      parameters: followupUpsertTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return followupUpsertTool.execute(args as Parameters<typeof followupUpsertTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: followupResolveTool.name,
      label: followupResolveTool.label,
      description: followupResolveTool.description,
      parameters: followupResolveTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return followupResolveTool.execute(args as Parameters<typeof followupResolveTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: preferenceContextTool.name,
      label: preferenceContextTool.label,
      description: preferenceContextTool.description,
      parameters: preferenceContextTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return preferenceContextTool.execute(
          args as Parameters<typeof preferenceContextTool.execute>[0],
          {
            pluginConfig: api.pluginConfig,
          },
        );
      },
    });
    api.registerTool({
      name: preferenceConfirmTool.name,
      label: preferenceConfirmTool.label,
      description: preferenceConfirmTool.description,
      parameters: preferenceConfirmTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return preferenceConfirmTool.execute(
          args as Parameters<typeof preferenceConfirmTool.execute>[0],
          {
            pluginConfig: api.pluginConfig,
          },
        );
      },
    });
    api.registerTool({
      name: financePrepTool.name,
      label: financePrepTool.label,
      description: financePrepTool.description,
      parameters: financePrepTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return financePrepTool.execute(args as Parameters<typeof financePrepTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: financeFollowupsTool.name,
      label: financeFollowupsTool.label,
      description: financeFollowupsTool.description,
      parameters: financeFollowupsTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return financeFollowupsTool.execute(args as Parameters<typeof financeFollowupsTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: reviewArtifactSearchTool.name,
      label: reviewArtifactSearchTool.label,
      description: reviewArtifactSearchTool.description,
      parameters: reviewArtifactSearchTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return reviewArtifactSearchTool.execute(
          args as Parameters<typeof reviewArtifactSearchTool.execute>[0],
          {
            pluginConfig: api.pluginConfig,
          },
        );
      },
    });
    api.registerTool({
      name: reviewDocumentReadTool.name,
      label: reviewDocumentReadTool.label,
      description: reviewDocumentReadTool.description,
      parameters: reviewDocumentReadTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return reviewDocumentReadTool.execute(
          args as Parameters<typeof reviewDocumentReadTool.execute>[0],
          {
            pluginConfig: api.pluginConfig,
          },
        );
      },
    });
    api.registerTool({
      name: reviewSheetReadTool.name,
      label: reviewSheetReadTool.label,
      description: reviewSheetReadTool.description,
      parameters: reviewSheetReadTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return reviewSheetReadTool.execute(args as Parameters<typeof reviewSheetReadTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: reviewPacketPrepTool.name,
      label: reviewPacketPrepTool.label,
      description: reviewPacketPrepTool.description,
      parameters: reviewPacketPrepTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return reviewPacketPrepTool.execute(args as Parameters<typeof reviewPacketPrepTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: supplierUpsertTool.name,
      label: supplierUpsertTool.label,
      description: supplierUpsertTool.description,
      parameters: supplierUpsertTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return supplierUpsertTool.execute(args as Parameters<typeof supplierUpsertTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: supplierContextTool.name,
      label: supplierContextTool.label,
      description: supplierContextTool.description,
      parameters: supplierContextTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return supplierContextTool.execute(args as Parameters<typeof supplierContextTool.execute>[0], {
          pluginConfig: api.pluginConfig,
        });
      },
    });
    api.registerTool({
      name: watchlistAddTool.name,
      label: watchlistAddTool.label,
      description: watchlistAddTool.description,
      parameters: watchlistAddTool.parameters,
      async execute(_toolCallId: string, args: unknown) {
        return watchlistAddTool.execute(args as Parameters<typeof watchlistAddTool.execute>[0], {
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
