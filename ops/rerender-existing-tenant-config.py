#!/usr/bin/env python3
import argparse
import copy
import json
import os
import subprocess
import sys
from pathlib import Path


def read_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key] = value
    return values


def deep_merge(base: object, override: object) -> object:
    if isinstance(base, dict) and isinstance(override, dict):
        merged = copy.deepcopy(base)
        for key, value in override.items():
            if key in merged:
                merged[key] = deep_merge(merged[key], value)
            else:
                merged[key] = copy.deepcopy(value)
        return merged
    return copy.deepcopy(override)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Re-render a tenant config from its current config/env shape."
    )
    parser.add_argument("--env-file", required=True)
    parser.add_argument("--config-file", required=True)
    parser.add_argument("--render-script", required=True)
    parser.add_argument("--host-port")
    args = parser.parse_args()

    env_file = Path(args.env_file)
    config_file = Path(args.config_file)
    render_script = Path(args.render_script)

    raw_env = read_env_file(env_file)
    data = json.loads(config_file.read_text(encoding="utf-8"))
    plugin_config = data["plugins"]["entries"]["shopify-assistant"]["config"]
    delivery = plugin_config.get("delivery") or {}
    webhook_config = plugin_config.get("webhooks") or {}
    provider_block = ((data.get("models") or {}).get("providers") or {})
    llm_provider = (provider_block.get("openai") or provider_block.get("ollama")) or {}
    llm_models = llm_provider.get("models") or []
    refresh = plugin_config.get("refresh") or {}
    brief = plugin_config.get("brief") or {}
    alerts = plugin_config.get("alerts") or {}

    render_env = os.environ.copy()
    render_env["GATEWAY_TOKEN"] = raw_env["OPENCLAW_GATEWAY_TOKEN"]
    host_port = raw_env.get("TENANT_HOST_PORT") or args.host_port
    if not host_port:
        raise RuntimeError("TENANT_HOST_PORT is missing and no --host-port fallback was provided")
    render_env["TENANT_HOST_PORT"] = host_port
    render_env["STORE_DOMAIN"] = plugin_config["storeDomain"]
    render_env["TIMEZONE_VALUE"] = plugin_config["timezone"]
    render_env["DELIVERY_CHANNEL"] = delivery.get("channel", "")
    render_env["DELIVERY_TO"] = delivery.get("to", "")
    render_env["TELEGRAM_TOKEN_FILE"] = (
        "/srv/tenant/.openclaw/telegram-bot-token.txt"
        if delivery.get("channel") == "telegram" and raw_env.get("TELEGRAM_BOT_TOKEN", "").strip()
        else ""
    )
    render_env["WEBHOOK_PUBLIC_URL"] = plugin_config.get("webhookPublicUrl", "")
    render_env["WEBHOOK_ENABLED"] = "1" if webhook_config.get("enabled") else "0"
    render_env["GWS_ENABLED"] = raw_env.get("GWS_ENABLED", "")
    render_env["GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE"] = raw_env.get(
        "GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE", ""
    )
    render_env["GOOGLE_WORKSPACE_CLI_KEYRING_BACKEND"] = raw_env.get(
        "GOOGLE_WORKSPACE_CLI_KEYRING_BACKEND", ""
    )

    # Preserve Ollama-backed tenants even when an older config shape omitted the
    # provider block, as long as the tenant env still has the shared key.
    has_ollama_key = bool(
        raw_env.get("OPENAI_API_KEY", "").strip()
        or raw_env.get("OLLAMA_API_KEY", "").strip()
        or raw_env.get("OLLAMA_CLOUD_API_KEY", "").strip()
    )
    render_env["OLLAMA_API_KEY_ENABLED"] = (
        "1" if llm_provider.get("apiKey") or has_ollama_key else "0"
    )
    render_env["OLLAMA_MODEL_ID"] = (
        raw_env.get("OLLAMA_MODEL_ID")
        or (
            llm_models[0].get("id")
            if llm_models and llm_models[0].get("id")
            else "glm-5:cloud"
        )
    )
    provider_base_url = raw_env.get("OLLAMA_BASE_URL") or llm_provider.get("baseUrl", "https://ollama.com")
    render_env["OLLAMA_BASE_URL"] = provider_base_url[:-3] if provider_base_url.endswith("/v1") else provider_base_url
    render_env["REFRESH_EVERY_HOURS"] = str(refresh.get("everyHours", ""))
    render_env["BRIEF_AT_LOCAL_TIME"] = str(brief.get("atLocalTime", ""))
    if "enabled" in alerts:
        render_env["ALERTS_ENABLED"] = "1" if alerts.get("enabled") else "0"
    else:
        render_env["ALERTS_ENABLED"] = ""
    render_env["LOW_STOCK_THRESHOLD"] = str(alerts.get("lowStockThreshold", ""))

    rendered = subprocess.run(
        [sys.executable, str(render_script)],
        check=True,
        env=render_env,
        capture_output=True,
        text=True,
    )
    rendered_config = json.loads(rendered.stdout)
    tools = data.get("tools")
    if isinstance(tools, dict):
        tools.pop("exec", None)
    merged_config = deep_merge(data, rendered_config)
    sys.stdout.write(json.dumps(merged_config, indent=2))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
