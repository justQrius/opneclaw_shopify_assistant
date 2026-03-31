import * as wf from "@temporalio/workflow";

import type { WorkflowActivities } from "./activities.js";
import type {
  RefreshAndBriefProgress,
  RefreshAndBriefStartInput,
} from "../../shared/contracts/refresh-and-brief.js";
import type { PolicyActor } from "../../shared/contracts/policy-broker.js";

export const getRefreshAndBriefProgressQuery =
  wf.defineQuery<RefreshAndBriefProgress>("getRefreshAndBriefProgress");

const {
  runShopifySync,
  generateDailyBrief,
  sendOwnerTelegramMessage,
  getStoreDomain,
} = wf.proxyActivities<WorkflowActivities>({
  startToCloseTimeout: "10 minutes",
  retry: {
    maximumAttempts: 3,
  },
});

type OwnerRefreshAndBriefWorkflowInput = {
  actor: PolicyActor;
  input: RefreshAndBriefStartInput;
};

function nowIso(): string {
  return new Date().toISOString();
}

export async function ownerRefreshAndBriefWorkflow(
  input: OwnerRefreshAndBriefWorkflowInput,
): Promise<RefreshAndBriefProgress> {
  const info = wf.workflowInfo();
  const startedAt = info.runStartTime.toISOString();

  let progress: RefreshAndBriefProgress = {
    workflowId: info.workflowId,
    runId: info.runId,
    status: "running",
    stage: "queued",
    message: "Owner refresh accepted and queued.",
    startedAt,
    updatedAt: startedAt,
  };

  wf.setHandler(getRefreshAndBriefProgressQuery, () => progress);

  const setProgress = (next: Omit<RefreshAndBriefProgress, "workflowId" | "runId" | "startedAt">) => {
    progress = {
      workflowId: info.workflowId,
      runId: info.runId,
      startedAt,
      ...next,
    };
  };

  try {
    const storeDomain = await getStoreDomain();
    await sendOwnerTelegramMessage({
      text: `Owner refresh started for ${storeDomain}. I will send the updated brief when it finishes.`,
    });

    setProgress({
      status: "running",
      stage: "syncing",
      message: "Refreshing Shopify snapshots now.",
      updatedAt: nowIso(),
    });

    const syncResult = await runShopifySync(input.input ?? {});
    if (!syncResult.ok) {
      throw new Error(syncResult.text || "Shopify sync failed");
    }

    setProgress({
      status: "running",
      stage: "briefing",
      message: "Building the updated owner brief.",
      updatedAt: nowIso(),
    });

    const briefResult = await generateDailyBrief();
    if (!briefResult.ok) {
      throw new Error(briefResult.text || "Daily brief generation failed");
    }

    const completionText = [
      `Owner refresh complete for ${storeDomain}.`,
      "",
      syncResult.text,
      "",
      briefResult.text,
    ].join("\n");

    setProgress({
      status: "running",
      stage: "notifying",
      message: "Sending the updated brief to Telegram.",
      updatedAt: nowIso(),
    });

    await sendOwnerTelegramMessage({ text: completionText });

    const completedAt = nowIso();
    setProgress({
      status: "succeeded",
      stage: "completed",
      message: `Owner refresh-and-brief completed for ${storeDomain}.`,
      updatedAt: completedAt,
      completedAt,
      resultText: completionText,
    });

    return progress;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failedAt = nowIso();

    setProgress({
      status: "failed",
      stage: "failed",
      message: "Owner refresh-and-brief failed.",
      updatedAt: failedAt,
      completedAt: failedAt,
      error: message,
    });

    try {
      const storeDomain = await getStoreDomain();
      await sendOwnerTelegramMessage({
        text: `Owner refresh failed for ${storeDomain}: ${message}`,
      });
    } catch {
      // Preserve the original failure as the workflow outcome.
    }

    return progress;
  }
}
