import { afterEach, describe, expect, it } from "vitest";

import { createWorkflowServiceServer } from "./http-server.js";

async function listen(server: ReturnType<typeof createWorkflowServiceServer>) {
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

describe("workflow service HTTP server", () => {
  const closers: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop();
      if (close) {
        await close();
      }
    }
  });

  it("starts refresh-and-brief workflows through the typed endpoint", async () => {
    const server = createWorkflowServiceServer({
      startRefreshAndBrief: async () => ({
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
      }),
      getRefreshAndBriefStatus: async () => ({
        workflowId: "unused",
        runId: "unused",
        status: "running",
        stage: "queued",
        message: "unused",
        startedAt: "2026-03-31T03:10:00.000Z",
        updatedAt: "2026-03-31T03:10:00.000Z",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/workflows/refresh-and-brief/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { triggeredBy: "manual" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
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
    });
  });

  it("returns workflow progress for a known workflow id", async () => {
    const server = createWorkflowServiceServer({
      startRefreshAndBrief: async () => ({
        accepted: true,
        workflowId: "unused",
        runId: "unused",
        progress: {
          workflowId: "unused",
          runId: "unused",
          status: "running",
          stage: "queued",
          message: "unused",
          startedAt: "2026-03-31T03:10:00.000Z",
          updatedAt: "2026-03-31T03:10:00.000Z",
        },
      }),
      getRefreshAndBriefStatus: async () => ({
        workflowId: "owner-refresh-and-brief:test",
        runId: "run-1",
        status: "succeeded",
        stage: "completed",
        message: "Owner refresh-and-brief completed.",
        startedAt: "2026-03-31T03:10:00.000Z",
        updatedAt: "2026-03-31T03:12:00.000Z",
        completedAt: "2026-03-31T03:12:00.000Z",
        resultText: "done",
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/workflows/refresh-and-brief/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workflowId: "owner-refresh-and-brief:test",
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      workflowId: "owner-refresh-and-brief:test",
      runId: "run-1",
      status: "succeeded",
      stage: "completed",
      message: "Owner refresh-and-brief completed.",
      startedAt: "2026-03-31T03:10:00.000Z",
      updatedAt: "2026-03-31T03:12:00.000Z",
      completedAt: "2026-03-31T03:12:00.000Z",
      resultText: "done",
    });
  });

  it("rejects malformed start requests", async () => {
    const server = createWorkflowServiceServer({
      startRefreshAndBrief: async () => {
        throw new Error("not reached");
      },
      getRefreshAndBriefStatus: async () => {
        throw new Error("not reached");
      },
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/workflows/refresh-and-brief/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actor: { runtime: "" },
      }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "actor.runtime is required",
    });
  });
});
