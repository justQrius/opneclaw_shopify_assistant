import asyncio
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch


MODULE_PATH = (
    Path(__file__).resolve().parents[1]
    / "plugins"
    / "shopify_broker"
    / "broker_tools.py"
)
SPEC = importlib.util.spec_from_file_location("shopify_broker_tools", MODULE_PATH)
broker_tools = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(broker_tools)


class FakeResponse:
    def __init__(self, payload):
        self._payload = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._payload

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class ShopifyBrokerToolsTests(unittest.TestCase):
    def test_build_actor_uses_default_subject_and_session(self):
        with patch.dict(
            broker_tools.os.environ,
            {
                "POLICY_BROKER_DEFAULT_CHANNEL": "telegram",
                "POLICY_BROKER_DEFAULT_SUBJECT": "8370336410",
            },
            clear=True,
        ):
            actor = broker_tools.build_actor(task_id="task-123", honcho_session_key=None)

        self.assertEqual(actor["runtime"], "hermes")
        self.assertEqual(actor["channel"], "telegram")
        self.assertEqual(actor["subject"], "8370336410")
        self.assertEqual(actor["sessionId"], "task-123")

    def test_execute_policy_operation_posts_expected_payload(self):
        captured = {}

        def fake_urlopen(request, timeout=0):
            captured["url"] = request.full_url
            captured["timeout"] = timeout
            captured["body"] = json.loads(request.data.decode("utf-8"))
            return FakeResponse({"decision": "allow", "message": "ok", "result": {"text": "healthy"}})

        with patch.dict(
            broker_tools.os.environ,
            {
                "POLICY_BROKER_URL": "http://127.0.0.1:8788",
                "POLICY_BROKER_DEFAULT_CHANNEL": "telegram",
                "POLICY_BROKER_DEFAULT_SUBJECT": "8370336410",
            },
            clear=True,
        ):
            with patch.object(broker_tools.urllib.request, "urlopen", side_effect=fake_urlopen):
                response = broker_tools.execute_policy_operation(
                    "shopify.status",
                    input_payload={},
                    task_id="task-456",
                    honcho_session_key="session-789",
                )

        self.assertEqual(captured["url"], "http://127.0.0.1:8788/v1/policy/execute")
        self.assertEqual(captured["timeout"], 60)
        self.assertEqual(captured["body"]["operation"], "shopify.status")
        self.assertEqual(captured["body"]["actor"]["subject"], "8370336410")
        self.assertEqual(captured["body"]["actor"]["sessionId"], "session-789")
        self.assertEqual(response["decision"], "allow")

    def test_render_status_result_returns_text_for_allow(self):
        result = broker_tools.render_status_result(
            {"decision": "allow", "message": "ok", "result": {"text": "Store is healthy."}}
        )
        self.assertEqual(result, "Store is healthy.")

    def test_render_attention_result_returns_text_for_allow(self):
        result = broker_tools.render_attention_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Store needs attention today.\n\nAttention Now:\n- [Critical] 2 open orders are aging past 48h."
                },
            }
        )
        self.assertIn("Attention Now", result)

    def test_render_brief_context_result_returns_text_for_allow(self):
        result = broker_tools.render_brief_context_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Latest brief context from 2026-04-01\n\nStore needs attention today."
                },
            }
        )
        self.assertIn("Latest brief context", result)

    def test_render_changes_result_returns_text_for_allow(self):
        result = broker_tools.render_changes_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Changes as of 2026-04-02T00:00:00.000Z\n\n- Revenue delta: +50.00"
                },
            }
        )
        self.assertIn("Changes as of", result)

    def test_render_get_result_returns_text_for_allow(self):
        result = broker_tools.render_get_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Order #1001 as of 2026-04-02T00:00:00.000Z\n\n- Total: $45.00"
                },
            }
        )
        self.assertIn("Order #1001", result)

    def test_render_products_result_returns_text_for_allow(self):
        result = broker_tools.render_products_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Products as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie"},
            }
        )
        self.assertIn("Green Hoodie", result)

    def test_render_inventory_result_returns_text_for_allow(self):
        result = broker_tools.render_inventory_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand"
                },
            }
        )
        self.assertIn("Low stock", result)

    def test_render_metrics_result_returns_text_for_allow(self):
        result = broker_tools.render_metrics_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Metrics as of 2026-04-01T00:00:00.000Z\n\n- Revenue: $1,200.00"},
            }
        )
        self.assertIn("Metrics as of", result)

    def test_render_orders_result_returns_text_for_allow(self):
        result = broker_tools.render_orders_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Orders as of 2026-04-01T00:00:00.000Z\n\n1. #1001 — 2026-04-01"},
            }
        )
        self.assertIn("#1001", result)
        self.assertIn("2026-04-01", result)

    def test_render_search_result_returns_text_for_allow(self):
        result = broker_tools.render_search_result(
            {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": 'Store search for "AgentPi" as of 2026-04-01T00:00:00.000Z\n\nProducts:\n- AgentPi Max'
                },
            }
        )
        self.assertIn('Store search for "AgentPi"', result)

    def test_render_sync_result_hides_workflow_ids(self):
        result = broker_tools.render_sync_result(
            {
                "decision": "pending",
                "message": "Manual refresh accepted",
                "result": {"workflowId": "wf-123", "runId": "run-456"},
            }
        )
        self.assertIn("durable workflow now owns the run", result)
        self.assertNotIn("wf-123", result)
        self.assertNotIn("run-456", result)

    def test_render_status_result_denies_gracefully(self):
        result = broker_tools.render_status_result(
            {"decision": "deny", "message": "Actor subject is not allowed"}
        )
        self.assertIn("I can't check the store status right now.", result)

    def test_render_attention_result_denies_gracefully(self):
        result = broker_tools.render_attention_result(
            {"decision": "deny", "message": "Owner operator reads are blocked"}
        )
        self.assertIn("I can't check the operator attention queue right now.", result)

    def test_render_brief_context_result_denies_gracefully(self):
        result = broker_tools.render_brief_context_result(
            {"decision": "deny", "message": "Owner brief continuity reads are blocked"}
        )
        self.assertIn("I can't load the latest brief context right now.", result)

    def test_render_changes_result_denies_gracefully(self):
        result = broker_tools.render_changes_result(
            {"decision": "deny", "message": "Owner change reads are blocked"}
        )
        self.assertIn("I can't compare store changes right now.", result)

    def test_render_get_result_denies_gracefully(self):
        result = broker_tools.render_get_result(
            {"decision": "deny", "message": "Owner detail reads are blocked"}
        )
        self.assertIn("I can't load that store detail right now.", result)

    def test_render_products_result_denies_gracefully(self):
        result = broker_tools.render_products_result(
            {"decision": "deny", "message": "Owner product reads are blocked"}
        )
        self.assertIn("I can't list products right now.", result)

    def test_render_inventory_result_denies_gracefully(self):
        result = broker_tools.render_inventory_result(
            {"decision": "deny", "message": "Owner inventory reads are blocked"}
        )
        self.assertIn("I can't check inventory right now.", result)

    def test_render_metrics_result_denies_gracefully(self):
        result = broker_tools.render_metrics_result(
            {"decision": "deny", "message": "Owner metrics reads are blocked"}
        )
        self.assertIn("I can't pull store metrics right now.", result)

    def test_render_orders_result_denies_gracefully(self):
        result = broker_tools.render_orders_result(
            {"decision": "deny", "message": "Owner order reads are blocked"}
        )
        self.assertIn("I can't list orders right now.", result)

    def test_render_search_result_denies_gracefully(self):
        result = broker_tools.render_search_result(
            {"decision": "deny", "message": "Owner search reads are blocked"}
        )
        self.assertIn("I can't search the store right now.", result)

    def test_shopify_products_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_products_handler({}, task_id="task-1"))
        self.assertIn("I couldn't fetch products right now.", result)

    def test_shopify_attention_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_attention_handler({}, task_id="task-1"))
        self.assertIn("I couldn't fetch the operator attention queue right now.", result)

    def test_shopify_brief_context_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_brief_context_handler({}, task_id="task-1"))
        self.assertIn("I couldn't load the latest brief context right now.", result)

    def test_shopify_changes_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_changes_handler({}, task_id="task-1"))
        self.assertIn("I couldn't compare store changes right now.", result)

    def test_shopify_get_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(
                broker_tools.shopify_get_handler({"query": "#1001"}, task_id="task-1")
            )
        self.assertIn("I couldn't load that store detail right now.", result)

    def test_shopify_inventory_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_inventory_handler({}, task_id="task-1"))
        self.assertIn("I couldn't fetch inventory right now.", result)

    def test_shopify_metrics_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_metrics_handler({}, task_id="task-1"))
        self.assertIn("I couldn't pull store metrics right now.", result)

    def test_shopify_orders_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(broker_tools.shopify_orders_handler({}, task_id="task-1"))
        self.assertIn("I couldn't fetch orders right now.", result)

    def test_shopify_search_handler_returns_graceful_runtime_message(self):
        with patch.object(
            broker_tools,
            "execute_policy_operation",
            side_effect=RuntimeError("Local policy service is unavailable right now."),
        ):
            result = asyncio.run(
                broker_tools.shopify_search_handler({"query": "AgentPi"}, task_id="task-1")
            )
        self.assertIn("I couldn't search the store right now.", result)

    def test_shopify_orders_handler_forwards_query_filter(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Orders as of 2026-04-01T00:00:00.000Z\n\n1. #1001"},
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_orders_handler(
                    {"status": "open", "query": "name:#1001", "limit": 3},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.orders")
        self.assertEqual(
            captured["input_payload"],
            {"first": 3, "status": "open", "query": "name:#1001"},
        )
        self.assertIn("#1001", result)

    def test_shopify_inventory_handler_forwards_query_filter(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {
                    "text": "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand"
                },
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_inventory_handler(
                    {"query": "title:hoodie", "limit": 4},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.inventory")
        self.assertEqual(
            captured["input_payload"],
            {"first": 4, "query": "title:hoodie"},
        )
        self.assertIn("Green Hoodie", result)

    def test_shopify_search_handler_forwards_resource_scope(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {"text": 'Store search for "AgentPi" as of 2026-04-01T00:00:00.000Z'},
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_search_handler(
                    {"query": "AgentPi", "resources": ["products", "inventory"], "limit": 4},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.search")
        self.assertEqual(
            captured["input_payload"],
            {"query": "AgentPi", "first": 4, "resources": ["products", "inventory"]},
        )
        self.assertIn('Store search for "AgentPi"', result)

    def test_shopify_metrics_handler_forwards_metric_shape(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Metrics as of 2026-04-01T00:00:00.000Z"},
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_metrics_handler(
                    {"mode": "sales", "window_days": 7, "compare_days": 7, "top_n": 3},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.metrics")
        self.assertEqual(
            captured["input_payload"],
            {"mode": "sales", "windowDays": 7, "compareDays": 7, "topN": 3},
        )
        self.assertIn("Metrics as of", result)

    def test_shopify_changes_handler_forwards_change_focus(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Changes as of 2026-04-02T00:00:00.000Z"},
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_changes_handler(
                    {"focus": "inventory"},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.changes")
        self.assertEqual(captured["input_payload"], {"focus": "inventory"})
        self.assertIn("Changes as of", result)

    def test_shopify_get_handler_forwards_detail_shape(self):
        captured = {}

        def fake_execute(operation, **kwargs):
            captured["operation"] = operation
            captured["input_payload"] = kwargs.get("input_payload")
            return {
                "decision": "allow",
                "message": "ok",
                "result": {"text": "Order #1001 as of 2026-04-02T00:00:00.000Z"},
            }

        with patch.object(broker_tools, "execute_policy_operation", side_effect=fake_execute):
            result = asyncio.run(
                broker_tools.shopify_get_handler(
                    {"query": "#1001", "resource": "order", "limit": 3},
                    task_id="task-1",
                )
            )

        self.assertEqual(captured["operation"], "shopify.get")
        self.assertEqual(
            captured["input_payload"],
            {"query": "#1001", "resource": "order", "first": 3},
        )
        self.assertIn("Order #1001", result)

    def test_render_sync_result_denies_gracefully(self):
        result = broker_tools.render_sync_result(
            {"decision": "deny", "message": "Manual refresh is blocked"}
        )
        self.assertIn("I can't start a store refresh right now.", result)


if __name__ == "__main__":
    unittest.main()
