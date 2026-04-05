#!/usr/bin/env python3
import json
import os


def require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def optional_env(name: str) -> str | None:
    value = os.environ.get(name, "").strip()
    return value or None


def resolve_openai_compat_base_url() -> str:
    base_url = os.environ["OLLAMA_BASE_URL"].rstrip("/")
    return base_url if base_url.endswith("/v1") else f"{base_url}/v1"


def main() -> None:
    host_port = require_env("TENANT_HOST_PORT")
    gws_enabled = os.environ.get("GWS_ENABLED") == "1"
    operator_tools_allow = [
        "group:plugins",
        "web_search",
        "web_fetch",
        "browser",
    ]
    operator_tools_deny = [
        "group:runtime",
        "group:fs",
        "gateway",
        "nodes",
        "cron",
        "canvas",
        "bash",
        "process",
        "read",
        "write",
        "edit",
        "apply_patch",
    ]
    if not gws_enabled:
        operator_tools_deny.append("exec")
    else:
        operator_tools_allow.append("exec")
    config = {
        "tools": {
            "allow": operator_tools_allow,
            "deny": operator_tools_deny,
        },
        "browser": {"enabled": True},
        "gateway": {
            "mode": "local",
            "bind": "lan",
            "auth": {"mode": "token", "token": os.environ["GATEWAY_TOKEN"]},
            "controlUi": {
                "allowedOrigins": [
                    f"http://127.0.0.1:{host_port}",
                    f"http://localhost:{host_port}",
                ]
            },
        },
        "plugins": {
            "allow": ["shopify-assistant"],
            "load": {"paths": ["/opt/openclaw_assistant_business/extensions/shopify-assistant"]},
            "entries": {
                "shopify-assistant": {
                    "enabled": True,
                    "config": {
                        "storeDomain": os.environ["STORE_DOMAIN"],
                        "adminApiToken": {
                            "source": "env",
                            "provider": "default",
                            "id": "SHOPIFY_ADMIN_TOKEN",
                        },
                        "delivery": {"to": os.environ["DELIVERY_TO"]},
                        "timezone": os.environ["TIMEZONE_VALUE"],
                    },
                }
            },
        },
    }
    if gws_enabled:
        config["tools"]["exec"] = {
            "host": "gateway",
            "security": "allowlist",
            "ask": "on-miss",
            "strictInlineEval": True,
        }

    delivery_channel = os.environ["DELIVERY_CHANNEL"]
    if delivery_channel:
        config["plugins"]["entries"]["shopify-assistant"]["config"]["delivery"]["channel"] = (
            delivery_channel
        )

    if os.environ["WEBHOOK_ENABLED"] == "1":
        plugin_config = config["plugins"]["entries"]["shopify-assistant"]["config"]
        plugin_config["webhookPublicUrl"] = os.environ["WEBHOOK_PUBLIC_URL"]
        plugin_config["webhooks"] = {
            "enabled": True,
            "secret": {"source": "env", "provider": "default", "id": "SHOPIFY_WEBHOOK_SECRET"},
            "path": "/webhooks/shopify",
        }

    if os.environ["OLLAMA_API_KEY_ENABLED"] == "1":
        config["models"] = {
            "providers": {
                "openai": {
                    "baseUrl": resolve_openai_compat_base_url(),
                    "apiKey": {
                        "source": "env",
                        "provider": "default",
                        "id": "OPENAI_API_KEY",
                    },
                    "models": [
                        {
                            "id": os.environ["OLLAMA_MODEL_ID"],
                            "name": os.environ["OLLAMA_MODEL_ID"],
                            "reasoning": True,
                            "input": ["text"],
                            "cost": {"input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0},
                            "contextWindow": 131072,
                            "maxTokens": 32768,
                        }
                    ],
                }
            }
        }
        config["agents"] = {
            "defaults": {
                "compaction": {"mode": "safeguard"},
                "model": {"primary": f"openai/{os.environ['OLLAMA_MODEL_ID']}"},
            }
        }

    telegram = os.environ.get("DELIVERY_TO")
    if delivery_channel == "telegram" and telegram:
        if "telegram" not in config["plugins"]["allow"]:
            config["plugins"]["allow"].append("telegram")
        telegram_token_file = optional_env("TELEGRAM_TOKEN_FILE")
        config["channels"] = {
            "telegram": {
                "enabled": True,
                "dmPolicy": "allowlist",
                "allowFrom": [telegram],
                "defaultTo": telegram,
                "streaming": "off",
            }
        }
        if telegram_token_file:
            config["channels"]["telegram"]["tokenFile"] = telegram_token_file

    refresh_every_hours = optional_env("REFRESH_EVERY_HOURS")
    if refresh_every_hours:
        config["plugins"]["entries"]["shopify-assistant"]["config"]["refresh"] = {
            "everyHours": int(refresh_every_hours)
        }

    brief_at_local_time = optional_env("BRIEF_AT_LOCAL_TIME")
    if brief_at_local_time:
        config["plugins"]["entries"]["shopify-assistant"]["config"]["brief"] = {
            "atLocalTime": brief_at_local_time
        }

    alerts_enabled = optional_env("ALERTS_ENABLED")
    low_stock_threshold = optional_env("LOW_STOCK_THRESHOLD")
    if alerts_enabled or low_stock_threshold:
        alerts_config = {}
        if alerts_enabled is not None:
            alerts_config["enabled"] = alerts_enabled == "1"
        if low_stock_threshold:
            alerts_config["lowStockThreshold"] = int(low_stock_threshold)
        config["plugins"]["entries"]["shopify-assistant"]["config"]["alerts"] = alerts_config

    print(json.dumps(config, indent=2))


if __name__ == "__main__":
    main()
