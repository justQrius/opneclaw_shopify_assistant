import { parseLocalTimeHHMM } from "./utils.js";

export type NotificationCronMode = "off" | "cron";
export type NotificationTrackMode = "off" | "track";

export const WEBHOOK_SUBTOPIC_KEYS = [
  "orders/create",
  "orders/updated",
  "products/update",
  "app/uninstalled",
  "unknown",
] as const;

export type WebhookSubtopicKey = (typeof WEBHOOK_SUBTOPIC_KEYS)[number];
export type WebhookPolicyTopic =
  | "webhook/orders/create"
  | "webhook/orders/updated"
  | "webhook/products/update"
  | "webhook/app/uninstalled"
  | "webhook/unknown";

export type NotificationsConfig = {
  topics?: {
    "brief/daily"?: {
      mode?: NotificationCronMode;
      atLocalTime?: string;
    };
    "alerts/evaluate"?: {
      mode?: NotificationCronMode;
      everyMinutes?: number;
    };
    webhook?: {
      defaultMode?: NotificationTrackMode;
      topics?: Partial<Record<WebhookSubtopicKey, NotificationTrackMode>>;
    };
  };
};

export type EffectiveNotificationPolicy = {
  dispatchPrimitive: "cron-announce";
  deliverySource: "config.delivery";
  effectivePolicy: Record<string, NotificationCronMode | NotificationTrackMode>;
  briefDaily: {
    mode: NotificationCronMode;
    atLocalTime: string;
  };
  alertsEvaluate: {
    mode: NotificationCronMode;
    everyMinutes: number;
  };
  webhook: {
    defaultMode: NotificationTrackMode;
    topics: Record<WebhookSubtopicKey, NotificationTrackMode>;
  };
};

export type PolicyOptions = {
  defaultBriefAtLocalTime?: string;
  legacyAlertsEnabled?: boolean;
};

export const MIN_ALERTS_EVERY_MINUTES = 5;
export const MAX_ALERTS_EVERY_MINUTES = 720;
export const DEFAULT_ALERTS_EVERY_MINUTES = 60;
export const DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME = "09:00";

const WEBHOOK_POLICY_BY_SUBTOPIC: Record<WebhookSubtopicKey, WebhookPolicyTopic> = {
  "orders/create": "webhook/orders/create",
  "orders/updated": "webhook/orders/updated",
  "products/update": "webhook/products/update",
  "app/uninstalled": "webhook/app/uninstalled",
  unknown: "webhook/unknown",
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseCronMode(value: unknown, fieldPath: string): NotificationCronMode | null {
  if (value === undefined) return null;
  if (value === "off" || value === "cron") return value;
  throw new Error(`${fieldPath}.mode must be "off" or "cron"`);
}

function parseTrackMode(value: unknown, fieldPath: string): NotificationTrackMode | null {
  if (value === undefined) return null;
  if (value === "off" || value === "track") return value;
  throw new Error(`${fieldPath} must be "off" or "track"`);
}

function parseEveryMinutes(value: unknown): number | null {
  if (value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || Math.floor(value) !== value) {
    throw new Error(
      `notifications.topics.alerts/evaluate.everyMinutes must be an integer between ${MIN_ALERTS_EVERY_MINUTES} and ${MAX_ALERTS_EVERY_MINUTES}`,
    );
  }
  if (value < MIN_ALERTS_EVERY_MINUTES || value > MAX_ALERTS_EVERY_MINUTES) {
    throw new Error(
      `notifications.topics.alerts/evaluate.everyMinutes must be between ${MIN_ALERTS_EVERY_MINUTES} and ${MAX_ALERTS_EVERY_MINUTES}`,
    );
  }
  return value;
}

function parseStrictObject(
  input: unknown,
  fieldPath: string,
  allowedKeys: readonly string[],
): Record<string, unknown> {
  if (!isPlainObject(input)) {
    throw new Error(`${fieldPath} must be an object`);
  }
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new Error(`${fieldPath}.${key} is not supported`);
    }
  }
  return input;
}

function normalizeBriefAtLocalTime(raw: string | undefined): string {
  if (typeof raw === "string" && parseLocalTimeHHMM(raw)) {
    return raw;
  }
  return DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME;
}

function resolveWebhookTopicModes(params: {
  defaultMode: NotificationTrackMode;
  explicitModes: Partial<Record<WebhookSubtopicKey, NotificationTrackMode>>;
}): Record<WebhookSubtopicKey, NotificationTrackMode> {
  const resolved = {} as Record<WebhookSubtopicKey, NotificationTrackMode>;
  for (const key of WEBHOOK_SUBTOPIC_KEYS) {
    resolved[key] = params.explicitModes[key] ?? params.defaultMode;
  }
  return resolved;
}

export function normalizeShopifyTopicHeader(rawTopic: string): string {
  return (typeof rawTopic === "string" ? rawTopic : "").trim().toLowerCase();
}

export function mapShopifyTopicToPolicyTopic(rawTopic: string): WebhookPolicyTopic {
  const normalized = normalizeShopifyTopicHeader(rawTopic);
  switch (normalized) {
    case "orders/create":
      return "webhook/orders/create";
    case "orders/updated":
      return "webhook/orders/updated";
    case "products/update":
      return "webhook/products/update";
    case "app/uninstalled":
      return "webhook/app/uninstalled";
    default:
      return "webhook/unknown";
  }
}

export function normalizePolicyTopic(rawPolicyTopic: string): WebhookPolicyTopic {
  const normalized = (typeof rawPolicyTopic === "string" ? rawPolicyTopic : "")
    .trim()
    .toLowerCase();
  if (normalized === "webhook/orders/create") return "webhook/orders/create";
  if (normalized === "webhook/orders/updated") return "webhook/orders/updated";
  if (normalized === "webhook/products/update") return "webhook/products/update";
  if (normalized === "webhook/app/uninstalled") return "webhook/app/uninstalled";
  return "webhook/unknown";
}

export function policyTopicToWebhookSubtopic(policyTopic: string): WebhookSubtopicKey {
  if (policyTopic === "webhook/orders/create") return "orders/create";
  if (policyTopic === "webhook/orders/updated") return "orders/updated";
  if (policyTopic === "webhook/products/update") return "products/update";
  if (policyTopic === "webhook/app/uninstalled") return "app/uninstalled";
  return "unknown";
}

export function webhookModeForTopic(
  policy: EffectiveNotificationPolicy,
  policyTopic: string,
): NotificationTrackMode {
  const subtopic = policyTopicToWebhookSubtopic(policyTopic);
  return policy.webhook.topics[subtopic];
}

export function resolveEffectiveNotificationPolicy(
  rawConfig: unknown,
  options: PolicyOptions = {},
): { ok: true; policy: EffectiveNotificationPolicy } | { ok: false; error: string } {
  try {
    const fallbackBriefAtLocalTime = normalizeBriefAtLocalTime(options.defaultBriefAtLocalTime);
    const legacyAlertsEnabled =
      typeof options.legacyAlertsEnabled === "boolean" ? options.legacyAlertsEnabled : true;

    let briefMode: NotificationCronMode = "cron";
    let briefAtLocalTime = fallbackBriefAtLocalTime;
    let alertsMode: NotificationCronMode = legacyAlertsEnabled ? "cron" : "off";
    let alertsEveryMinutes = DEFAULT_ALERTS_EVERY_MINUTES;

    let webhookDefaultMode: NotificationTrackMode = "track";
    const explicitWebhookModes: Partial<Record<WebhookSubtopicKey, NotificationTrackMode>> = {};

    const rootConfig = isPlainObject(rawConfig) ? rawConfig : {};
    const notificationsRaw = rootConfig.notifications;
    if (notificationsRaw !== undefined) {
      const notifications = parseStrictObject(notificationsRaw, "notifications", ["topics"]);
      const topicsRaw = notifications.topics;

      if (topicsRaw !== undefined) {
        const topics = parseStrictObject(topicsRaw, "notifications.topics", [
          "brief/daily",
          "alerts/evaluate",
          "webhook",
        ]);

        if (topics["brief/daily"] !== undefined) {
          const brief = parseStrictObject(topics["brief/daily"], "notifications.topics.brief/daily", [
            "mode",
            "atLocalTime",
          ]);
          const mode = parseCronMode(brief.mode, "notifications.topics.brief/daily");
          if (mode) briefMode = mode;
          if (brief.atLocalTime !== undefined) {
            if (
              typeof brief.atLocalTime !== "string" ||
              !parseLocalTimeHHMM(brief.atLocalTime)
            ) {
              throw new Error("notifications.topics.brief/daily.atLocalTime must be HH:MM");
            }
            briefAtLocalTime = brief.atLocalTime;
          }
        }

        if (topics["alerts/evaluate"] !== undefined) {
          const alerts = parseStrictObject(
            topics["alerts/evaluate"],
            "notifications.topics.alerts/evaluate",
            ["mode", "everyMinutes"],
          );
          const mode = parseCronMode(alerts.mode, "notifications.topics.alerts/evaluate");
          if (mode) alertsMode = mode;
          const everyMinutes = parseEveryMinutes(alerts.everyMinutes);
          if (everyMinutes !== null) alertsEveryMinutes = everyMinutes;
        }

        if (topics.webhook !== undefined) {
          const webhook = parseStrictObject(topics.webhook, "notifications.topics.webhook", [
            "defaultMode",
            "topics",
          ]);
          const defaultMode = parseTrackMode(
            webhook.defaultMode,
            "notifications.topics.webhook.defaultMode",
          );
          if (defaultMode) webhookDefaultMode = defaultMode;

          if (webhook.topics !== undefined) {
            const explicit = parseStrictObject(
              webhook.topics,
              "notifications.topics.webhook.topics",
              WEBHOOK_SUBTOPIC_KEYS,
            );
            for (const key of WEBHOOK_SUBTOPIC_KEYS) {
              const parsed = parseTrackMode(
                explicit[key],
                `notifications.topics.webhook.topics.${key}`,
              );
              if (parsed) {
                explicitWebhookModes[key] = parsed;
              }
            }
          }
        }
      }
    }

    if (!legacyAlertsEnabled) {
      alertsMode = "off";
    }

    const webhookTopics = resolveWebhookTopicModes({
      defaultMode: webhookDefaultMode,
      explicitModes: explicitWebhookModes,
    });

    const effectivePolicy: Record<string, NotificationCronMode | NotificationTrackMode> = {
      "brief/daily": briefMode,
      "alerts/evaluate": alertsMode,
    };
    for (const subtopic of WEBHOOK_SUBTOPIC_KEYS) {
      effectivePolicy[WEBHOOK_POLICY_BY_SUBTOPIC[subtopic]] = webhookTopics[subtopic];
    }

    return {
      ok: true,
      policy: {
        dispatchPrimitive: "cron-announce",
        deliverySource: "config.delivery",
        effectivePolicy,
        briefDaily: {
          mode: briefMode,
          atLocalTime: briefAtLocalTime,
        },
        alertsEvaluate: {
          mode: alertsMode,
          everyMinutes: alertsEveryMinutes,
        },
        webhook: {
          defaultMode: webhookDefaultMode,
          topics: webhookTopics,
        },
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
