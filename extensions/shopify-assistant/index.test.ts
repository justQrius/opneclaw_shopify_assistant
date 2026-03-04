import { describe, expect, it, vi } from "vitest";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk";

// Mock all src/ modules that index.ts imports so we don't pull in deep SDK deps.
// Each mock returns a minimal tool shape that index.ts can register.
const stubTool = {
  name: "stub",
  label: "Stub",
  description: "stub",
  parameters: { type: "object" as const, properties: {} },
  execute: vi.fn(),
};

vi.mock("./src/alerts.js", () => ({ evaluateAlertsTool: { ...stubTool, name: "shopify.evaluateAlerts" } }));
vi.mock("./src/brief.js", () => ({ dailyBriefTool: { ...stubTool, name: "shopify.dailyBrief" } }));
vi.mock("./src/cron.js", () => ({ installCronTool: { ...stubTool, name: "shopify.installCron" } }));
vi.mock("./src/query.js", () => ({ queryTool: { ...stubTool, name: "shopify.query" } }));
vi.mock("./src/secrets.js", () => ({ resolveSecretRef: vi.fn() }));
vi.mock("./src/status.js", () => ({ statusTool: { ...stubTool, name: "shopify.status" } }));
vi.mock("./src/sync.js", () => ({ syncNowTool: { ...stubTool, name: "shopify.syncNow" } }));
vi.mock("./src/utils.js", () => ({ toSafeErrorMessage: vi.fn((e: unknown) => String(e)) }));
vi.mock("./src/webhook.js", () => ({ handleShopifyWebhookRequest: vi.fn() }));

// Import the plugin directly
const loadPlugin = async () => {
  const module = await import("./index.js");
  return module.default;
};

describe("shopify-assistant plugin", () => {
  describe("plugin registration", () => {
    it("should have correct plugin metadata", async () => {
      const plugin = await loadPlugin();
      expect(plugin.id).toBe("shopify-assistant");
      expect(plugin.name).toBe("Shopify Assistant");
      expect(typeof plugin.register).toBe("function");
    });

    it("should register shopify.ping tool", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: unknown }> = [];
      const mockApi = {
        registerTool: vi.fn((tool) => registeredTools.push(tool)),
        registerHttpRoute: vi.fn(),
        registerGatewayMethod: vi.fn(),
        logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
        config: {},
        runtime: {},
        id: "test",
        name: "Test",
      } as unknown as OpenClawPluginApi;

      plugin.register(mockApi);

      const pingTool = registeredTools.find((t) => t.name === "shopify.ping");
      expect(pingTool).toBeDefined();
    });

    it("should return pong when shopify.ping is executed", async () => {
      const plugin = await loadPlugin();
      const registeredTools: Array<{ name: string; execute: (...args: unknown[]) => Promise<unknown> }> = [];
      const mockApi = {
        registerTool: vi.fn((tool) => registeredTools.push(tool)),
        registerHttpRoute: vi.fn(),
        registerGatewayMethod: vi.fn(),
        logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
        config: {},
        runtime: {},
        id: "test",
        name: "Test",
      } as unknown as OpenClawPluginApi;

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
      const mockApi = {
        registerTool: vi.fn((tool) => registeredTools.push(tool)),
        registerHttpRoute: vi.fn(),
        registerGatewayMethod: vi.fn(),
        logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
        config: {},
        runtime: {},
        id: "test",
        name: "Test",
      } as unknown as OpenClawPluginApi;

      plugin.register(mockApi);

      const testConnTool = registeredTools.find((t) => t.name === "shopify.testConnection");
      expect(testConnTool).toBeDefined();
    });

    it("should register and delegate webhook HTTP handler", async () => {
      const { handleShopifyWebhookRequest } = await import("./src/webhook.js");
      const handleMock = vi.mocked(handleShopifyWebhookRequest).mockResolvedValue(true);

      const plugin = await loadPlugin();
      const registeredRouteHandlers: Array<
        (req: unknown, res: unknown) => Promise<boolean> | boolean
      > = [];

      const pluginConfig = {
        storeDomain: "test.myshopify.com",
        webhooks: { enabled: true, path: "/webhooks/shopify", secret: { source: "env", id: "SHOPIFY_WEBHOOK_SECRET" } },
      };
      const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };

      const mockApi = {
        registerTool: vi.fn(),
        registerHttpRoute: vi.fn((params: { handler: (req: unknown, res: unknown) => Promise<boolean> | boolean }) =>
          registeredRouteHandlers.push(params.handler),
        ),
        registerGatewayMethod: vi.fn(),
        logger,
        pluginConfig,
        config: {},
        runtime: {},
        id: "test",
        name: "Test",
      } as unknown as OpenClawPluginApi;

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
        expect(result.error).toContain(".myshopify.com");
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
      });

      expect(result.ok).toBe(true);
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
