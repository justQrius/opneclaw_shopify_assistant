#!/usr/bin/env python3
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path


def load_env_file() -> None:
    env_path = os.environ.get("HERMES_HOME", "").strip()
    candidates = []
    if env_path:
        candidates.append(Path(env_path) / ".env")
    home = os.environ.get("HOME", "").strip()
    if home:
        candidates.append(Path(home) / ".hermes" / ".env")

    for candidate in candidates:
        if not candidate.is_file():
            continue
        for line in candidate.read_text(encoding="utf-8").splitlines():
            if "=" not in line or line.lstrip().startswith("#"):
                continue
            key, value = line.split("=", 1)
            if key and key not in os.environ:
                os.environ[key] = value
        return


def post_json(url: str, payload: dict, timeout: int = 60) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def load_workflow_status(base_url: str, workflow_id: str) -> dict:
    return post_json(
        f"{base_url}/v1/workflows/refresh-and-brief/status",
        {"workflowId": workflow_id},
        timeout=30,
    )


def main() -> int:
    load_env_file()
    wait_for_completion = "--wait" in sys.argv[1:]

    policy_broker_url = os.environ.get("POLICY_BROKER_URL", "http://127.0.0.1:8788").rstrip("/")
    workflow_service_url = os.environ.get("WORKFLOW_SERVICE_URL", "http://127.0.0.1:8789").rstrip("/")
    default_subject = os.environ.get("POLICY_BROKER_DEFAULT_SUBJECT", "").strip()
    default_channel = os.environ.get("POLICY_BROKER_DEFAULT_CHANNEL", "telegram").strip() or "telegram"

    try:
        payload = post_json(
            f"{policy_broker_url}/v1/policy/execute",
            {
                "operation": "shopify.syncNow",
                "actor": {
                    "runtime": "hermes",
                    "channel": default_channel,
                    **({"subject": default_subject} if default_subject else {}),
                },
                "input": {"triggeredBy": "manual"},
            },
        )
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        print(f"shopify sync request failed: HTTP {error.code} {detail}", file=sys.stderr)
        return 1
    except Exception as error:  # pragma: no cover - defensive runtime path
        print(f"shopify sync request failed: {error}", file=sys.stderr)
        return 1

    decision = payload.get("decision")
    message = payload.get("message")
    if decision != "pending":
        print(
            message if isinstance(message, str) and message.strip() else f"shopify sync blocked: {decision}",
            file=sys.stderr,
        )
        return 1

    result = payload.get("result")
    if not isinstance(result, dict):
        print("policy broker response missing workflow submission payload", file=sys.stderr)
        return 1

    workflow_id = result.get("workflowId")
    run_id = result.get("runId")
    progress = result.get("progress")
    if not isinstance(workflow_id, str) or not workflow_id.strip():
        print("workflow submission payload missing workflowId", file=sys.stderr)
        return 1
    if not isinstance(run_id, str) or not run_id.strip():
        print("workflow submission payload missing runId", file=sys.stderr)
        return 1

    stage = progress.get("stage") if isinstance(progress, dict) else None
    progress_message = progress.get("message") if isinstance(progress, dict) else None
    print(
        f"Refresh queued: workflowId={workflow_id} runId={run_id}"
        + (
            f" stage={stage} message={progress_message}"
            if isinstance(stage, str) and isinstance(progress_message, str)
            else ""
        )
    )

    if not wait_for_completion:
        return 0

    seen_stage = stage if isinstance(stage, str) else None
    while True:
        try:
            status_payload = load_workflow_status(workflow_service_url, workflow_id)
        except Exception as error:  # pragma: no cover - defensive runtime path
            print(f"workflow status request failed: {error}", file=sys.stderr)
            return 1

        current_stage = status_payload.get("stage")
        current_status = status_payload.get("status")
        current_message = status_payload.get("message")
        if isinstance(current_stage, str) and current_stage != seen_stage:
            seen_stage = current_stage
            print(
                f"Progress: stage={current_stage}"
                + (f" message={current_message}" if isinstance(current_message, str) else "")
            )

        if current_status == "succeeded":
            result_text = status_payload.get("resultText")
            if isinstance(result_text, str) and result_text.strip():
                print(result_text)
            return 0

        if current_status == "failed":
            error_text = status_payload.get("error")
            if isinstance(error_text, str) and error_text.strip():
                print(f"Refresh failed: {error_text}", file=sys.stderr)
            else:
                print("Refresh failed", file=sys.stderr)
            return 1

        time.sleep(3)


if __name__ == "__main__":
    raise SystemExit(main())
