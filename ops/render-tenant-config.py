#!/usr/bin/env python3
import json
import os


def main() -> None:
    config = {
        "tools": {
            "allow": ["group:plugins"],
            "deny": ["exec", "spawn", "shell", "fs_write", "fs_delete", "fs_move"],
        },
        "gateway": {
            "mode": "local",
            "bind": "lan",
            "auth": {"mode": "token", "token": os.environ["GATEWAY_TOKEN"]},
            "controlUi": {"dangerouslyAllowHostHeaderOriginFallback": True},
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
                "ollama": {
                    "baseUrl": os.environ["OLLAMA_BASE_URL"],
                    "api": "ollama",
                    "apiKey": {
                        "source": "env",
                        "provider": "default",
                        "id": "OLLAMA_CLOUD_API_KEY",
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

    telegram = os.environ.get("DELIVERY_TO")
    if delivery_channel == "telegram" and telegram:
        config["channels"] = {
            "telegram": {
                "enabled": True,
                "dmPolicy": "allowlist",
                "allowFrom": [telegram],
                "defaultTo": telegram,
                "streaming": "off",
            }
        }

    print(json.dumps(config, indent=2))


if __name__ == "__main__":
    main()
