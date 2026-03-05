import { parseLocalTimeHHMM } from "./utils.js";

export type NotificationCronMode = "off" | "cron";
export type NotificationTrackMode = "off" | "track";
export type AlertsQuietMode = "ignore" | "suppress" | "defer_flush";

export const WEBHOOK_SUBTOPIC_KEYS = [
  "orders/create",
  "orders/updated",
  "products/update",
  "app/uninstalled",
  "unknown",
] as const;

export const MAX_ROUTING_PROFILES = 25;
export const ROUTING_PROFILE_ID_PATTERN = /^[a-z0-9][a-z0-9-_]{1,31}$/;

export type WebhookSubtopicKey = (typeof WEBHOOK_SUBTOPIC_KEYS)[number];
export type WebhookPolicyTopic =
  | "webhook/orders/create"
  | "webhook/orders/updated"
  | "webhook/products/update"
  | "webhook/app/uninstalled"
  | "webhook/unknown";

export type NotificationsRoutingProfileConfig = {
  id?: string;
  channel?: string;
  to?: string;
  timezone?: string;
  alertsQuietMode?: AlertsQuietMode;
  quietHours?: {
    startLocalTime?: string;
    endLocalTime?: string;
  };
};

export type NotificationsRoutingConfig = {
  profiles?: NotificationsRoutingProfileConfig[];
  topicRoutes?: {
    "brief/daily"?: string[];
    "alerts/evaluate"?: string[];
  };
};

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
  routing?: NotificationsRoutingConfig;
};

export type ResolvedRoutingProfile = {
  id: string;
  channel?: string;
  to: string;
  timezone: string;
  alertsQuietMode: AlertsQuietMode;
  quietHours?: {
    startLocalTime: string;
    endLocalTime: string;
  };
};

export type ResolvedTopicRoutes = {
  "brief/daily": string[];
  "alerts/evaluate": string[];
};

export type ResolvedRoutingPolicy = {
  profiles: ResolvedRoutingProfile[];
  topicRoutes: ResolvedTopicRoutes;
  dailyBriefTimingByProfile: Record<
    string,
    {
      baseAtLocalTime: string;
      effectiveAtLocalTime: string;
      adjustedForQuietHours: boolean;
    }
  >;
  quietHoursAdjustedProfiles: string[];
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
  routing?: ResolvedRoutingPolicy;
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

function parseAlertsQuietMode(value: unknown, fieldPath: string): AlertsQuietMode | null {
  if (value === undefined) return null;
  if (value === "ignore" || value === "suppress" || value === "defer_flush") return value;
  throw new Error(`${fieldPath} must be "ignore", "suppress", or "defer_flush"`);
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

function assertValidTimezone(value: string, fieldPath: string): string {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value }).format();
    return value;
  } catch {
    throw new Error(`${fieldPath} must be a valid IANA timezone`);
  }
}

function toMinutes(localTime: string): number {
  const parsed = parseLocalTimeHHMM(localTime);
  if (!parsed) {
    throw new Error(`Invalid local time: ${localTime}`);
  }
  return parsed.hh * 60 + parsed.mm;
}

function minutesToLocalTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60)
    .toString()
    .padStart(2, "0");
  const mm = Math.floor(normalized % 60)
    .toString()
    .padStart(2, "0");
  return `${hh}:${mm}`;
}

export function isLocalTimeInQuietWindow(params: {
  localTime: string;
  startLocalTime: string;
  endLocalTime: string;
}): boolean {
  const t = toMinutes(params.localTime);
  const start = toMinutes(params.startLocalTime);
  const end = toMinutes(params.endLocalTime);

  if (start === end) {
    return false;
  }
  if (start < end) {
    return t >= start && t < end;
  }
  return t >= start || t < end;
}

export function adjustDailyBriefForQuietHours(params: {
  baseAtLocalTime: string;
  quietHours?: { startLocalTime: string; endLocalTime: string };
}): { effectiveAtLocalTime: string; adjustedForQuietHours: boolean } {
  if (!params.quietHours) {
    return { effectiveAtLocalTime: params.baseAtLocalTime, adjustedForQuietHours: false };
  }

  const insideQuietHours = isLocalTimeInQuietWindow({
    localTime: params.baseAtLocalTime,
    startLocalTime: params.quietHours.startLocalTime,
    endLocalTime: params.quietHours.endLocalTime,
  });

  if (!insideQuietHours) {
    return { effectiveAtLocalTime: params.baseAtLocalTime, adjustedForQuietHours: false };
  }

  return {
    effectiveAtLocalTime: minutesToLocalTime(toMinutes(params.quietHours.endLocalTime)),
    adjustedForQuietHours: true,
  };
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

function resolveRoutingPolicy(params: {
  rootConfig: Record<string, unknown>;
  notifications: Record<string, unknown>;
  briefAtLocalTime: string;
}): ResolvedRoutingPolicy | undefined {
  const routingRaw = params.notifications.routing;
  if (routingRaw === undefined) return undefined;

  const routing = parseStrictObject(routingRaw, "notifications.routing", [
    "profiles",
    "topicRoutes",
  ]);

  const profilesRaw = routing.profiles;
  if (!Array.isArray(profilesRaw) || profilesRaw.length === 0) {
    throw new Error("notifications.routing.profiles must be a non-empty array");
  }
  if (profilesRaw.length > MAX_ROUTING_PROFILES) {
    throw new Error(`notifications.routing.profiles cannot exceed ${MAX_ROUTING_PROFILES} entries`);
  }

  const rootTimezoneRaw = params.rootConfig.timezone;
  const rootTimezone =
    typeof rootTimezoneRaw === "string" && rootTimezoneRaw.trim()
      ? assertValidTimezone(rootTimezoneRaw.trim(), "timezone")
      : "";

  const seenIds = new Set<string>();
  const profiles: ResolvedRoutingProfile[] = [];
  for (let i = 0; i < profilesRaw.length; i += 1) {
    const fieldPath = `notifications.routing.profiles[${i}]`;
    const profile = parseStrictObject(profilesRaw[i], fieldPath, [
      "id",
      "channel",
      "to",
      "timezone",
      "alertsQuietMode",
      "quietHours",
    ]);

    const idRaw = typeof profile.id === "string" ? profile.id.trim() : "";
    if (!idRaw || !ROUTING_PROFILE_ID_PATTERN.test(idRaw)) {
      throw new Error(`${fieldPath}.id must match ^[a-z0-9][a-z0-9-_]{1,31}$`);
    }
    if (seenIds.has(idRaw)) {
      throw new Error(`notifications.routing.profiles duplicate id: ${idRaw}`);
    }
    seenIds.add(idRaw);

    const to = typeof profile.to === "string" ? profile.to.trim() : "";
    if (!to) {
      throw new Error(`${fieldPath}.to is required`);
    }

    const channelRaw = typeof profile.channel === "string" ? profile.channel.trim() : "";
    const channel = channelRaw || undefined;

    const timezoneRaw = typeof profile.timezone === "string" ? profile.timezone.trim() : "";
    const timezoneSource = timezoneRaw || rootTimezone;
    if (!timezoneSource) {
      throw new Error(`${fieldPath}.timezone is required when root timezone is unavailable`);
    }
    const timezone = assertValidTimezone(timezoneSource, `${fieldPath}.timezone`);
    const alertsQuietMode =
      parseAlertsQuietMode(profile.alertsQuietMode, `${fieldPath}.alertsQuietMode`) ?? "ignore";

    let quietHours: { startLocalTime: string; endLocalTime: string } | undefined;
    if (profile.quietHours !== undefined) {
      const q = parseStrictObject(profile.quietHours, `${fieldPath}.quietHours`, [
        "startLocalTime",
        "endLocalTime",
      ]);
      const start = typeof q.startLocalTime === "string" ? q.startLocalTime.trim() : "";
      const end = typeof q.endLocalTime === "string" ? q.endLocalTime.trim() : "";
      if (!start || !parseLocalTimeHHMM(start)) {
        throw new Error(`${fieldPath}.quietHours.startLocalTime must be HH:MM`);
      }
      if (!end || !parseLocalTimeHHMM(end)) {
        throw new Error(`${fieldPath}.quietHours.endLocalTime must be HH:MM`);
      }
      if (start === end) {
        throw new Error(`${fieldPath}.quietHours start and end cannot be equal`);
      }
      quietHours = { startLocalTime: start, endLocalTime: end };
    }

    if ((alertsQuietMode === "suppress" || alertsQuietMode === "defer_flush") && !quietHours) {
      throw new Error(`${fieldPath}.quietHours is required when alertsQuietMode=${alertsQuietMode}`);
    }

    profiles.push({ id: idRaw, channel, to, timezone, alertsQuietMode, quietHours });
  }

  const topicRoutesRaw = routing.topicRoutes;
  const topicRoutes = parseStrictObject(topicRoutesRaw, "notifications.routing.topicRoutes", [
    "brief/daily",
    "alerts/evaluate",
  ]);

  const parseRouteList = (key: "brief/daily" | "alerts/evaluate"): string[] => {
    if (!(key in topicRoutes)) {
      throw new Error(`notifications.routing.topicRoutes.${key} is required`);
    }
    const raw = topicRoutes[key];
    if (!Array.isArray(raw) || raw.length === 0) {
      throw new Error(`notifications.routing.topicRoutes.${key} must be a non-empty array`);
    }
    const seen = new Set<string>();
    const list: string[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const value = typeof raw[i] === "string" ? raw[i].trim() : "";
      if (!value) {
        throw new Error(`notifications.routing.topicRoutes.${key}[${i}] must be a profile id`);
      }
      if (!seenIds.has(value)) {
        throw new Error(`notifications.routing.topicRoutes.${key}[${i}] references unknown profile id: ${value}`);
      }
      if (seen.has(value)) {
        throw new Error(`notifications.routing.topicRoutes.${key} contains duplicate profile id: ${value}`);
      }
      seen.add(value);
      list.push(value);
    }
    return list;
  };

  const resolvedTopicRoutes: ResolvedTopicRoutes = {
    "brief/daily": parseRouteList("brief/daily"),
    "alerts/evaluate": parseRouteList("alerts/evaluate"),
  };

  const profilesSorted = [...profiles].sort((a, b) => a.id.localeCompare(b.id));
  const dailyBriefTimingByProfile: Record<
    string,
    {
      baseAtLocalTime: string;
      effectiveAtLocalTime: string;
      adjustedForQuietHours: boolean;
    }
  > = {};
  const quietHoursAdjustedProfiles: string[] = [];

  for (const profile of profilesSorted) {
    const adjusted = adjustDailyBriefForQuietHours({
      baseAtLocalTime: params.briefAtLocalTime,
      quietHours: profile.quietHours,
    });
    dailyBriefTimingByProfile[profile.id] = {
      baseAtLocalTime: params.briefAtLocalTime,
      effectiveAtLocalTime: adjusted.effectiveAtLocalTime,
      adjustedForQuietHours: adjusted.adjustedForQuietHours,
    };
    if (adjusted.adjustedForQuietHours) {
      quietHoursAdjustedProfiles.push(profile.id);
    }
  }

  return {
    profiles: profilesSorted,
    topicRoutes: resolvedTopicRoutes,
    dailyBriefTimingByProfile,
    quietHoursAdjustedProfiles,
  };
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

    let resolvedRouting: ResolvedRoutingPolicy | undefined;

    const rootConfig = isPlainObject(rawConfig) ? rawConfig : {};
    const notificationsRaw = rootConfig.notifications;
    if (notificationsRaw !== undefined) {
      const notifications = parseStrictObject(notificationsRaw, "notifications", [
        "topics",
        "routing",
      ]);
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

      resolvedRouting = resolveRoutingPolicy({
        rootConfig,
        notifications,
        briefAtLocalTime,
      });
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
        routing: resolvedRouting,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
