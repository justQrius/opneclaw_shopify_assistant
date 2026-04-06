import { describe, expect, it, vi } from "vitest";

import {
  calendarAgenda,
  emailRead,
  inboxTriage,
  meetingPrep,
} from "./admin-tools.js";

describe("admin Google Workspace tools", () => {
  const baseEnv: NodeJS.ProcessEnv = {
    GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE: "/srv/tenant/.config/gws/credentials.json",
    OPENCLAW_GWS_BIN_DIR: "/opt/openclaw_assistant_business/runtime/openclaw/bin",
  };

  it("returns a clear error when Google Workspace is not configured", async () => {
    const result = await inboxTriage({}, undefined, { env: {} });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.inboxTriage",
      error: "Google Workspace is not configured for this tenant yet.",
    });
  });

  it("validates inbox triage max bounds", async () => {
    const result = await inboxTriage({ max: 0 }, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.inboxTriage",
      error: "max must be between 1 and 25",
    });
  });

  it("runs inbox triage through the wrapper and parses JSON output", async () => {
    const runner = vi.fn().mockResolvedValue({
      stdout: JSON.stringify([{ id: "msg-1", subject: "Order question" }]),
      stderr: "",
    });

    const result = await inboxTriage({ max: 3, labels: true }, undefined, {
      env: baseEnv,
      runner,
    });

    expect(runner).toHaveBeenCalledWith(
      expect.stringMatching(/oc-gws-inbox-triage$/),
      ["--max", "3", "--labels"],
      expect.objectContaining({ env: baseEnv }),
    );
    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.inboxTriage",
      args: ["--max", "3", "--labels"],
      data: [{ id: "msg-1", subject: "Order question" }],
    });
  });

  it("falls back to the default wrapper bin dir when no override is set", async () => {
    const runner = vi.fn().mockResolvedValue({
      stdout: JSON.stringify([]),
      stderr: "",
    });
    const env: NodeJS.ProcessEnv = {
      GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE: "/srv/tenant/.config/gws/credentials.json",
    };

    await inboxTriage({ max: 2 }, undefined, {
      env,
      runner,
    });

    expect(runner).toHaveBeenCalledWith(
      expect.stringMatching(/[\\/]opt[\\/]openclaw_assistant_business[\\/]runtime[\\/]openclaw[\\/]bin[\\/]oc-gws-inbox-triage$/),
      ["--max", "2"],
      expect.objectContaining({ env }),
    );
  });

  it("uses the configured wrapper bin dir override when present", async () => {
    const runner = vi.fn().mockResolvedValue({
      stdout: JSON.stringify({ nextMeeting: null }),
      stderr: "",
    });
    const env: NodeJS.ProcessEnv = {
      GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE: "/srv/tenant/.config/gws/credentials.json",
      OPENCLAW_GWS_BIN_DIR: "/custom/gws/bin",
    };

    await meetingPrep({}, undefined, {
      env,
      runner,
    });

    expect(runner).toHaveBeenCalledWith(
      expect.stringMatching(/[\\/]custom[\\/]gws[\\/]bin[\\/]oc-gws-meeting-prep$/),
      [],
      expect.objectContaining({ env }),
    );
  });

  it("requires a message id for email reads", async () => {
    const result = await emailRead({ id: "" }, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.emailRead",
      error: "id is required",
    });
  });

  it("validates calendar agenda range and days exclusivity", async () => {
    const result = await calendarAgenda({ range: "today", days: 3 }, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.calendarAgenda",
      error: "range and days are mutually exclusive",
    });
  });

  it("runs meeting prep through the wrapper", async () => {
    const runner = vi.fn().mockResolvedValue({
      stdout: JSON.stringify({ nextMeeting: { title: "Supplier call" } }),
      stderr: "",
    });

    const result = await meetingPrep({ calendar: "primary" }, undefined, {
      env: baseEnv,
      runner,
    });

    expect(runner).toHaveBeenCalledWith(
      expect.stringMatching(/oc-gws-meeting-prep$/),
      ["--calendar", "primary"],
      expect.objectContaining({ env: baseEnv }),
    );
    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.meetingPrep",
      args: ["--calendar", "primary"],
      data: { nextMeeting: { title: "Supplier call" } },
    });
  });
});
