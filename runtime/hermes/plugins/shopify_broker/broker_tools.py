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


def _graceful_runtime_message(prefix: str, error: Exception) -> str:
    detail = str(error).strip()
    if not detail:
        return prefix
    return f"{prefix} {detail}".strip()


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


def render_attention_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Attention response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check the operator attention queue right now.", response.get("message"))
    if decision == "pending":
        return "Operator attention is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected attention decision from policy service.")


def render_brief_context_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Brief context response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't load the latest brief context right now.", response.get("message"))
    if decision == "pending":
        return "Latest brief context is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected brief context decision from policy service.")


def render_changes_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Changes response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't compare store changes right now.", response.get("message"))
    if decision == "pending":
        return "Store change tracking is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected changes decision from policy service.")


def render_get_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Detail lookup response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't load that store detail right now.", response.get("message"))
    if decision == "pending":
        return "That store detail is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected detail lookup decision from policy service.")


def render_products_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Products response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't list products right now.", response.get("message"))
    if decision == "pending":
        return "Products are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected products decision from policy service.")


def render_inventory_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Inventory response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check inventory right now.", response.get("message"))
    if decision == "pending":
        return "Inventory is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected inventory decision from policy service.")


def render_metrics_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Metrics response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't pull store metrics right now.", response.get("message"))
    if decision == "pending":
        return "Store metrics are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected metrics decision from policy service.")


def render_orders_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Orders response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't list orders right now.", response.get("message"))
    if decision == "pending":
        return "Orders are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected orders decision from policy service.")


def render_search_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Search response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't search the store right now.", response.get("message"))
    if decision == "pending":
        return "Store search is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected search decision from policy service.")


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


async def shopify_attention_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.attention",
            input_payload={
                **(
                    {"orderAgeHours": args.get("order_age_hours")}
                    if isinstance(args.get("order_age_hours"), int)
                    else {}
                ),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_attention_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch the operator attention queue right now.", error)


async def shopify_brief_context_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    try:
        response = execute_policy_operation(
            "shopify.briefContext",
            input_payload={},
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_brief_context_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't load the latest brief context right now.", error)


async def shopify_changes_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        focus = args.get("focus")
        response = execute_policy_operation(
            "shopify.changes",
            input_payload={
                **({"focus": focus} if focus in {"overview", "sales", "inventory", "issues"} else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_changes_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't compare store changes right now.", error)


async def shopify_get_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        resource = args.get("resource")
        response = execute_policy_operation(
            "shopify.get",
            input_payload={
                "query": args.get("query"),
                **({"resource": resource} if resource in {"auto", "order", "product", "inventory"} else {}),
                **({"first": args.get("limit")} if isinstance(args.get("limit"), int) else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_get_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't load that store detail right now.", error)


async def shopify_products_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.products",
            input_payload={
                "first": args.get("limit", 10),
                **({"query": args.get("query")} if isinstance(args.get("query"), str) and args.get("query").strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_products_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch products right now.", error)


async def shopify_inventory_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.inventory",
            input_payload={
                "first": args.get("limit", 10),
                **({"query": args.get("query")} if isinstance(args.get("query"), str) and args.get("query").strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_inventory_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch inventory right now.", error)


async def shopify_metrics_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        mode = args.get("mode")
        response = execute_policy_operation(
            "shopify.metrics",
            input_payload={
                **({"mode": mode} if mode in {"overview", "sales", "top_products"} else {}),
                **({"windowDays": args.get("window_days")} if isinstance(args.get("window_days"), int) else {}),
                **({"compareDays": args.get("compare_days")} if isinstance(args.get("compare_days"), int) else {}),
                **({"topN": args.get("top_n")} if isinstance(args.get("top_n"), int) else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_metrics_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't pull store metrics right now.", error)


async def shopify_orders_handler(args: dict[str, Any], **kwargs: Any) -> str:
    status = args.get("status")
    query = args.get("query")
    try:
        response = execute_policy_operation(
            "shopify.orders",
            input_payload={
                "first": args.get("limit", 10),
                **({"status": status} if status in {"open", "closed", "any"} else {}),
                **({"query": query} if isinstance(query, str) and query.strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_orders_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch orders right now.", error)


async def shopify_search_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        resources = args.get("resources")
        response = execute_policy_operation(
            "shopify.search",
            input_payload={
                "query": args.get("query"),
                "first": args.get("limit", 3),
                **(
                    {"resources": resources}
                    if isinstance(resources, list) and all(isinstance(item, str) for item in resources) and len(resources) > 0
                    else {}
                ),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_search_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't search the store right now.", error)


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
        name="shopify_brief_context",
        toolset="shopify",
        schema={
            "name": "shopify_brief_context",
            "description": (
                "Load the latest brief context that Ownerbot already sent, including the top flagged issues. "
                "Use this when the owner refers to 'that issue', yesterday's brief, or a recently flagged problem "
                "without naming the exact order or product."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_brief_context_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Load the latest brokered brief context for continuity-aware follow-ups.",
        emoji="memo",
    )
    ctx.register_tool(
        name="shopify_changes",
        toolset="shopify",
        schema={
            "name": "shopify_changes",
            "description": (
                "Compare the latest trusted Shopify snapshot and brief state to the prior stored baseline. "
                "Use this when the owner asks what changed since yesterday, what got better or worse, "
                "whether inventory risk changed, or whether the issue queue changed."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "focus": {
                        "type": "string",
                        "description": "Optional change focus.",
                        "enum": ["overview", "sales", "inventory", "issues"],
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_changes_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Compare brokered Shopify change state against the prior stored baseline.",
        emoji="delta",
    )
    ctx.register_tool(
        name="shopify_get",
        toolset="shopify",
        schema={
            "name": "shopify_get",
            "description": (
                "Load one concrete Shopify entity detail through the brokered local domain service. "
                "Use this for single order numbers, named product drill-downs, and inventory detail lookups."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Exact order number, product name, or inventory target to inspect.",
                    },
                    "resource": {
                        "type": "string",
                        "description": "Optional detail family hint.",
                        "enum": ["auto", "order", "product", "inventory"],
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Optional cap on returned matches for ambiguous detail lookups.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=shopify_get_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect one brokered Shopify order, product, or inventory detail target.",
        emoji="mag",
    )
    ctx.register_tool(
        name="shopify_attention",
        toolset="shopify",
        schema={
            "name": "shopify_attention",
            "description": (
                "Fetch the brokered operator attention queue for the owner's store. "
                "Use this when the owner asks what needs attention, what they should do first, "
                "or asks for an operator-style triage summary."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "order_age_hours": {
                        "type": "integer",
                        "description": "Optional threshold for aging open orders. Defaults to 48 hours.",
                        "minimum": 1,
                        "maximum": 168,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_attention_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Fetch the brokered Shopify operator attention queue.",
        emoji="alert",
    )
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
        name="shopify_search",
        toolset="shopify",
        schema={
            "name": "shopify_search",
            "description": (
                "Search across the owner's Shopify store using one brokered query that can inspect products, "
                "orders, and inventory together. Use this for broader store questions, named product/order lookups, "
                "and when a natural follow-up does not fit a single narrow read tool."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search phrase or Shopify-style filter to run across the store.",
                    },
                    "resources": {
                        "type": "array",
                        "description": "Optional resource families to search. Defaults to products, orders, and inventory.",
                        "items": {
                            "type": "string",
                            "enum": ["products", "orders", "inventory"],
                        },
                        "minItems": 1,
                        "maxItems": 3,
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum matches per resource family. Defaults to 3 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=shopify_search_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Search brokered Shopify products, orders, and inventory in one step.",
        emoji="search",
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
    ctx.register_tool(
        name="shopify_products",
        toolset="shopify",
        schema={
            "name": "shopify_products",
            "description": (
                "List the owner's Shopify products using the brokered local domain service. "
                "Use this when the owner asks what products they have or asks about a specific product by name."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify product search string, such as title:hoodie.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many products to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_products_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="List brokered Shopify products for the owner.",
        emoji="package",
    )
    ctx.register_tool(
        name="shopify_inventory",
        toolset="shopify",
        schema={
            "name": "shopify_inventory",
            "description": (
                "Inspect the owner's Shopify inventory watch or look up inventory for a specific product query. "
                "Use this when the owner asks how inventory is looking, how stock is looking, whether anything is low, "
                "what inventory health looks like, or drills into a low-stock issue. "
                "Call this before making current inventory claims."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify product search string, such as title:hoodie.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many inventory rows to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_inventory_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect brokered Shopify inventory watch and product stock.",
        emoji="boxes",
    )
    ctx.register_tool(
        name="shopify_metrics",
        toolset="shopify",
        schema={
            "name": "shopify_metrics",
            "description": (
                "Inspect brokered Shopify store metrics and trend comparisons from the latest trusted snapshots. "
                "Use this when the owner asks how sales are trending, how this period compares to the prior one, "
                "what is selling best, or what moved in the latest snapshot window."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "mode": {
                        "type": "string",
                        "description": "Optional metrics focus.",
                        "enum": ["overview", "sales", "top_products"],
                    },
                    "window_days": {
                        "type": "integer",
                        "description": "Optional current-window length in days. Defaults to 7.",
                        "minimum": 1,
                        "maximum": 30,
                    },
                    "compare_days": {
                        "type": "integer",
                        "description": "Optional prior-window length in days. Defaults to match window_days.",
                        "minimum": 1,
                        "maximum": 30,
                    },
                    "top_n": {
                        "type": "integer",
                        "description": "How many top movers to include. Defaults to 5.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_metrics_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect brokered Shopify metrics and top movers from trusted snapshots.",
        emoji="chart",
    )
    ctx.register_tool(
        name="shopify_orders",
        toolset="shopify",
        schema={
            "name": "shopify_orders",
            "description": (
                "List the owner's recent Shopify orders using the brokered local domain service. "
                "Use this when the owner asks for recent orders, open orders, or asks about a specific order by name."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "status": {
                        "type": "string",
                        "description": "Optional order status filter.",
                        "enum": ["open", "closed", "any"],
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many orders to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify order search string, such as name:#1001.",
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_orders_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="List brokered Shopify orders for the owner.",
        emoji="receipt",
    )
