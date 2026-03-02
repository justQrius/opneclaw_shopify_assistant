/**
 * E2E integration test for shopify.installCron — gateway cron registration + delivery routing.
 *
 * ⚠️  MONOREPO-ONLY TEST
 * This file imports from OpenClaw's internal source tree via relative paths
 * (e.g. `../extensions/shopify-assistant/src/...` relative to the OpenClaw root,
 * `../../../src/...` relative to the original plugin location).
 *
 * To run this test, copy it to the following location inside the OpenClaw source tree:
 *
 *   extensions/shopify-assistant/src/cron.e2e.test.ts
 *
 * Then run from the OpenClaw repo root:
 *
 *   pnpm vitest run extensions/shopify-assistant/src/cron.e2e.test.ts
 *
 * This test cannot run standalone from this repo. It lives here for source control
 * and review purposes only — it is NOT part of the plugin distribution.
 */

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as GatewayE2EHarness from "../../../test/helpers/gateway-e2e-harness.js";
import { resolveDefaultAgentId } from "../../../src/agents/agent-scope.js";
import { runSubagentAnnounceFlow } from "../../../src/agents/subagent-announce.js";
import { writeConfigFile } from "../../../src/config/config.js";
import { resolveCronDeliveryPlan } from "../../../src/cron/delivery.js";
import { resolveDeliveryTarget } from "../../../src/cron/isolated-agent/delivery-target.js";
import { withGatewayServer } from "../../../src/gateway/test-helpers.server.js";
import {
  cronIsolatedRun,
  resetTestPluginRegistry,
  setTestConfigRoot,
  setTestPluginRegistry,
  testState,
} from "../../../src/gateway/test-helpers.mocks.js";

const { runSubagentAnnounceFlowMock } = vi.hoisted(() => ({
  runSubagentAnnounceFlowMock: vi.fn(),
}));

vi.mock("../../../src/agents/subagent-announce.js", () => ({
  runSubagentAnnounceFlow: (args: unknown) => runSubagentAnnounceFlowMock(args),
}));

type ToolsInvokeResponse =
  | { ok: true; result: unknown }
  | { ok: false; error?: { type?: string; message?: string } };

async function toolsInvoke<T>(params: {
  port: number;
  token: string;
  tool: string;
  args?: Record<string, unknown>;
  sessionKey?: string;
}): Promise<T> {
  const res = await GatewayE2EHarness.postJson(
    `http://127.0.0.1:${params.port}/tools/invoke`,
    {
      tool: params.tool,
      args: params.args ?? {},
      sessionKey: params.sessionKey ?? "main",
    },
    {
      Authorization: `Bearer ${params.token}`,
    },
  );
  expect(res.status).toBe(200);
  const body = res.json as ToolsInvokeResponse;
  expect(body && typeof body === "object" && "ok" in body).toBe(true);
  if (!body.ok) {
    throw new Error(body.error?.message || "tools.invoke failed");
  }
  return body.result as T;
}

async function waitFor(condition: () => boolean, timeoutMs = 10_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (condition()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("timeout waiting for condition");
}

describe("shopify.installCron e2e (cron + delivery)", () => {
  let configRoot = "";
  const gatewayToken = `test-gateway-token-${randomUUID()}`;
  const chatId = "123";

  beforeEach(async () => {
    runSubagentAnnounceFlowMock.mockReset();
    runSubagentAnnounceFlowMock.mockResolvedValue(true);
    cronIsolatedRun.mockReset();
    resetTestPluginRegistry();

    process.env.OPENCLAW_SKIP_CRON = "0";
    process.env.OPENCLAW_SKIP_CHANNELS = "0";
    delete process.env.OPENCLAW_BUNDLED_PLUGINS_DIR;

    configRoot = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-shopify-cron-e2e-"));
    setTestConfigRoot(configRoot);

    const cronStorePath = path.join(configRoot, "cron", "jobs.json");
    testState.cronEnabled = true;
    testState.cronStorePath = cronStorePath;
    testState.gatewayAuth = { mode: "token", token: gatewayToken };

    const config = {
      gateway: {
        auth: { mode: "token", token: gatewayToken },
        tools: { allow: ["cron"] },
      },
      plugins: { enabled: true, allow: ["telegram", "shopify-assistant"] },
      cron: { enabled: true, store: cronStorePath },
      channels: {
        telegram: {
          botToken: "test-telegram-token",
        },
      },
      session: {
        mainKey: "main",
        store: path.join(configRoot, "sessions", "store.json"),
      },
    };
    await writeConfigFile(config as unknown as Record<string, unknown>);

    const { loadOpenClawPlugins } = await vi.importActual<typeof import("../../../src/plugins/loader.js")>(
      "../../../src/plugins/loader.js",
    );
    setTestPluginRegistry(
      loadOpenClawPlugins({
        config: config as never,
        workspaceDir: process.cwd(),
        cache: false,
      }),
    );
  }, 60_000);

  afterEach(async () => {
    cronIsolatedRun.mockReset();
    resetTestPluginRegistry();
    if (configRoot) {
      await fs.rm(configRoot, { recursive: true, force: true });
    }
    configRoot = "";
  });

  it(
    "installCron registers jobs; force-run brief announces to resolved telegram target",
    { timeout: 60_000 },
    async () => {
      const deliveryResolutions: Array<{ ok: boolean; channel?: string; to?: string; mode?: string }> = [];

      cronIsolatedRun.mockImplementation(async (raw?: unknown) => {
        const params = raw as {
          cfg: unknown;
          job: { id: string; name?: string; delivery?: { mode?: string }; sessionKey?: string };
          agentId?: string;
          message: string;
          sessionKey: string;
        };
        const cfg = params.cfg as Parameters<typeof resolveDefaultAgentId>[0];
        const agentId =
          typeof params.agentId === "string" && params.agentId.trim()
            ? params.agentId.trim()
            : resolveDefaultAgentId(cfg);
        const plan = resolveCronDeliveryPlan(params.job as never);

        if (plan.mode === "announce" && plan.requested) {
          const resolved = await resolveDeliveryTarget(cfg as never, agentId, {
            channel: plan.channel,
            to: plan.to,
            sessionKey: params.job.sessionKey,
            accountId: plan.accountId,
          });
          deliveryResolutions.push({
            ok: resolved.ok,
            channel: resolved.ok ? resolved.channel : resolved.channel,
            to: resolved.ok ? resolved.to : resolved.to,
            mode: plan.mode,
          });

          if (resolved.ok) {
            await runSubagentAnnounceFlow({
              task: params.job.name ?? `cron:${params.job.id}`,
              requesterOrigin: {
                channel: resolved.channel,
                to: resolved.to,
                accountId: resolved.accountId,
                threadId: resolved.threadId,
              },
            } as never);
          }
        }

        return { status: "ok", summary: `ok:${params.job.id}`, delivered: true, deliveryAttempted: true };
      });

      await withGatewayServer(async ({ port }: { port: number }) => {
        const install = await toolsInvoke<{
          content?: unknown;
          details?: {
            ok?: boolean;
            jobs?: Array<{ kind?: string; id?: string; name?: string }>;
          };
        }>({
          port,
          token: gatewayToken,
          tool: "shopify.installCron",
          args: {
            storeKey: "demo",
            chatId,
            stateDir: path.join(configRoot, "shopify-assistant-state"),
            timezone: "UTC",
          },
        });
        expect(install.details?.ok).toBe(true);
        expect(Array.isArray(install.details?.jobs)).toBe(true);
        expect(install.details?.jobs?.length).toBe(3);

        const dailyBriefJobId =
          install.details?.jobs?.find((j) => j.kind === "dailyBrief")?.id ??
          install.details?.jobs?.[1]?.id;
        expect(typeof dailyBriefJobId).toBe("string");

        const list = await toolsInvoke<{ jobs?: Array<{ id?: string; name?: string }> }>({
          port,
          token: gatewayToken,
          tool: "cron",
          args: { action: "list", includeDisabled: true },
        });
        const found = (list.jobs ?? []).filter(
          (j) => typeof j.name === "string" && j.name.includes("shopify-assistant:demo"),
        );
        expect(found.length).toBeGreaterThanOrEqual(3);

        await toolsInvoke({
          port,
          token: gatewayToken,
          tool: "cron",
          args: { action: "run", jobId: String(dailyBriefJobId) },
        });

        await waitFor(() => runSubagentAnnounceFlowMock.mock.calls.length > 0, 10_000);
        expect(deliveryResolutions.length).toBeGreaterThan(0);
        expect(deliveryResolutions[0]?.ok).toBe(true);
        expect(deliveryResolutions[0]?.channel).toBe("telegram");
        expect(deliveryResolutions[0]?.to).toBe(chatId);

        const announceArgs = runSubagentAnnounceFlowMock.mock.calls[0]?.[0] as {
          requesterOrigin?: { channel?: string; to?: string };
        };
        expect(announceArgs?.requesterOrigin?.channel).toBe("telegram");
        expect(announceArgs?.requesterOrigin?.to).toBe(chatId);
      });
    },
  );

  it(
    "delivery.mode=none skips announcement send",
    { timeout: 60_000 },
    async () => {
      cronIsolatedRun.mockImplementation(async (raw?: unknown) => {
        const params = raw as {
          cfg: unknown;
          job: { id: string; delivery?: { mode?: string } };
          agentId?: string;
        };
        if (params.job.delivery?.mode === "none") {
          return { status: "ok", summary: `ok:${params.job.id}`, delivered: false, deliveryAttempted: false };
        }
        const cfg = params.cfg as Parameters<typeof resolveDefaultAgentId>[0];
        const agentId =
          typeof params.agentId === "string" && params.agentId.trim()
            ? params.agentId.trim()
            : resolveDefaultAgentId(cfg);
        const plan = resolveCronDeliveryPlan(params.job as never);
        if (plan.mode === "announce" && plan.requested) {
          const resolved = await resolveDeliveryTarget(cfg as never, agentId, {
            channel: plan.channel,
            to: plan.to,
            accountId: plan.accountId,
          });
          if (resolved.ok) {
            await runSubagentAnnounceFlow({
              requesterOrigin: { channel: resolved.channel, to: resolved.to },
            } as never);
          }
        }
        return { status: "ok", summary: `ok:${params.job.id}` };
      });

      await withGatewayServer(async ({ port }: { port: number }) => {
        const install = await toolsInvoke<{
          details?: {
            ok?: boolean;
            jobs?: Array<{ kind?: string; id?: string }>;
          };
        }>({
          port,
          token: gatewayToken,
          tool: "shopify.installCron",
          args: {
            storeKey: "demo",
            chatId,
            stateDir: path.join(configRoot, "shopify-assistant-state"),
          },
        });
        expect(install.details?.ok).toBe(true);
        const dailyBriefJobId = install.details?.jobs?.find((j) => j.kind === "dailyBrief")?.id;
        expect(typeof dailyBriefJobId).toBe("string");

        await toolsInvoke({
          port,
          token: gatewayToken,
          tool: "cron",
          args: {
            action: "update",
            jobId: String(dailyBriefJobId),
            patch: { delivery: { mode: "none" } },
          },
        });

        runSubagentAnnounceFlowMock.mockClear();
        await toolsInvoke({
          port,
          token: gatewayToken,
          tool: "cron",
          args: { action: "run", jobId: String(dailyBriefJobId) },
        });

        await new Promise((r) => setTimeout(r, 50));
        expect(runSubagentAnnounceFlowMock).toHaveBeenCalledTimes(0);
      });
    },
  );
});
