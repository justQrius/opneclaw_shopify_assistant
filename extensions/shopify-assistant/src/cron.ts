import { randomUUID } from "node:crypto";
import * as path from "node:path";

import { isValidTimezone, parseLocalTimeHHMM, toSafeErrorMessage } from "./utils.js";
import {
  ensureStorageLayout,
  readJsonFile,
  resolveStateDir,
  withLock,
  writeJsonFile,
} from "./storage.js";
import {
  DEFAULT_ALERTS_EVERY_MINUTES,
  MAX_ALERTS_EVERY_MINUTES,
  MIN_ALERTS_EVERY_MINUTES,
} from "./notification-policy.js";

type CronSchedule =
  | { kind: "at"; at: string }
  | { kind: "every"; everyMs: number; anchorMs?: number }
  | { kind: "cron"; expr: string; tz?: string; staggerMs?: number };

type CronSessionTarget = "main" | "isolated";
type CronWakeMode = "next-heartbeat" | "now";

type CronPayload =
  | { kind: "systemEvent"; text: string }
  | {
      kind: "agentTurn";
      message: string;
      model?: string;
      thinking?: string;
      timeoutSeconds?: number;
      allowUnsafeExternalContent?: boolean;
    };

type CronDelivery = {
  mode: "none" | "announce" | "webhook";
  channel?: string;
  to?: string;
  accountId?: string;
  bestEffort?: boolean;
};

type CronJobCreate = {
  name: string;
  description?: string;
  enabled?: boolean;
  deleteAfterRun?: boolean;
  agentId?: string | null;
  sessionKey?: string | null;
  schedule: CronSchedule;
  sessionTarget: CronSessionTarget;
  wakeMode: CronWakeMode;
  payload: CronPayload;
  delivery?: CronDelivery;
};

type CronJobPatch = Partial<Omit<CronJobCreate, "payload" | "delivery">> & {
  payload?: Partial<CronPayload> & { kind: CronPayload["kind"] };
  delivery?: Partial<CronDelivery>;
};

type CronJob = {
  id: string;
  name: string;
  enabled: boolean;
  schedule: CronSchedule;
  sessionTarget: CronSessionTarget;
  wakeMode: CronWakeMode;
  payload: CronPayload;
  delivery?: CronDelivery;
};

type CronListPageResult = {
  jobs: CronJob[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
};

type GatewayCallOptions = {
  gatewayUrl?: string;
  gatewayToken?: string;
  timeoutMs?: number;
};

type CallGatewayTool = <T = unknown>(
  method: string,
  opts: GatewayCallOptions,
  params?: unknown,
) => Promise<T>;

async function callGatewayDirect<T = unknown>(
  method: string,
  opts: GatewayCallOptions,
  params?: unknown,
): Promise<T> {
  const PROTOCOL_VERSION = 3;
  const GATEWAY_CLIENT_ID = "gateway-client";
  const GATEWAY_CLIENT_MODE = "backend";
  const port = process.env.OPENCLAW_GATEWAY_PORT ?? "18789";
  const token = opts.gatewayToken ?? process.env.OPENCLAW_GATEWAY_TOKEN;
  const url = opts.gatewayUrl ?? `ws://127.0.0.1:${port}`;
  const timeoutMs = opts.timeoutMs ?? 15_000;

  // Use Node.js 22+ built-in WebSocket (no ws package needed).
  type MinimalWS = {
    send(data: string): void;
    close(): void;
    onmessage: ((evt: { data: unknown }) => void) | null;
    onerror: ((evt: unknown) => void) | null;
    onclose: (() => void) | null;
  };
  const WS = (globalThis as Record<string, unknown>)["WebSocket"] as
    | (new (url: string) => MinimalWS)
    | undefined;
  if (typeof WS !== "function") {
    throw new Error(
      "globalThis.WebSocket is not available. This plugin requires Node.js 22+ with built-in WebSocket support.",
    );
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const done = (err?: Error, value?: T): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      if (err) reject(err);
      else resolve(value as T);
    };

    const timer = setTimeout(
      () => done(new Error(`Gateway call timed out after ${timeoutMs}ms (method=${method})`)),
      timeoutMs,
    );

    type PendingCb = (frame: {
      ok: boolean;
      payload?: unknown;
      error?: { message?: string };
    }) => void;
    const pending = new Map<string, PendingCb>();

    const sendReq = (reqMethod: string, reqParams?: unknown): Promise<unknown> => {
      const id = randomUUID();
      return new Promise<unknown>((res, rej) => {
        pending.set(id, (frame) => {
          if (frame.ok) res(frame.payload);
          else rej(new Error(frame.error?.message ?? "gateway RPC error"));
        });
        ws.send(JSON.stringify({ type: "req", id, method: reqMethod, params: reqParams }));
      });
    };

    const ws = new WS(url);

    ws.onmessage = (evt: { data: unknown }) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(
          typeof evt.data === "string" ? evt.data : String(evt.data),
        ) as Record<string, unknown>;
      } catch {
        return;
      }

      // Server sends connect.challenge event first; respond with connect request.
      if (msg["type"] === "event" && msg["event"] === "connect.challenge") {
        void (async () => {
          try {
            await sendReq("connect", {
              minProtocol: PROTOCOL_VERSION,
              maxProtocol: PROTOCOL_VERSION,
              client: {
                // Must match gateway's allowlisted client-id schema.
                id: GATEWAY_CLIENT_ID,
                version: "dev",
                platform: process.platform,
                mode: GATEWAY_CLIENT_MODE,
              },
              caps: [],
              auth: token ? { token } : undefined,
              role: "operator",
              scopes: ["operator.admin"],
            });
            const result = await sendReq(method, params);
            done(undefined, result as T);
          } catch (err) {
            done(err instanceof Error ? err : new Error(String(err)));
          }
        })();
        return;
      }

      // Route response frames back to their pending callbacks.
      if (msg["type"] === "res" && typeof msg["id"] === "string") {
        const cb = pending.get(msg["id"]);
        if (cb) {
          pending.delete(msg["id"]);
          cb(msg as { ok: boolean; payload?: unknown; error?: { message?: string } });
        }
      }
    };

    ws.onerror = (evt: unknown) => {
      const errMsg =
        typeof evt === "object" && evt !== null && "message" in evt
          ? String((evt as { message: unknown }).message)
          : String(evt);
      done(new Error(`Gateway WebSocket error: ${errMsg}`));
    };

    ws.onclose = () => {
      if (!settled) {
        done(new Error("Gateway connection closed before request completed"));
      }
    };
  });
}

type CronInstallStateV1 = {
  version: 1;
  jobs: {
    refresh?: string;
    dailyBrief?: string;
    alerts?: string;
  };
  updatedAt?: string;
};

type CronInstallStateV2 = {
  version: 2;
  jobs: {
    refresh?: string;
    dailyBriefByProfile: Record<string, string>;
    alertsByProfile: Record<string, string>;
    alertsFlushByProfile?: Record<string, string>;
  };
  updatedAt?: string;
};

type CronInstallState = CronInstallStateV1 | CronInstallStateV2;

export type InstallCronRoutingProfile = {
  id: string;
  channel?: string;
  to: string;
  timezone: string;
  dailyBriefAtLocalTime: string;
  dailyBriefEnabled: boolean;
  alertsEnabled: boolean;
  alertsEveryMinutes: number;
  alertsQuietMode?: "ignore" | "suppress" | "defer_flush";
  quietHoursAdjusted?: boolean;
  quietHours?: {
    startLocalTime: string;
    endLocalTime: string;
  };
};

export type InstallCronRoutingConfig = {
  profiles: InstallCronRoutingProfile[];
  topicRoutes: {
    briefDaily: string[];
    alertsEvaluate: string[];
  };
};

export type InstallCronArgs = {
  /** Storage key used for state and to disambiguate job names. */
  storeKey?: string;
  /** Chat/peer ID for proactive message delivery (daily brief, alerts, cron results). */
  chatId?: string;
  /**
   * Optional channel identifier (e.g. "telegram", "discord", "whatsapp").
   * When omitted, OpenClaw routes by peer ID using whichever channel owns it.
   */
  channel?: string;
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;

  /** Refresh snapshot cadence. Default: 6. */
  refreshEveryHours?: number;
  /** Daily brief local time, HH:MM. Default: 09:00. */
  dailyBriefAtLocalTime?: string;
  /** Optional policy toggle for daily brief cron. */
  dailyBriefEnabled?: boolean;
  /** IANA timezone for daily brief cron. Default: UTC. */
  timezone?: string;
  /** Optional policy toggle for alerts cron. */
  alertsEnabled?: boolean;
  /** Optional policy cadence for alerts cron in minutes. Default: 60. */
  alertsEveryMinutes?: number;
  /** Optional routed delivery plan. When set, daily brief and alerts fan out per profile. */
  routing?: InstallCronRoutingConfig;

  /** Optional gateway overrides (usually not needed for local gateway). */
  gatewayUrl?: string;
  gatewayToken?: string;
  timeoutMs?: number;
};

type InstallCronDetails =
  | {
      ok: true;
      storeKey: string;
      statePath: string;
      jobs: Array<{
        kind: "refresh" | "dailyBrief" | "alerts" | "alertsFlush";
        id: string;
        name: string;
        profileId?: string;
      }>;
    }
  | {
      ok: false;
      error: string;
    };

function buildJobNames(storeKey: string) {
  const prefix = `shopify-assistant:${storeKey}`;
  return {
    refresh: `${prefix}:refresh`,
    dailyBrief: `${prefix}:daily-brief`,
    alerts: `${prefix}:alerts`,
    alertsFlushForProfile(profileId: string) {
      return `${prefix}:alerts-flush:${profileId}`;
    },
    dailyBriefForProfile(profileId: string) {
      return `${prefix}:daily-brief:${profileId}`;
    },
    alertsForProfile(profileId: string) {
      return `${prefix}:alerts:${profileId}`;
    },
  } as const;
}

function buildEvaluateAlertsArgsJson(profile: InstallCronRoutingProfile): string {
  const args: Record<string, unknown> = {
    profileId: profile.id,
    timezoneOverride: profile.timezone,
    quietMode: profile.alertsQuietMode ?? "ignore",
  };
  if (profile.quietHours) {
    args.quietHours = {
      startLocalTime: profile.quietHours.startLocalTime,
      endLocalTime: profile.quietHours.endLocalTime,
    };
  }
  return JSON.stringify(args);
}

function buildRoutedAlertsMessage(params: {
  profile: InstallCronRoutingProfile;
  intent: "regular" | "flush";
}): string {
  const argsJson = buildEvaluateAlertsArgsJson(params.profile);
  if (params.intent === "flush") {
    return [
      `Run shopify.evaluateAlerts once for routed profile "${params.profile.id}" with deferred flush intent.`,
      `Use args exactly: ${argsJson}`,
      "If queued quiet-hours alert summaries exist for this profile, flush once and clear queue entries for that profile.",
    ].join(" ");
  }
  return [
    `Run shopify.evaluateAlerts for routed profile "${params.profile.id}" and respect quiet-hours policy.`,
    `Use args exactly: ${argsJson}`,
    "Announce only actionable items from the tool response.",
  ].join(" ");
}

export function buildJobs(params: {
  storeKey: string;
  chatId: string;
  channel?: string;
  refreshEveryHours: number;
  dailyBriefAtLocalTime: { hh: number; mm: number };
  dailyBriefEnabled: boolean;
  alertsEnabled: boolean;
  alertsEveryMinutes: number;
  timezone: string;
}) {
  const names = buildJobNames(params.storeKey);
  const delivery: CronDelivery = {
    mode: "announce",
    channel: params.channel,
    to: params.chatId,
  };
  const sessionTarget: CronSessionTarget = "isolated";
  const wakeMode: CronWakeMode = "next-heartbeat";

  const refresh: CronJobCreate = {
    name: names.refresh,
    description: `Shopify assistant: refresh snapshots for ${params.storeKey}.`,
    enabled: true,
    schedule: { kind: "every", everyMs: params.refreshEveryHours * 60 * 60 * 1000 },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Refresh Shopify snapshots now. Do not include PII. If a sync tool exists, run it with triggeredBy=cron.",
    },
    delivery,
  };

  const dailyBrief: CronJobCreate = {
    name: names.dailyBrief,
    description: `Shopify assistant: daily brief for ${params.storeKey}.`,
    enabled: params.dailyBriefEnabled,
    schedule: {
      kind: "cron",
      expr: `${params.dailyBriefAtLocalTime.mm} ${params.dailyBriefAtLocalTime.hh} * * *`,
      tz: params.timezone,
    },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Generate the daily brief from existing snapshots and post it. Do not implement new logic; call existing tools if available.",
    },
    delivery,
  };

  const alerts: CronJobCreate = {
    name: names.alerts,
    description: `Shopify assistant: evaluate alerts for ${params.storeKey}.`,
    enabled: params.alertsEnabled,
    schedule: { kind: "every", everyMs: params.alertsEveryMinutes * 60 * 1000 },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Evaluate configured alerts (e.g., low stock) using existing snapshots and announce only actionable items. Do not implement new alert logic.",
    },
    delivery,
  };

  return { refresh, dailyBrief, alerts } as const;
}

type InstalledJob = {
  kind: "refresh" | "dailyBrief" | "alerts" | "alertsFlush";
  id: string;
  name: string;
  profileId?: string;
};

function parseCronState(value: unknown): CronInstallState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw.version === 1) {
    const jobs = raw.jobs as Record<string, unknown> | undefined;
    if (!jobs || typeof jobs !== "object") return null;
    return {
      version: 1,
      jobs: {
        refresh: typeof jobs.refresh === "string" ? jobs.refresh : undefined,
        dailyBrief: typeof jobs.dailyBrief === "string" ? jobs.dailyBrief : undefined,
        alerts: typeof jobs.alerts === "string" ? jobs.alerts : undefined,
      },
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    };
  }
  if (raw.version === 2) {
    const jobs = raw.jobs as Record<string, unknown> | undefined;
    if (!jobs || typeof jobs !== "object") return null;
    const dailyBriefByProfileRaw =
      jobs.dailyBriefByProfile && typeof jobs.dailyBriefByProfile === "object"
        ? (jobs.dailyBriefByProfile as Record<string, unknown>)
        : {};
    const alertsByProfileRaw =
      jobs.alertsByProfile && typeof jobs.alertsByProfile === "object"
        ? (jobs.alertsByProfile as Record<string, unknown>)
        : {};
    const alertsFlushByProfileRaw =
      jobs.alertsFlushByProfile && typeof jobs.alertsFlushByProfile === "object"
        ? (jobs.alertsFlushByProfile as Record<string, unknown>)
        : {};
    const dailyBriefByProfile: Record<string, string> = {};
    const alertsByProfile: Record<string, string> = {};
    const alertsFlushByProfile: Record<string, string> = {};
    for (const [profileId, jobId] of Object.entries(dailyBriefByProfileRaw)) {
      if (typeof jobId === "string" && jobId.trim()) {
        dailyBriefByProfile[profileId] = jobId;
      }
    }
    for (const [profileId, jobId] of Object.entries(alertsByProfileRaw)) {
      if (typeof jobId === "string" && jobId.trim()) {
        alertsByProfile[profileId] = jobId;
      }
    }
    for (const [profileId, jobId] of Object.entries(alertsFlushByProfileRaw)) {
      if (typeof jobId === "string" && jobId.trim()) {
        alertsFlushByProfile[profileId] = jobId;
      }
    }
    return {
      version: 2,
      jobs: {
        refresh: typeof jobs.refresh === "string" ? jobs.refresh : undefined,
        dailyBriefByProfile,
        alertsByProfile,
        alertsFlushByProfile,
      },
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    };
  }
  return null;
}

function sortedRecord(input: Record<string, string>): Record<string, string> {
  const entries = Object.entries(input).sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(entries);
}

async function listCronJobsByPrefix(params: {
  callGatewayTool: CallGatewayTool;
  gateway: GatewayCallOptions;
  queryPrefix: string;
  requiredNames?: Set<string>;
  allowEarlyStop?: boolean;
}): Promise<Map<string, CronJob>> {
  const byName = new Map<string, CronJob>();
  let offset = 0;
  const limit = 200;

  while (true) {
    const page = await params.callGatewayTool<CronListPageResult>("cron.list", params.gateway, {
      includeDisabled: true,
      query: params.queryPrefix,
      limit,
      offset,
      sortBy: "name",
      sortDir: "asc",
    });

    for (const job of page.jobs ?? []) {
      if (job?.name) {
        byName.set(job.name, job);
      }
    }

    if (
      params.allowEarlyStop &&
      params.requiredNames &&
      params.requiredNames.size > 0
    ) {
      let foundAll = true;
      for (const name of params.requiredNames) {
        if (!byName.has(name)) {
          foundAll = false;
          break;
        }
      }
      if (foundAll) {
        break;
      }
    }

    if (!page.hasMore) {
      break;
    }
    if (typeof page.nextOffset === "number") {
      offset = page.nextOffset;
    } else {
      offset += limit;
    }
  }

  return byName;
}

function parseRoutingConfig(
  routing: InstallCronRoutingConfig | undefined,
): { ok: true; value: InstallCronRoutingConfig } | { ok: false; error: string } {
  if (!routing) {
    return { ok: false, error: "routing config is missing" };
  }
  if (!Array.isArray(routing.profiles) || routing.profiles.length === 0) {
    return { ok: false, error: "routing.profiles must be a non-empty array" };
  }
  if (!routing.topicRoutes || typeof routing.topicRoutes !== "object") {
    return { ok: false, error: "routing.topicRoutes is required" };
  }
  if (!Array.isArray(routing.topicRoutes.briefDaily) || routing.topicRoutes.briefDaily.length === 0) {
    return { ok: false, error: "routing.topicRoutes.briefDaily must be a non-empty array" };
  }
  if (!Array.isArray(routing.topicRoutes.alertsEvaluate) || routing.topicRoutes.alertsEvaluate.length === 0) {
    return { ok: false, error: "routing.topicRoutes.alertsEvaluate must be a non-empty array" };
  }
  const ids = new Set<string>();
  const normalizedProfiles: InstallCronRoutingProfile[] = [];
  for (const profile of routing.profiles) {
    if (!profile || typeof profile !== "object") {
      return { ok: false, error: "routing.profiles entries must be objects" };
    }
    const id = typeof profile.id === "string" ? profile.id.trim() : "";
    if (!id) {
      return { ok: false, error: "routing.profiles[].id is required" };
    }
    if (ids.has(id)) {
      return { ok: false, error: `routing.profiles duplicate id: ${id}` };
    }
    ids.add(id);

    if (typeof profile.to !== "string" || !profile.to.trim()) {
      return { ok: false, error: `routing profile ${id} requires non-empty to` };
    }
    if (!isValidTimezone(profile.timezone)) {
      return { ok: false, error: `routing profile ${id} has invalid timezone` };
    }
    if (!parseLocalTimeHHMM(profile.dailyBriefAtLocalTime)) {
      return { ok: false, error: `routing profile ${id} has invalid dailyBriefAtLocalTime` };
    }
    const alertsQuietMode = (() => {
      if (profile.alertsQuietMode === undefined) return "ignore" as const;
      if (
        profile.alertsQuietMode === "ignore" ||
        profile.alertsQuietMode === "suppress" ||
        profile.alertsQuietMode === "defer_flush"
      ) {
        return profile.alertsQuietMode;
      }
      return null;
    })();
    if (!alertsQuietMode) {
      return {
        ok: false,
        error: `routing profile ${id} alertsQuietMode must be ignore|suppress|defer_flush`,
      };
    }
    let quietHours:
      | { startLocalTime: string; endLocalTime: string }
      | undefined;
    if (profile.quietHours) {
      const startLocalTime =
        typeof profile.quietHours.startLocalTime === "string"
          ? profile.quietHours.startLocalTime.trim()
          : "";
      const endLocalTime =
        typeof profile.quietHours.endLocalTime === "string"
          ? profile.quietHours.endLocalTime.trim()
          : "";
      if (!parseLocalTimeHHMM(startLocalTime) || !parseLocalTimeHHMM(endLocalTime)) {
        return { ok: false, error: `routing profile ${id} has invalid quietHours` };
      }
      if (startLocalTime === endLocalTime) {
        return { ok: false, error: `routing profile ${id} quietHours start/end cannot be equal` };
      }
      quietHours = { startLocalTime, endLocalTime };
    }
    if ((alertsQuietMode === "suppress" || alertsQuietMode === "defer_flush") && !quietHours) {
      return {
        ok: false,
        error: `routing profile ${id} requires quietHours when alertsQuietMode=${alertsQuietMode}`,
      };
    }
    if (
      !Number.isFinite(profile.alertsEveryMinutes) ||
      Math.floor(profile.alertsEveryMinutes) !== profile.alertsEveryMinutes ||
      profile.alertsEveryMinutes < MIN_ALERTS_EVERY_MINUTES ||
      profile.alertsEveryMinutes > MAX_ALERTS_EVERY_MINUTES
    ) {
      return {
        ok: false,
        error: `routing profile ${id} alertsEveryMinutes must be ${MIN_ALERTS_EVERY_MINUTES}-${MAX_ALERTS_EVERY_MINUTES}`,
      };
    }
    normalizedProfiles.push({
      ...profile,
      id,
      channel: typeof profile.channel === "string" && profile.channel.trim() ? profile.channel.trim() : undefined,
      to: profile.to.trim(),
      timezone: profile.timezone,
      alertsQuietMode,
      quietHours,
    });
  }
  for (const key of routing.topicRoutes.briefDaily) {
    if (!ids.has(key)) {
      return { ok: false, error: `routing.topicRoutes.briefDaily references unknown profile: ${key}` };
    }
  }
  for (const key of routing.topicRoutes.alertsEvaluate) {
    if (!ids.has(key)) {
      return { ok: false, error: `routing.topicRoutes.alertsEvaluate references unknown profile: ${key}` };
    }
  }
  return {
    ok: true,
    value: {
      profiles: normalizedProfiles,
      topicRoutes: {
        briefDaily: [...routing.topicRoutes.briefDaily],
        alertsEvaluate: [...routing.topicRoutes.alertsEvaluate],
      },
    },
  };
}

function buildRoutedJobs(params: {
  storeKey: string;
  refreshEveryHours: number;
  refreshDelivery: { channel?: string; to: string };
  routing: InstallCronRoutingConfig;
}): {
  refresh: CronJobCreate;
  dailyBrief: Array<{ profileId: string; create: CronJobCreate }>;
  alerts: Array<{ profileId: string; create: CronJobCreate }>;
  alertsFlush: Array<{ profileId: string; create: CronJobCreate }>;
} {
  const names = buildJobNames(params.storeKey);
  const sessionTarget: CronSessionTarget = "isolated";
  const wakeMode: CronWakeMode = "next-heartbeat";

  const refresh: CronJobCreate = {
    name: names.refresh,
    description: `Shopify assistant: refresh snapshots for ${params.storeKey}.`,
    enabled: true,
    schedule: { kind: "every", everyMs: params.refreshEveryHours * 60 * 60 * 1000 },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Refresh Shopify snapshots now. Do not include PII. If a sync tool exists, run it with triggeredBy=cron.",
    },
    delivery: {
      mode: "announce",
      channel: params.refreshDelivery.channel,
      to: params.refreshDelivery.to,
    },
  };

  const profileById = new Map(
    params.routing.profiles.map((profile) => [profile.id, profile] as const),
  );
  const dailyBrief = params.routing.topicRoutes.briefDaily.map((profileId) => {
    const profile = profileById.get(profileId) as InstallCronRoutingProfile;
    const localTime = parseLocalTimeHHMM(profile.dailyBriefAtLocalTime) as { hh: number; mm: number };
    return {
      profileId,
      create: {
        name: names.dailyBriefForProfile(profileId),
        description: `Shopify assistant: daily brief for ${params.storeKey} (${profileId}).`,
        enabled: profile.dailyBriefEnabled,
        schedule: {
          kind: "cron",
          expr: `${localTime.mm} ${localTime.hh} * * *`,
          tz: profile.timezone,
        },
        sessionTarget,
        wakeMode,
        payload: {
          kind: "agentTurn",
          message:
            "Generate the daily brief from existing snapshots and post it. Do not implement new logic; call existing tools if available.",
        },
        delivery: {
          mode: "announce",
          channel: profile.channel,
          to: profile.to,
        },
      },
    };
  });

  const alerts = params.routing.topicRoutes.alertsEvaluate.map((profileId) => {
    const profile = profileById.get(profileId) as InstallCronRoutingProfile;
    return {
      profileId,
      create: {
        name: names.alertsForProfile(profileId),
        description: `Shopify assistant: evaluate alerts for ${params.storeKey} (${profileId}).`,
        enabled: profile.alertsEnabled,
        schedule: { kind: "every", everyMs: profile.alertsEveryMinutes * 60 * 1000 },
        sessionTarget,
        wakeMode,
        payload: {
          kind: "agentTurn",
          message: buildRoutedAlertsMessage({ profile, intent: "regular" }),
        },
        delivery: {
          mode: "announce",
          channel: profile.channel,
          to: profile.to,
        },
      },
    };
  });

  const alertsFlush = params.routing.topicRoutes.alertsEvaluate
    .map((profileId) => profileById.get(profileId) as InstallCronRoutingProfile)
    .filter((profile) => profile.alertsQuietMode === "defer_flush" && Boolean(profile.quietHours))
    .map((profile) => {
      const quietEnd = parseLocalTimeHHMM(profile.quietHours?.endLocalTime ?? "");
      const hh = quietEnd?.hh ?? 7;
      const mm = quietEnd?.mm ?? 0;
      return {
        profileId: profile.id,
        create: {
          name: names.alertsFlushForProfile(profile.id),
          description: `Shopify assistant: flush deferred alerts for ${params.storeKey} (${profile.id}).`,
          enabled: profile.alertsEnabled,
          schedule: {
            kind: "cron",
            expr: `${mm} ${hh} * * *`,
            tz: profile.timezone,
          },
          sessionTarget,
          wakeMode,
          payload: {
            kind: "agentTurn",
            message: buildRoutedAlertsMessage({ profile, intent: "flush" }),
          },
          delivery: {
            mode: "announce",
            channel: profile.channel,
            to: profile.to,
          },
        },
      };
    });

  return { refresh, dailyBrief, alerts, alertsFlush };
}

async function upsertCronJob(params: {
  callGatewayTool: CallGatewayTool;
  gateway: GatewayCallOptions;
  existingJobId?: string;
  create: CronJobCreate;
}): Promise<CronJob> {
  const patch: CronJobPatch = {
    name: params.create.name,
    description: params.create.description,
    enabled: params.create.enabled,
    deleteAfterRun: params.create.deleteAfterRun,
    agentId: params.create.agentId,
    sessionKey: params.create.sessionKey,
    schedule: params.create.schedule,
    sessionTarget: params.create.sessionTarget,
    wakeMode: params.create.wakeMode,
    payload:
      params.create.payload.kind === "agentTurn"
        ? { kind: "agentTurn", message: params.create.payload.message }
        : { kind: "systemEvent", text: (params.create.payload as { text?: string }).text ?? "" },
    delivery: params.create.delivery,
  };

  if (params.existingJobId) {
    try {
      return await params.callGatewayTool<CronJob>("cron.update", params.gateway, {
        id: params.existingJobId,
        patch,
      });
    } catch {
      // If the job was removed manually, fall through to add.
    }
  }

  return await params.callGatewayTool<CronJob>("cron.add", params.gateway, params.create);
}

async function disableCronJobById(params: {
  callGatewayTool: CallGatewayTool;
  gateway: GatewayCallOptions;
  jobId?: string;
}): Promise<void> {
  if (!params.jobId) return;
  try {
    await params.callGatewayTool<CronJob>("cron.update", params.gateway, {
      id: params.jobId,
      patch: { enabled: false },
    });
  } catch {
    // ignore if job was removed
  }
}

function sortedInstalledJobs(jobs: InstalledJob[]): InstalledJob[] {
  return [...jobs].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind);
    return (a.profileId ?? "").localeCompare(b.profileId ?? "");
  });
}

function isRoutedDailyBriefJobName(storeKey: string, name: string): boolean {
  const prefix = `shopify-assistant:${storeKey}:daily-brief:`;
  return name.startsWith(prefix);
}

function isRoutedAlertsJobName(storeKey: string, name: string): boolean {
  const prefix = `shopify-assistant:${storeKey}:alerts:`;
  return name.startsWith(prefix);
}

function isRoutedAlertsFlushJobName(storeKey: string, name: string): boolean {
  const prefix = `shopify-assistant:${storeKey}:alerts-flush:`;
  return name.startsWith(prefix);
}

export const installCronTool = {
  name: "shopify.installCron",
  label: "Install Shopify Assistant Cron Jobs",
  description:
    "Create or update Shopify assistant cron jobs (refresh, daily brief, alerts) and persist their IDs for idempotent installs.",
  parameters: {
    type: "object",
    properties: {
      storeKey: { type: "string" },
      chatId: { type: "string", description: "Chat/peer ID for proactive message delivery" },
      channel: { type: "string", description: "Channel identifier, e.g. telegram, discord, whatsapp. Omit to let OpenClaw route by peer ID." },
      stateDir: { type: "string" },
      refreshEveryHours: { type: "number", minimum: 1, maximum: 24 },
      dailyBriefAtLocalTime: { type: "string", description: "HH:MM" },
      dailyBriefEnabled: { type: "boolean" },
      timezone: { type: "string", description: "IANA timezone, e.g. America/New_York" },
      alertsEnabled: { type: "boolean" },
      alertsEveryMinutes: {
        type: "number",
        minimum: MIN_ALERTS_EVERY_MINUTES,
        maximum: MAX_ALERTS_EVERY_MINUTES,
      },
      routing: {
        type: "object",
        description:
          "Optional routed delivery plan with per-profile dailyBrief/alerts fanout.",
      },
      gatewayUrl: { type: "string" },
      gatewayToken: { type: "string" },
      timeoutMs: { type: "number", minimum: 1 },
    },
  },
  async execute(_toolCallId: string, args: InstallCronArgs) {
    const storeKey = typeof args.storeKey === "string" ? args.storeKey.trim().toLowerCase() : "";
    const chatId = typeof args.chatId === "string" ? args.chatId.trim() : "";
    const channel = typeof args.channel === "string" && args.channel.trim() ? args.channel.trim() : undefined;
    if (!storeKey) {
      const details: InstallCronDetails = { ok: false, error: "storeKey is required" };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }
    if (!chatId) {
      const details: InstallCronDetails = { ok: false, error: "chatId is required" };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const stateDir =
      typeof args.stateDir === "string" && args.stateDir.trim()
        ? path.resolve(args.stateDir.trim())
        : resolveStateDir(process.env);

    const refreshEveryHours =
      typeof args.refreshEveryHours === "number" && Number.isFinite(args.refreshEveryHours)
        ? Math.min(24, Math.max(1, Math.floor(args.refreshEveryHours)))
        : 6;

    const timezone =
      typeof args.timezone === "string" && args.timezone.trim() ? args.timezone.trim() : "UTC";
    if (!isValidTimezone(timezone)) {
      const details: InstallCronDetails = { ok: false, error: `Invalid IANA timezone: ${timezone}` };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const dailyBriefAtLocalTimeRaw =
      typeof args.dailyBriefAtLocalTime === "string" && args.dailyBriefAtLocalTime.trim()
        ? args.dailyBriefAtLocalTime.trim()
        : "09:00";
    const dailyBriefAtLocalTime = parseLocalTimeHHMM(dailyBriefAtLocalTimeRaw);
    if (!dailyBriefAtLocalTime) {
      const details: InstallCronDetails = {
        ok: false,
        error: "dailyBriefAtLocalTime must be in HH:MM format",
      };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }
    const dailyBriefEnabled =
      typeof args.dailyBriefEnabled === "boolean" ? args.dailyBriefEnabled : true;
    const alertsEnabled = typeof args.alertsEnabled === "boolean" ? args.alertsEnabled : true;
    const alertsEveryMinutes = (() => {
      if (args.alertsEveryMinutes === undefined) return DEFAULT_ALERTS_EVERY_MINUTES;
      if (
        typeof args.alertsEveryMinutes !== "number" ||
        !Number.isFinite(args.alertsEveryMinutes) ||
        Math.floor(args.alertsEveryMinutes) !== args.alertsEveryMinutes
      ) {
        return null;
      }
      if (
        args.alertsEveryMinutes < MIN_ALERTS_EVERY_MINUTES ||
        args.alertsEveryMinutes > MAX_ALERTS_EVERY_MINUTES
      ) {
        return null;
      }
      return args.alertsEveryMinutes;
    })();
    if (alertsEveryMinutes === null) {
      const details: InstallCronDetails = {
        ok: false,
        error: `alertsEveryMinutes must be an integer between ${MIN_ALERTS_EVERY_MINUTES} and ${MAX_ALERTS_EVERY_MINUTES}`,
      };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const gateway: GatewayCallOptions = {
      gatewayUrl: typeof args.gatewayUrl === "string" ? args.gatewayUrl : undefined,
      gatewayToken: typeof args.gatewayToken === "string" ? args.gatewayToken : undefined,
      timeoutMs:
        typeof args.timeoutMs === "number" && Number.isFinite(args.timeoutMs)
          ? Math.max(1, Math.floor(args.timeoutMs))
          : undefined,
    };

    try {
      const layout = await ensureStorageLayout(storeKey, { stateDir });
      const statePath = path.join(layout.baseDir, "cron-state.json");

      const callGatewayTool = callGatewayDirect;
      const names = buildJobNames(storeKey);

      const result = await withLock(statePath, async () => {
        const priorRead = await readJsonFile<unknown>(statePath, null).catch(() => ({
          value: null as CronInstallState | null,
          exists: false,
        }));
        const prior = parseCronState(priorRead.value);
        const routingParsed = parseRoutingConfig(args.routing);

        if (routingParsed.ok) {
          const routing = routingParsed.value;
          const routedJobs = buildRoutedJobs({
            storeKey,
            refreshEveryHours,
            refreshDelivery: { channel, to: chatId },
            routing,
          });

          const requiredNames = new Set<string>([
            names.refresh,
            names.dailyBrief,
            names.alerts,
            ...routedJobs.dailyBrief.map((entry) => entry.create.name),
            ...routedJobs.alerts.map((entry) => entry.create.name),
            ...routedJobs.alertsFlush.map((entry) => entry.create.name),
          ]);
          const discovered = await listCronJobsByPrefix({
            callGatewayTool,
            gateway,
            queryPrefix: `shopify-assistant:${storeKey}:`,
            requiredNames,
            allowEarlyStop: true,
          });

          const priorRefresh =
            prior?.jobs.refresh ??
            (prior?.version === 1 ? prior.jobs.refresh : undefined);
          const refreshJob = await upsertCronJob({
            callGatewayTool,
            gateway,
            existingJobId: priorRefresh ?? discovered.get(names.refresh)?.id,
            create: routedJobs.refresh,
          });

          const dailyBriefByProfile: Record<string, string> = {};
          const alertsByProfile: Record<string, string> = {};
          const alertsFlushByProfile: Record<string, string> = {};
          const installedJobs: InstalledJob[] = [
            { kind: "refresh", id: refreshJob.id, name: refreshJob.name },
          ];

          const priorDailyByProfile =
            prior?.version === 2 ? prior.jobs.dailyBriefByProfile : {};
          for (const route of routedJobs.dailyBrief) {
            const job = await upsertCronJob({
              callGatewayTool,
              gateway,
              existingJobId:
                priorDailyByProfile[route.profileId] ??
                discovered.get(route.create.name)?.id,
              create: route.create,
            });
            dailyBriefByProfile[route.profileId] = job.id;
            installedJobs.push({
              kind: "dailyBrief",
              id: job.id,
              name: job.name,
              profileId: route.profileId,
            });
          }

          const priorAlertsByProfile =
            prior?.version === 2 ? prior.jobs.alertsByProfile : {};
          for (const route of routedJobs.alerts) {
            const job = await upsertCronJob({
              callGatewayTool,
              gateway,
              existingJobId:
                priorAlertsByProfile[route.profileId] ??
                discovered.get(route.create.name)?.id,
              create: route.create,
            });
            alertsByProfile[route.profileId] = job.id;
            installedJobs.push({
              kind: "alerts",
              id: job.id,
              name: job.name,
              profileId: route.profileId,
            });
          }

          const desiredAlertsFlushProfiles = new Set(
            routedJobs.alertsFlush.map((entry) => entry.profileId),
          );
          const priorAlertsFlushByProfile =
            prior?.version === 2 ? prior.jobs.alertsFlushByProfile ?? {} : {};
          for (const route of routedJobs.alertsFlush) {
            const job = await upsertCronJob({
              callGatewayTool,
              gateway,
              existingJobId:
                priorAlertsFlushByProfile[route.profileId] ??
                discovered.get(route.create.name)?.id,
              create: route.create,
            });
            alertsFlushByProfile[route.profileId] = job.id;
            installedJobs.push({
              kind: "alertsFlush",
              id: job.id,
              name: job.name,
              profileId: route.profileId,
            });
          }
          for (const [profileId, jobId] of Object.entries(priorAlertsFlushByProfile)) {
            if (!desiredAlertsFlushProfiles.has(profileId)) {
              await disableCronJobById({ callGatewayTool, gateway, jobId });
            }
          }
          for (const [name, job] of discovered.entries()) {
            if (!isRoutedAlertsFlushJobName(storeKey, name)) continue;
            const profileId = name.slice(`shopify-assistant:${storeKey}:alerts-flush:`.length);
            if (!desiredAlertsFlushProfiles.has(profileId)) {
              await disableCronJobById({ callGatewayTool, gateway, jobId: job.id });
            }
          }

          // First routed apply migration: disable legacy single dailyBrief/alerts jobs.
          await disableCronJobById({
            callGatewayTool,
            gateway,
            jobId: discovered.get(names.dailyBrief)?.id ?? (prior?.version === 1 ? prior.jobs.dailyBrief : undefined),
          });
          await disableCronJobById({
            callGatewayTool,
            gateway,
            jobId: discovered.get(names.alerts)?.id ?? (prior?.version === 1 ? prior.jobs.alerts : undefined),
          });

          const nextState: CronInstallStateV2 = {
            version: 2,
            jobs: {
              refresh: refreshJob.id,
              dailyBriefByProfile: sortedRecord(dailyBriefByProfile),
              alertsByProfile: sortedRecord(alertsByProfile),
              ...(Object.keys(alertsFlushByProfile).length > 0
                ? { alertsFlushByProfile: sortedRecord(alertsFlushByProfile) }
                : {}),
            },
            updatedAt: new Date().toISOString(),
          };
          await writeJsonFile(statePath, nextState);

          return {
            statePath,
            jobs: sortedInstalledJobs(installedJobs),
          };
        }

        const jobs = buildJobs({
          storeKey,
          chatId,
          channel,
          refreshEveryHours,
          dailyBriefAtLocalTime,
          dailyBriefEnabled,
          alertsEnabled,
          alertsEveryMinutes,
          timezone,
        });

        // Routing-off cleanup: full paginated scan, no early stop.
        const discovered = await listCronJobsByPrefix({
          callGatewayTool,
          gateway,
          queryPrefix: `shopify-assistant:${storeKey}:`,
          allowEarlyStop: false,
        });

        for (const [name, job] of discovered.entries()) {
          if (
            isRoutedDailyBriefJobName(storeKey, name) ||
            isRoutedAlertsJobName(storeKey, name) ||
            isRoutedAlertsFlushJobName(storeKey, name)
          ) {
            await disableCronJobById({ callGatewayTool, gateway, jobId: job.id });
          }
        }

        const refreshJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId:
            (prior?.version === 1 ? prior.jobs.refresh : prior?.jobs.refresh) ??
            discovered.get(names.refresh)?.id,
          create: jobs.refresh,
        });
        const dailyBriefJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId:
            (prior?.version === 1 ? prior.jobs.dailyBrief : undefined) ??
            discovered.get(names.dailyBrief)?.id,
          create: jobs.dailyBrief,
        });
        const alertsJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId:
            (prior?.version === 1 ? prior.jobs.alerts : undefined) ??
            discovered.get(names.alerts)?.id,
          create: jobs.alerts,
        });

        const nextState: CronInstallStateV1 = {
          version: 1,
          jobs: {
            refresh: refreshJob.id,
            dailyBrief: dailyBriefJob.id,
            alerts: alertsJob.id,
          },
          updatedAt: new Date().toISOString(),
        };
        await writeJsonFile(statePath, nextState);

        return {
          statePath,
          jobs: sortedInstalledJobs([
            { kind: "refresh", id: refreshJob.id, name: refreshJob.name },
            { kind: "dailyBrief", id: dailyBriefJob.id, name: dailyBriefJob.name },
            { kind: "alerts", id: alertsJob.id, name: alertsJob.name },
          ]),
        };
      });

      const details: InstallCronDetails = {
        ok: true,
        storeKey,
        statePath: result.statePath,
        jobs: result.jobs,
      };
      const text =
        "Installed cron jobs:\n" +
        result.jobs
          .map((j) =>
            `- ${j.kind}${j.profileId ? `:${j.profileId}` : ""}: ${j.id} (${j.name})`,
          )
          .join("\n");
      return { content: [{ type: "text" as const, text }], details };
    } catch (err) {
      const details: InstallCronDetails = { ok: false, error: toSafeErrorMessage(err) };
      return { content: [{ type: "text" as const, text: `Install failed: ${details.error}` }], details };
    }
  },
};
