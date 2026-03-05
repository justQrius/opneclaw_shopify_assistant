import { describe, expect, it } from "vitest";

import { buildJobs } from "./cron.js";

describe("cron policy application", () => {
  it("respects daily brief and alerts enabled flags", () => {
    const jobs = buildJobs({
      storeKey: "test.myshopify.com",
      chatId: "123",
      channel: "telegram",
      refreshEveryHours: 6,
      dailyBriefAtLocalTime: { hh: 9, mm: 0 },
      dailyBriefEnabled: false,
      alertsEnabled: true,
      alertsEveryMinutes: 30,
      timezone: "America/New_York",
    });

    expect(jobs.refresh.enabled).toBe(true);
    expect(jobs.dailyBrief.enabled).toBe(false);
    expect(jobs.alerts.enabled).toBe(true);
  });

  it("applies alert cadence in minutes", () => {
    const jobs = buildJobs({
      storeKey: "test.myshopify.com",
      chatId: "123",
      refreshEveryHours: 4,
      dailyBriefAtLocalTime: { hh: 8, mm: 30 },
      dailyBriefEnabled: true,
      alertsEnabled: true,
      alertsEveryMinutes: 75,
      timezone: "UTC",
    });

    expect(jobs.alerts.schedule).toEqual({ kind: "every", everyMs: 75 * 60 * 1000 });
    expect(jobs.dailyBrief.schedule).toEqual({
      kind: "cron",
      expr: "30 8 * * *",
      tz: "UTC",
    });
  });
});
