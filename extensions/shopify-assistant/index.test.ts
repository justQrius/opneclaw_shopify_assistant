import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk";

// Mock all src/ modules that index.ts imports so we don't pull in deep SDK deps.
const stubTool = {
  name: "stub",
  label: "Stub",
  description: "stub",
  parameters: { type: "object" as const, properties: {} },
  execute: vi.fn(),
};

const executeScheduledSyncMock = vi.hoisted(() => vi.fn());
const setupWebhookSubscriptionsMock = vi.hoisted(() => vi.fn());
const installCronExecuteMock = vi.hoisted(() => vi.fn());

vi.mock("./src/alerts.js", () => ({ evaluateAlertsTool: { ...stubTool, name: "shopify.evaluateAlerts" } }));
vi.mock("./src/admin-tools.js", () => ({
  inboxTriageTool: { ...stubTool, name: "operator.inboxTriage" },
  emailReadTool: { ...stubTool, name: "operator.emailRead" },
  calendarAgendaTool: { ...stubTool, name: "operator.calendarAgenda" },
  meetingPrepTool: { ...stubTool, name: "operator.meetingPrep" },
}));
vi.mock("./src/finance-tools.js", () => ({
  financePrepTool: { ...stubTool, name: "operator.financePrep" },
  financeFollowupsTool: { ...stubTool, name: "operator.financeFollowups" },
}));
vi.mock("./src/review-tools.js", () => ({
  reviewArtifactSearchTool: { ...stubTool, name: "operator.reviewArtifactSearch" },
  reviewDocumentReadTool: { ...stubTool, name: "operator.reviewDocumentRead" },
  reviewSheetReadTool: { ...stubTool, name: "operator.reviewSheetRead" },
  reviewPacketPrepTool: { ...stubTool, name: "operator.reviewPacketPrep" },
}));
vi.mock("./src/brief.js", () => ({ dailyBriefTool: { ...stubTool, name: "shopify.dailyBrief" } }));
vi.mock("./src/cron.js", () => ({
  installCronTool: {
    ...stubTool,
    name: "shopify.installCron",
    execute: installCronExecuteMock,
  },
}));
vi.mock("./src/query.js", () => ({ queryTool: { ...stubTool, name: "shopify.query" } }));
vi.mock("./src/secrets.js", () => ({ resolveSecretRef: vi.fn() }));
vi.mock("./src/status.js", () => ({ statusTool: { ...stubTool, name: "shopify.status" } }));
vi.mock("./src/sync.js", () => ({ syncNowTool: { ...stubTool, name: "shopify.syncNow" } }));
vi.mock("./src/sync-debounced.js", () => ({ executeScheduledSync: executeScheduledSyncMock }));
vi.mock("./src/webhook-setup.js", () => ({ setupWebhookSubscriptions: setupWebhookSubscriptionsMock }));
vi.mock("./src/utils.js", () => ({
  toSafeErrorMessage: vi.fn((e: unknown) => String(e)),
  normalizeStoreDomain: (value: unknown) => {
    if (typeof value !== "string") return null;
    const normalized = value.trim().toLowerCase();
    return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized) ? normalized : null;
  },
  isValidTimezone: (value: string) => {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: value }).format();
      return true;
    } catch {
      return false;
    }
  },
  parseLocalTimeHHMM: (value: string) => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value).trim());
    if (!m) return null;
    return { hh: Number(m[1]), mm: Number(m[2]) };
  },
}));
vi.mock("./src/webhook.js", () => ({ handleShopifyWebhookRequest: vi.fn() }));

const loadPlugin = async () => {
  const module = await import("./index.js");
  return module.default;
};

function makeBaseConfig(overrides: Record<string, unknown> = {}) {
  return {
    storeDomain: "test.myshopify.com",
    adminApiToken: { source: "env", provider: "default", id: "SHOPIFY_ADMIN_TOKEN" },
    delivery: { to: "123" },
    timezone: "America/New_York",
    ...overrides,
  };
}

function makeMockApi(overrides: Record<string, unknown> = {}) {
  return {
    registerTool: vi.fn(),
    registerHttpRoute: vi.fn(),
    registerService: vi.fn(),
    registerGatewayMethod: vi.fn(),
    on: vi.fn(),
    logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
    config: {},
    runtime: {},
    id: "test",
    name: "Test",
    pluginConfig: makeBaseConfig(),
    ...overrides,
  } as unknown as OpenClawPluginApi;
}

describe("shopify-assistant plugin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SHOPIFY_ADMIN_TOKEN", "shpat_test_admin_token");
    vi.stubEnv("SHOPIFY_WEBHOOK_SECRET", "shpss_test_webhook_secret");
    executeScheduledSyncMock.mockReset();
    setupWebhookSubscriptionsMock.mockReset();
    installCronExecuteMock.mockReset();
    installCronExecuteMock.mockResolvedValue({
      content: [{ type: "text", text: "cron installed" }],
      details: { ok: true },
    });
  });

  describe("plugin registration", () => {
    it("should have correct plugin metadata", async () => {
      const plugin = await loadPlugin();
      expect(plugin.id).toBe("shopify-assistant");
      expect(plugin.name).toBe("Shopify Assistant");
      expect(typeof plugin.register).toBe("function");
    });

    it("throws during registration when startup config is structurally invalid", async () => {
      const plugin = await loadPlugin();
      const mockApi = makeMockApi({
        pluginConfig: {
          delivery: { to: "123" },
          timezone: "America/New_York",
        },
      });

      expect(() => plugin.register(mockApi)).toThrow(/Startup config validation failed: storeDomain is required/);
    });

    it("throws during registration when an env-backed webhook secret has the wrong secret type", async () => {
      vi.stubEnv("SHOPIFY_WEBHOOK_SECRET", "shpat_wrong_secret_type");

      const plugin = await loadPlugin();
      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig({
          webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
        }),
      });

      expect(() => plugin.register(mockApi)).toThrow(
        /Startup deployment preflight failed: webhooks\.secret must resolve to the Shopify app client secret/,
      );
    });

    it("registers a startup preflight service that resolves deployment secrets", async () => {
      const { resolveSecretRef } = await import("./src/secrets.js");
      vi.mocked(resolveSecretRef).mockResolvedValue({
        value: "shpat_secret_token_value",
        source: "env",
        provider: "default",
      });

      const plugin = await loadPlugin();
      const registeredServices: Array<{ id: string; start: () => Promise<void> | void }> = [];
      const mockApi = makeMockApi({
        registerService: vi.fn((service: { id: string; start: () => Promise<void> | void }) =>
          registeredServices.push(service),
        ),
      });

      plugin.register(mockApi);

      expect(registeredServices).toHaveLength(1);
      expect(registeredServices[0]?.id).toBe("shopify-assistant.preflight");

      await expect(registeredServices[0]?.start()).resolves.toBeUndefined();
      expect(resolveSecretRef).toHaveBeenCalledWith(
        expect.objectContaining({ id: "SHOPIFY_ADMIN_TOKEN" }),
        expect.any(Object),
      );
    });

    it("startup preflight fails when adminApiToken cannot be resolved", async () => {
      const { resolveSecretRef } = await import("./src/secrets.js");
      vi.mocked(resolveSecretRef).mockRejectedValue(new Error("Environment variable not set: SHOPIFY_ADMIN_TOKEN"));

      const plugin = await loadPlugin();
      const registeredServices: Array<{ start: () => Promise<void> | void }> = [];
      const mockApi = makeMockApi({
        registerService: vi.fn((service: { start: () => Promise<void> | void }) =>
          registeredServices.push(service),
        ),
      });

      plugin.register(mockApi);

      await expect(registeredServices[0]?.start()).rejects.toThrow(/SHOPIFY_ADMIN_TOKEN/);
    });

    it("startup preflight rejects webhook secrets that are not Shopify client secrets", async () => {
      const { resolveSecretRef } = await import("./src/secrets.js");
      vi.mocked(resolveSecretRef)
        .mockResolvedValueOnce({
          value: "shpat_secret_token_value",
          source: "env",
          provider: "default",
        })
        .mockResolvedValueOnce({
          value: "shpat_wrong_secret_type",
          source: "env",
          provider: "default",
        });

      const plugin = await loadPlugin();
      const registeredServices: Array<{ start: () => Promise<void> | void }> = [];
      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig({
          webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
        }),
        registerService: vi.fn((service: { start: () => Promise<void> | void }) =>
          registeredServices.push(service),
        ),
      });

      plugin.register(mockApi);

      await expect(registeredServices[0]?.start()).rejects.toThrow(/shpss_/);
    });

    it("should register shopify.ping tool", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: unknown }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string; execute: unknown }) => registeredTools.push(tool)),
      });

      plugin.register(mockApi);

      const pingTool = registeredTools.find((t) => t.name === "shopify.ping");
      expect(pingTool).toBeDefined();
    });

    it("should return pong when shopify.ping is executed", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);

      const pingTool = registeredTools.find((t) => t.name === "shopify.ping");
      expect(pingTool).toBeDefined();

      if (pingTool) {
        const result = await pingTool.execute("test-call-id", {});
        expect(result).toMatchObject({
          content: [{ type: "text", text: "pong" }],
          details: { response: "pong" },
        });
      }
    });

    it("should register shopify.testConnection tool", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string }) => registeredTools.push(tool)),
      });

      plugin.register(mockApi);

      const testConnTool = registeredTools.find((t) => t.name === "shopify.testConnection");
      expect(testConnTool).toBeDefined();
    });

    it("should register shopify.setupWebhooks tool", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string }) => registeredTools.push(tool)),
      });

      plugin.register(mockApi);

      const setupTool = registeredTools.find((t) => t.name === "shopify.setupWebhooks");
      expect(setupTool).toBeDefined();
    });

    it("should register shopify.notificationPolicy tool", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string }) => registeredTools.push(tool)),
      });

      plugin.register(mockApi);

      const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
      expect(policyTool).toBeDefined();
    });

    it("should register operator admin, finance, memory, follow-up, supplier, and review-prep tools", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string }> = [];
      const mockApi = makeMockApi({
        registerTool: vi.fn((tool: { name: string }) => registeredTools.push(tool)),
      });

      plugin.register(mockApi);

      expect(registeredTools.find((t) => t.name === "operator.inboxTriage")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.emailRead")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.calendarAgenda")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.meetingPrep")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.followupList")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.followupUpsert")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.followupResolve")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.preferenceContext")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.preferenceConfirm")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.financePrep")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.financeFollowups")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.reviewArtifactSearch")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.reviewDocumentRead")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.reviewSheetRead")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.reviewPacketPrep")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.supplierUpsert")).toBeDefined();
      expect(registeredTools.find((t) => t.name === "operator.supplierContext")).toBeDefined();
    });

    it("should register and delegate webhook HTTP handler", async () => {
      const { handleShopifyWebhookRequest } = await import("./src/webhook.js");
      const handleMock = vi.mocked(handleShopifyWebhookRequest).mockResolvedValue(true);

      const plugin = await loadPlugin();
      const registeredRouteHandlers: Array<
        (req: unknown, res: unknown) => Promise<boolean> | boolean
      > = [];

      const pluginConfig = makeBaseConfig({
        webhooks: {
          enabled: true,
          path: "/webhooks/shopify",
          secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" },
        },
      });
      const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };

      const mockApi = makeMockApi({
        registerTool: vi.fn(),
        registerHttpRoute: vi.fn((params: { handler: (req: unknown, res: unknown) => Promise<boolean> | boolean }) =>
          registeredRouteHandlers.push(params.handler),
        ),
        logger,
        pluginConfig,
      });

      plugin.register(mockApi);

      expect(mockApi.registerHttpRoute).toHaveBeenCalledTimes(1);
      expect(registeredRouteHandlers).toHaveLength(1);

      const req = { method: "POST", url: "/webhooks/shopify", headers: {} };
      const res = { statusCode: 0, end: vi.fn() };
      const handled = await registeredRouteHandlers[0]?.(req, res);

      expect(handled).toBe(true);
      expect(handleMock).toHaveBeenCalledTimes(1);
      expect(handleMock).toHaveBeenCalledWith(req, res, {
        config: {
          storeDomain: "test.myshopify.com",
          webhooks: {
            enabled: true,
            path: "/webhooks/shopify",
            secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" },
          },
        },
        logger,
      });
    });

    it("starts webhook poller only when webhooks.enabled is true", async () => {
      const plugin = await loadPlugin();
      const intervalFns: Array<() => unknown> = [];
      const intervalHandle = { unref: vi.fn() } as unknown as ReturnType<typeof setInterval>;

      const setIntervalSpy = vi
        .spyOn(globalThis, "setInterval")
        .mockImplementation(((fn: TimerHandler) => {
          intervalFns.push(fn as () => unknown);
          return intervalHandle;
        }) as typeof setInterval);
      const clearIntervalSpy = vi
        .spyOn(globalThis, "clearInterval")
        .mockImplementation((() => undefined) as typeof clearInterval);

      const pluginConfig = makeBaseConfig({
        webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
      });
      const mockApi = makeMockApi({ pluginConfig });

      try {
        plugin.register(mockApi);

        expect(setIntervalSpy).toHaveBeenCalledTimes(1);
        expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 120000);
        expect(intervalFns).toHaveLength(1);

        await Promise.resolve(intervalFns[0]?.());
        expect(executeScheduledSyncMock).toHaveBeenCalledWith("test.myshopify.com", {
          pluginConfig,
        });

        expect(mockApi.on).toHaveBeenCalledWith("gateway_stop", expect.any(Function));
        const stopHandler = vi.mocked(mockApi.on).mock.calls.find(
          (call) => call[0] === "gateway_stop"
        )?.[1] as (() => void) | undefined;
        stopHandler?.();
        expect(clearIntervalSpy).toHaveBeenCalledWith(intervalHandle);
      } finally {
        setIntervalSpy.mockRestore();
        clearIntervalSpy.mockRestore();
      }
    });

    it("does not start webhook poller when webhooks are disabled", async () => {
      const plugin = await loadPlugin();
      const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
      const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");

      const pluginConfig = makeBaseConfig({ webhooks: { enabled: false } });
      const mockApi = makeMockApi({ pluginConfig });

      try {
        plugin.register(mockApi);
        expect(setIntervalSpy).not.toHaveBeenCalled();
        expect(executeScheduledSyncMock).not.toHaveBeenCalled();
      } finally {
        setIntervalSpy.mockRestore();
        clearIntervalSpy.mockRestore();
      }
    });

    it("does not start webhook poller for invalid storeDomain format", async () => {
      const plugin = await loadPlugin();
      const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
      const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");

      const pluginConfig = makeBaseConfig({
        storeDomain: "not-a-shopify-domain",
        webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
      });
      const mockApi = makeMockApi({ pluginConfig });

      try {
        expect(() => plugin.register(mockApi)).toThrow(/storeDomain must be a valid Shopify hostname/);
        expect(setIntervalSpy).not.toHaveBeenCalled();
        expect(executeScheduledSyncMock).not.toHaveBeenCalled();
      } finally {
        setIntervalSpy.mockRestore();
        clearIntervalSpy.mockRestore();
      }
    });

    it("setupWebhooks tool returns clear error when webhooks are disabled", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({ webhooks: { enabled: false } });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const setupTool = registeredTools.find((t) => t.name === "shopify.setupWebhooks");
      expect(setupTool).toBeDefined();
      if (!setupTool) return;

      const result = (await setupTool.execute("test-call-id", {})) as {
        content?: Array<{ text?: string }>;
        details?: { ok?: boolean; error?: string };
      };

      expect(result.details?.ok).toBe(false);
      expect(result.details?.error).toContain("webhooks.enabled");
      expect(result.content?.[0]?.text).toContain("webhooks.enabled");
    });

    it("setupWebhooks tool returns clear error when webhookPublicUrl is missing", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const setupTool = registeredTools.find((t) => t.name === "shopify.setupWebhooks");
      expect(setupTool).toBeDefined();
      if (!setupTool) return;

      const result = (await setupTool.execute("test-call-id", {})) as {
        content?: Array<{ text?: string }>;
        details?: { ok?: boolean; error?: string };
      };

      expect(result.details?.ok).toBe(false);
      expect(result.details?.error).toContain("webhookPublicUrl");
      expect(result.content?.[0]?.text).toContain("webhookPublicUrl");
    });

    it("setupWebhooks tool supports dryRun mode", async () => {
      const { resolveSecretRef } = await import("./src/secrets.js");
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
        webhookPublicUrl: "https://example.com",
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      vi.mocked(resolveSecretRef).mockResolvedValue({
        value: "shpat_secret_token_value",
        source: "env",
        provider: "default",
      });
      setupWebhookSubscriptionsMock.mockResolvedValue({
        callbackUrl: "https://example.com/webhooks/shopify",
        results: [
          { topic: "PRODUCTS_UPDATE", ok: true, action: "existing", id: "gid://shopify/WebhookSubscription/1" },
          { topic: "ORDERS_CREATE", ok: true, action: "planned" },
          { topic: "ORDERS_UPDATED", ok: true, action: "planned" },
          { topic: "APP_UNINSTALLED", ok: true, action: "planned" },
        ],
      });

      plugin.register(mockApi);
      const setupTool = registeredTools.find((t) => t.name === "shopify.setupWebhooks");
      expect(setupTool).toBeDefined();
      if (!setupTool) return;

      const result = (await setupTool.execute("test-call-id", { dryRun: true })) as {
        content?: Array<{ text?: string }>;
        details?: { ok?: boolean; created?: number; existing?: number; planned?: number; failed?: number };
      };

      expect(setupWebhookSubscriptionsMock).toHaveBeenCalledWith(
        expect.objectContaining({ dryRun: true })
      );
      expect(result.details?.ok).toBe(true);
      expect(result.details?.created).toBe(0);
      expect(result.details?.existing).toBe(1);
      expect(result.details?.planned).toBe(3);
      expect(result.details?.failed).toBe(0);
      expect(result.content?.[0]?.text).toContain("Mode: dry-run");
    });

    it("setupWebhooks tool redacts token from surfaced errors", async () => {
      const { resolveSecretRef } = await import("./src/secrets.js");
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        webhooks: { enabled: true, secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
        webhookPublicUrl: "https://example.com",
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      const token = "shpat_secret_token_value";
      vi.mocked(resolveSecretRef).mockResolvedValue({ value: token, source: "env", provider: "default" });
      setupWebhookSubscriptionsMock.mockRejectedValue(new Error(`registration failed: ${token}`));

      plugin.register(mockApi);
      const setupTool = registeredTools.find((t) => t.name === "shopify.setupWebhooks");
      expect(setupTool).toBeDefined();
      if (!setupTool) return;

      const result = (await setupTool.execute("test-call-id", {})) as {
        content?: Array<{ text?: string }>;
        details?: { ok?: boolean; error?: string };
      };

      expect(result.details?.ok).toBe(false);
      expect(result.details?.error).toContain("[REDACTED]");
      expect(result.details?.error).not.toContain(token);
      expect(result.content?.[0]?.text).toContain("[REDACTED]");
      expect(result.content?.[0]?.text).not.toContain(token);
    });

    it("installCron wrapper derives store, delivery, and policy defaults from config", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        delivery: { channel: "telegram", to: "12345" },
        refresh: { everyHours: 4 },
        notifications: {
          topics: {
            "brief/daily": { mode: "off", atLocalTime: "08:30" },
            "alerts/evaluate": { mode: "cron", everyMinutes: 45 },
          },
        },
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const installTool = registeredTools.find((t) => t.name === "shopify.installCron");
      expect(installTool).toBeDefined();
      if (!installTool) return;

      await installTool.execute("test-call-id", {});

      expect(installCronExecuteMock).toHaveBeenCalledWith(
        "test-call-id",
        expect.objectContaining({
          storeKey: "test.myshopify.com",
          chatId: "12345",
          channel: "telegram",
          refreshEveryHours: 4,
          dailyBriefAtLocalTime: "08:30",
          timezone: "America/New_York",
          dailyBriefEnabled: false,
          alertsEnabled: true,
          alertsEveryMinutes: 45,
        }),
      );
    });

    it("installCron wrapper preserves explicit args over policy-derived defaults", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        notifications: {
          topics: {
            "brief/daily": { mode: "off", atLocalTime: "06:00" },
            "alerts/evaluate": { mode: "off", everyMinutes: 60 },
          },
        },
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const installTool = registeredTools.find((t) => t.name === "shopify.installCron");
      expect(installTool).toBeDefined();
      if (!installTool) return;

      await installTool.execute("test-call-id", {
        storeKey: "override.myshopify.com",
        chatId: "999",
        channel: "discord",
        dailyBriefEnabled: true,
        alertsEnabled: false,
        alertsEveryMinutes: 120,
      });

      expect(installCronExecuteMock).toHaveBeenCalledWith(
        "test-call-id",
        expect.objectContaining({
          storeKey: "override.myshopify.com",
          chatId: "999",
          channel: "discord",
          dailyBriefEnabled: true,
          alertsEnabled: false,
          alertsEveryMinutes: 120,
        }),
      );
    });

    it("installCron wrapper rejects explicit chatId/channel when routing is enabled", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const pluginConfig = makeBaseConfig({
        notifications: {
          routing: {
            profiles: [
              { id: "ops-day", channel: "telegram", to: "12345" },
              { id: "owner", channel: "telegram", to: "67890" },
            ],
            topicRoutes: {
              "brief/daily": ["ops-day", "owner"],
              "alerts/evaluate": ["ops-day"],
            },
          },
        },
      });
      const mockApi = makeMockApi({
        pluginConfig,
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const installTool = registeredTools.find((t) => t.name === "shopify.installCron");
      expect(installTool).toBeDefined();
      if (!installTool) return;

      const result = (await installTool.execute("test-call-id", {
        chatId: "manual-chat",
      })) as { details?: { ok?: boolean; error?: string } };

      expect(result.details?.ok).toBe(false);
      expect(result.details?.error).toContain("notifications.routing is enabled");
      expect(installCronExecuteMock).not.toHaveBeenCalled();
    });

    it("notificationPolicy defaults to dryRun and warns when confirm=true is provided", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig(),
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
      expect(policyTool).toBeDefined();
      if (!policyTool) return;

      const result = (await policyTool.execute("test-call-id", {
        confirm: true,
        stateDir: "/tmp/shopify-notification-policy-dryrun",
      })) as {
        details?: {
          ok?: boolean;
          action?: string;
          dispatchPrimitive?: string;
          warnings?: string[];
        };
      };

      expect(result.details?.ok).toBe(true);
      expect(result.details?.action).toBe("dryRun");
      expect(result.details?.dispatchPrimitive).toBe("cron-announce");
      expect(result.details?.warnings).toContain(
        'confirm=true was ignored because action is not "apply"'
      );
    });

    it("notificationPolicy apply requires confirm=true", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig(),
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      plugin.register(mockApi);
      const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
      expect(policyTool).toBeDefined();
      if (!policyTool) return;

      const result = (await policyTool.execute("test-call-id", {
        action: "apply",
        stateDir: "/tmp/shopify-notification-policy-apply",
      })) as {
        details?: { ok?: boolean; action?: string; error?: string };
      };

      expect(result.details?.ok).toBe(false);
      expect(result.details?.action).toBe("apply");
      expect(result.details?.error).toContain("confirm=true");
    });

    it("notificationPolicy apply succeeds with confirm and returns apply details shape", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const stateDir = `/tmp/shopify-notification-policy-apply-success-${Date.now()}`;
      const { rm } = await import("node:fs/promises");

      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig(),
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      installCronExecuteMock.mockResolvedValueOnce({
        content: [{ type: "text", text: "cron installed" }],
        details: {
          ok: true,
          jobs: [
            { kind: "refresh", id: "job-refresh", name: "shopify-assistant:test.myshopify.com:refresh" },
            { kind: "dailyBrief", id: "job-brief", name: "shopify-assistant:test.myshopify.com:daily-brief" },
            { kind: "alerts", id: "job-alerts", name: "shopify-assistant:test.myshopify.com:alerts" },
          ],
        },
      });

      try {
        plugin.register(mockApi);
        const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
        expect(policyTool).toBeDefined();
        if (!policyTool) return;

        const result = (await policyTool.execute("test-call-id", {
          action: "apply",
          confirm: true,
          stateDir,
        })) as {
          details?: Record<string, unknown>;
        };

        expect(result.details?.ok).toBe(true);
        expect(result.details?.action).toBe("apply");
        expect(result.details?.dispatchPrimitive).toBe("cron-announce");
        expect(result.details?.appliedAt).toEqual(expect.any(String));
        expect(result.details?.changed).toEqual(expect.any(Boolean));
        expect(result.details?.appliedCronBindings).toEqual(
          expect.objectContaining({
            refresh: expect.objectContaining({ jobId: "job-refresh" }),
            dailyBrief: expect.objectContaining({ jobId: "job-brief" }),
            alerts: expect.objectContaining({ jobId: "job-alerts" }),
          }),
        );
        expect("planFingerprint" in (result.details ?? {})).toBe(false);
      } finally {
        await rm(stateDir, { recursive: true, force: true }).catch(() => undefined);
      }
    });

    it("notificationPolicy report returns lastApply and drift hints without planFingerprint field", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const stateDir = `/tmp/shopify-notification-policy-report-${Date.now()}`;
      const { rm } = await import("node:fs/promises");

      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig(),
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      installCronExecuteMock.mockResolvedValueOnce({
        content: [{ type: "text", text: "cron installed" }],
        details: {
          ok: true,
          jobs: [
            { kind: "refresh", id: "job-refresh", name: "shopify-assistant:test.myshopify.com:refresh" },
            { kind: "dailyBrief", id: "job-brief", name: "shopify-assistant:test.myshopify.com:daily-brief" },
            { kind: "alerts", id: "job-alerts", name: "shopify-assistant:test.myshopify.com:alerts" },
          ],
        },
      });

      try {
        plugin.register(mockApi);
        const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
        expect(policyTool).toBeDefined();
        if (!policyTool) return;

        const applyResult = (await policyTool.execute("test-call-id", {
          action: "apply",
          confirm: true,
          stateDir,
        })) as {
          details?: Record<string, unknown>;
        };
        expect(applyResult.details?.ok).toBe(true);

        const reportResult = (await policyTool.execute("test-call-id", {
          action: "report",
          stateDir,
        })) as {
          details?: Record<string, unknown>;
        };

        expect(reportResult.details?.ok).toBe(true);
        expect(reportResult.details?.action).toBe("report");
        expect(reportResult.details?.dispatchPrimitive).toBe("cron-announce");
        expect(reportResult.details?.lastApply).toEqual(
          expect.objectContaining({
            appliedAt: expect.any(String),
            changed: expect.any(Boolean),
          }),
        );
        expect(reportResult.details?.driftHints).toEqual(expect.any(Array));
        expect("planFingerprint" in (reportResult.details ?? {})).toBe(false);
      } finally {
        await rm(stateDir, { recursive: true, force: true }).catch(() => undefined);
      }
    });

    it("notificationPolicy apply with routing returns routed bindings and persists v2 report", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const stateDir = `/tmp/shopify-notification-policy-routing-${Date.now()}`;
      const { readFile, rm } = await import("node:fs/promises");

      const mockApi = makeMockApi({
        pluginConfig: makeBaseConfig({
          notifications: {
            topics: {
              "brief/daily": { mode: "cron", atLocalTime: "06:30" },
              "alerts/evaluate": { mode: "cron", everyMinutes: 30 },
            },
            routing: {
              profiles: [
                {
                  id: "ops-day",
                  channel: "telegram",
                  to: "12345",
                  alertsQuietMode: "defer_flush",
                  quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
                },
                { id: "owner", channel: "telegram", to: "67890" },
              ],
              topicRoutes: {
                "brief/daily": ["ops-day", "owner"],
                "alerts/evaluate": ["ops-day"],
              },
            },
          },
        }),
        registerTool: vi.fn((tool: { name: string; execute: (...args: unknown[]) => Promise<unknown> }) =>
          registeredTools.push(tool),
        ),
      });

      installCronExecuteMock.mockResolvedValueOnce({
        content: [{ type: "text", text: "cron installed" }],
        details: {
          ok: true,
          jobs: [
            { kind: "refresh", id: "job-refresh", name: "shopify-assistant:test.myshopify.com:refresh" },
            {
              kind: "dailyBrief",
              profileId: "ops-day",
              id: "job-brief-ops",
              name: "shopify-assistant:test.myshopify.com:daily-brief:ops-day",
            },
            {
              kind: "dailyBrief",
              profileId: "owner",
              id: "job-brief-owner",
              name: "shopify-assistant:test.myshopify.com:daily-brief:owner",
            },
            {
              kind: "alerts",
              profileId: "ops-day",
              id: "job-alerts-ops",
              name: "shopify-assistant:test.myshopify.com:alerts:ops-day",
            },
            {
              kind: "alertsFlush",
              profileId: "ops-day",
              id: "job-alerts-flush-ops",
              name: "shopify-assistant:test.myshopify.com:alerts-flush:ops-day",
            },
          ],
        },
      });

      try {
        plugin.register(mockApi);
        const policyTool = registeredTools.find((t) => t.name === "shopify.notificationPolicy");
        expect(policyTool).toBeDefined();
        if (!policyTool) return;

        const result = (await policyTool.execute("test-call-id", {
          action: "apply",
          confirm: true,
          stateDir,
        })) as { details?: Record<string, unknown> };

        expect(result.details?.ok).toBe(true);
        expect(result.details?.action).toBe("apply");
        expect(result.details?.routing).toEqual(
          expect.objectContaining({
            profiles: ["ops-day", "owner"],
            topicRoutes: {
              briefDaily: ["ops-day", "owner"],
              alertsEvaluate: ["ops-day"],
            },
            alertsQuietModesByProfile: {
              "ops-day": "defer_flush",
              owner: "ignore",
            },
          }),
        );
        expect(result.details?.warnings).toEqual(
          expect.arrayContaining([expect.stringContaining('daily brief for profile "ops-day" adjusted')]),
        );
        expect(result.details?.appliedCronBindings).toEqual(
          expect.objectContaining({
            refresh: expect.objectContaining({ jobId: "job-refresh" }),
            dailyBriefByProfile: expect.objectContaining({
              "ops-day": expect.objectContaining({ jobId: "job-brief-ops" }),
              owner: expect.objectContaining({ jobId: "job-brief-owner" }),
            }),
            alertsByProfile: expect.objectContaining({
              "ops-day": expect.objectContaining({ jobId: "job-alerts-ops" }),
            }),
            alertsFlushByProfile: expect.objectContaining({
              "ops-day": expect.objectContaining({ jobId: "job-alerts-flush-ops" }),
            }),
          }),
        );

        const reportPath = `${stateDir}/shopify-assistant/test.myshopify.com/notification-policy-last-apply.json`;
        const report = JSON.parse(await readFile(reportPath, "utf8")) as {
          version: number;
          bindings?: {
            dailyBriefByProfile?: unknown;
            alertsByProfile?: Record<string, { quietMode?: string }>;
            alertsFlushByProfile?: unknown;
          };
          jobIds?: {
            dailyBriefByProfile?: unknown;
            alertsByProfile?: unknown;
            alertsFlushByProfile?: unknown;
          };
        };
        expect(report.version).toBe(2);
        expect(report.bindings?.dailyBriefByProfile).toEqual(
          expect.objectContaining({
            "ops-day": expect.any(Object),
            owner: expect.any(Object),
          }),
        );
        expect(report.jobIds?.dailyBriefByProfile).toEqual(
          expect.objectContaining({
            "ops-day": "job-brief-ops",
            owner: "job-brief-owner",
          }),
        );
        expect(report.bindings?.alertsByProfile?.["ops-day"]?.quietMode).toBe("defer_flush");
        expect(report.bindings?.alertsFlushByProfile).toEqual(
          expect.objectContaining({
            "ops-day": expect.objectContaining({ atLocalTime: "07:00" }),
          }),
        );
        expect(report.jobIds?.alertsFlushByProfile).toEqual(
          expect.objectContaining({
            "ops-day": "job-alerts-flush-ops",
          }),
        );
      } finally {
        await rm(stateDir, { recursive: true, force: true }).catch(() => undefined);
      }
    });
  });

  describe("config validation", () => {
    it("should reject missing storeDomain", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("storeDomain");
      }
    });

    it("should reject invalid storeDomain", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "invalid-domain",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("valid Shopify hostname");
      }
    });

    it("should reject malformed storeDomain with path characters", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "attacker/path.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("valid Shopify hostname");
      }
    });

    it("should reject invalid timezone", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "Not/A/Timezone",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("timezone");
      }
    });

    it("should reject invalid brief time format", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        brief: { atLocalTime: "invalid" },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("HH:MM");
      }
    });

    it("should reject out of range brief hours", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        brief: { atLocalTime: "25:00" },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("hours");
      }
    });

    it("should reject invalid refresh interval", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        refresh: { everyHours: 25 },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("everyHours");
      }
    });

    it("should reject notifications.alerts/evaluate.everyMinutes out of bounds", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        notifications: {
          topics: {
            "alerts/evaluate": { mode: "cron", everyMinutes: 3 },
          },
        },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("everyMinutes");
      }
    });

    it("should reject unsupported notifications.webhook topic key", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        notifications: {
          topics: {
            webhook: {
              topics: { "orders/paid": "track" },
            },
          },
        },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("notifications.topics.webhook.topics.orders/paid");
      }
    });

    it("should accept valid config", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiVersion: "2026-01",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        refresh: { everyHours: 6 },
        brief: { atLocalTime: "09:00" },
        alerts: { enabled: true, lowStockThreshold: 5 },
        notifications: {
          topics: {
            "brief/daily": { mode: "cron", atLocalTime: "08:00" },
            "alerts/evaluate": { mode: "cron", everyMinutes: 30 },
            webhook: {
              defaultMode: "track",
              topics: { "orders/create": "track", unknown: "off" },
            },
          },
        },
      });

      expect(result.ok).toBe(true);
    });

    it('should reject adminApiToken.source "exec" when OPENCLAW_ALLOW_SECRET_EXEC is not enabled', async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const prior = process.env.OPENCLAW_ALLOW_SECRET_EXEC;
      delete process.env.OPENCLAW_ALLOW_SECRET_EXEC;
      try {
        const result = validateConfig({
          storeDomain: "test.myshopify.com",
          adminApiToken: { source: "exec", provider: "default", id: "echo token" },
          delivery: { to: "123" },
          timezone: "America/New_York",
        });

        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.error).toContain("OPENCLAW_ALLOW_SECRET_EXEC");
        }
      } finally {
        if (prior === undefined) delete process.env.OPENCLAW_ALLOW_SECRET_EXEC;
        else process.env.OPENCLAW_ALLOW_SECRET_EXEC = prior;
      }
    });

    it('should accept adminApiToken.source "exec" when OPENCLAW_ALLOW_SECRET_EXEC=1', async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const prior = process.env.OPENCLAW_ALLOW_SECRET_EXEC;
      process.env.OPENCLAW_ALLOW_SECRET_EXEC = "1";
      try {
        const result = validateConfig({
          storeDomain: "test.myshopify.com",
          adminApiToken: { source: "exec", provider: "default", id: "echo token" },
          delivery: { to: "123" },
          timezone: "America/New_York",
        });

        expect(result.ok).toBe(true);
      } finally {
        if (prior === undefined) delete process.env.OPENCLAW_ALLOW_SECRET_EXEC;
        else process.env.OPENCLAW_ALLOW_SECRET_EXEC = prior;
      }
    });

    it("should reject webhooks enabled without secret", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: true },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("webhooks.secret");
      }
    });

    it("should reject webhooks enabled with blank secret source", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: true, secret: { source: "", id: "X" } },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("webhooks.secret.source");
      }
    });

    it("should reject webhooks enabled with blank secret id", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: true, secret: { source: "env", id: "" } },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("webhooks.secret.id");
      }
    });

    it("should reject webhooks enabled with non-object secret", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: true, secret: "not-an-object" },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("webhooks.secret");
      }
    });

    it("should accept webhooks enabled with valid secret", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: true, secret: { source: "env", id: "X" } },
      });

      expect(result.ok).toBe(true);
    });

    it('should reject webhooks.secret.source "exec" when OPENCLAW_ALLOW_SECRET_EXEC is not enabled', async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const prior = process.env.OPENCLAW_ALLOW_SECRET_EXEC;
      delete process.env.OPENCLAW_ALLOW_SECRET_EXEC;
      try {
        const result = validateConfig({
          storeDomain: "test.myshopify.com",
          adminApiToken: { source: "env", provider: "default", id: "TEST" },
          delivery: { to: "123" },
          timezone: "America/New_York",
          webhooks: { enabled: true, secret: { source: "exec", id: "echo secret" } },
        });

        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.error).toContain("OPENCLAW_ALLOW_SECRET_EXEC");
        }
      } finally {
        if (prior === undefined) delete process.env.OPENCLAW_ALLOW_SECRET_EXEC;
        else process.env.OPENCLAW_ALLOW_SECRET_EXEC = prior;
      }
    });

    it("should accept webhooks disabled without secret", async () => {
      const module = await import("./index.js");
      const { validateConfig } = module;

      const result = validateConfig({
        storeDomain: "test.myshopify.com",
        adminApiToken: { source: "env", provider: "default", id: "TEST" },
        delivery: { to: "123" },
        timezone: "America/New_York",
        webhooks: { enabled: false },
      });

      expect(result.ok).toBe(true);
    });
  });
});
