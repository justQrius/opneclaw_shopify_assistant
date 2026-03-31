from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

DEFAULT_POLICY_BROKER_URL = "http://127.0.0.1:8788"
DEFAULT_CHANNEL = "telegram"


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


def _first_non_empty(*values: str | None) -> str | None:
    for value in values:
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def build_actor(*, task_id: str | None = None, honcho_session_key: str | None = None) -> dict[str, str]:
    subject = _first_non_empty(
        os.environ.get("POLICY_BROKER_DEFAULT_SUBJECT"),
        os.environ.get("TELEGRAM_HOME_CHANNEL"),
    )
    session_id = _first_non_empty(honcho_session_key, task_id)
    actor = {
        "runtime": "hermes",
        "channel": _first_non_empty(os.environ.get("POLICY_BROKER_DEFAULT_CHANNEL"), DEFAULT_CHANNEL) or DEFAULT_CHANNEL,
    }
    if subject:
        actor["subject"] = subject
    if session_id:
        actor["sessionId"] = session_id
    return actor


def _parse_json_bytes(raw: bytes) -> Any:
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return None


def _extract_error_message(raw: bytes, fallback: str) -> str:
    parsed = _parse_json_bytes(raw)
    if isinstance(parsed, dict):
        message = parsed.get("error")
        if isinstance(message, str) and message.strip():
            return message.strip()
    text = raw.decode("utf-8", errors="replace").strip()
    return text or fallback


def execute_policy_operation(
    operation: str,
    *,
    input_payload: dict[str, Any] | None,
    task_id: str | None = None,
    honcho_session_key: str | None = None,
) -> dict[str, Any]:
    load_env_file()
    base_url = os.environ.get("POLICY_BROKER_URL", DEFAULT_POLICY_BROKER_URL).rstrip("/")
    request_body = json.dumps(
        {
            "operation": operation,
            "actor": build_actor(task_id=task_id, honcho_session_key=honcho_session_key),
            **({"input": input_payload} if input_payload is not None else {}),
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        f"{base_url}/v1/policy/execute",
        data=request_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            payload = _parse_json_bytes(response.read())
    except urllib.error.HTTPError as error:
        detail = _extract_error_message(error.read(), f"Local policy service returned HTTP {error.code}.")
        raise RuntimeError(detail) from error
    except urllib.error.URLError as error:
        raise RuntimeError("Local policy service is unavailable right now.") from error
    except Exception as error:
        raise RuntimeError("Local policy service request failed.") from error

    if not isinstance(payload, dict):
        raise RuntimeError("Local policy service returned an invalid response.")

    return payload


def _graceful_block_message(prefix: str, policy_message: Any) -> str:
    if isinstance(policy_message, str) and policy_message.strip():
        return f"{prefix} {policy_message.strip()}".strip()
    return prefix


def render_status_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Store status response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check the store status right now.", response.get("message"))
    if decision == "pending":
        return "Store status is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected store status decision from policy service.")


def render_sync_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "pending":
        return (
            "Sync started successfully. The durable workflow now owns the run and "
            "will deliver the updated brief to Telegram automatically when it finishes. "
            "Do not inspect local files or guess the outcome."
        )
    if decision == "deny":
        return _graceful_block_message("I can't start a store refresh right now.", response.get("message"))
    if decision == "allow":
        return "Store refresh was accepted."
    raise RuntimeError("Unexpected sync decision from policy service.")


async def shopify_status_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    response = execute_policy_operation(
        "shopify.status",
        input_payload={},
        task_id=kwargs.get("task_id"),
        honcho_session_key=kwargs.get("honcho_session_key"),
    )
    return render_status_result(response)


async def shopify_sync_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    response = execute_policy_operation(
        "shopify.syncNow",
        input_payload={"triggeredBy": "manual"},
        task_id=kwargs.get("task_id"),
        honcho_session_key=kwargs.get("honcho_session_key"),
    )
    return render_sync_result(response)


def register_tools(ctx) -> None:
    ctx.register_tool(
        name="shopify_status",
        toolset="shopify",
        schema={
            "name": "shopify_status",
            "description": (
                "Fetch the current Shopify store status and health summary for the owner. "
                "Use this whenever the owner asks how the store is doing, whether sync is healthy, "
                "or what the current alerts/status are."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_status_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Fetch the current brokered Shopify store status summary.",
        emoji="store",
    )
    ctx.register_tool(
        name="shopify_sync",
        toolset="shopify",
        schema={
            "name": "shopify_sync",
            "description": (
                "Start the brokered durable Shopify refresh-and-brief workflow for the owner. "
                "Use this when the owner asks to sync, refresh, or brief the store. "
                "After calling it, acknowledge the run and wait for Telegram delivery instead of searching files or polling local state."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_sync_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Start the durable brokered Shopify refresh-and-brief flow.",
        emoji="refresh",
    )
