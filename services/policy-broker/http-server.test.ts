import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createPolicyBrokerServer, type PolicyBrokerConfig } from "./http-server.js";

async function listen(server: ReturnType<typeof createPolicyBrokerServer>) {
  await new Promise<void>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve());
    server.on("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("server did not bind to a TCP port");
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

describe("policy broker HTTP server", () => {
  const closers: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop();
      if (close) {
        await close();
      }
    }
  });

  it("allows shopify.status and writes an audit event", async () => {
    const auditDir = await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-"));
    const config: PolicyBrokerConfig = {
      auditDir,
      operations: {
        "shopify.status": {
          decision: "allow",
          reason: "Allow read-only status path",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow read-only status path",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "status text",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.status",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: {},
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.status",
      message: "Allow read-only status path",
      result: {
        ok: true,
        text: "status text",
      },
    });

    const auditPath = path.join(auditDir, `policy-${new Date().toISOString().slice(0, 10)}.jsonl`);
    const auditContents = await readFile(auditPath, "utf8");
    expect(auditContents).toContain('"decision":"allow"');
    expect(auditContents).toContain('"operation":"shopify.status"');
  });

  it("returns pending for a gated write path", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.syncNow": {
          decision: "pending",
          reason: "Manual refresh requires workflow mediation",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "pending",
        reason: "Manual refresh accepted and handed to the durable workflow",
        forwarded: true,
        resultOk: true,
        result: {
          accepted: true,
          workflowId: "owner-refresh-and-brief:test",
          runId: "run-1",
          progress: {
            workflowId: "owner-refresh-and-brief:test",
            runId: "run-1",
            status: "running",
            stage: "queued",
            message: "Owner refresh accepted and queued.",
            startedAt: "2026-03-31T03:10:00.000Z",
            updatedAt: "2026-03-31T03:10:00.000Z",
          },
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.syncNow",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { triggeredBy: "manual" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "pending",
      operation: "shopify.syncNow",
      message: "Manual refresh accepted and handed to the durable workflow",
      result: {
        accepted: true,
        workflowId: "owner-refresh-and-brief:test",
        runId: "run-1",
        progress: {
          workflowId: "owner-refresh-and-brief:test",
          runId: "run-1",
          status: "running",
          stage: "queued",
          message: "Owner refresh accepted and queued.",
          startedAt: "2026-03-31T03:10:00.000Z",
          updatedAt: "2026-03-31T03:10:00.000Z",
        },
      },
    });
  });

  it("rejects an invalid request body", async () => {
    const server = createPolicyBrokerServer({
      loadConfig: async () => ({
        auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
        operations: {},
      }),
      executeRequest: async () => ({
        decision: "deny",
        reason: "not reached",
        forwarded: false,
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actor: {} }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "operation is required",
    });
  });
});
