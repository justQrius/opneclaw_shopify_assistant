#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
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


def load_store(path: Path) -> dict:
    if not path.exists():
        return {"version": 1, "profiles": {}}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        return {"version": 1, "profiles": {}}
    version = data.get("version", 1)
    profiles = data.get("profiles")
    return {
        "version": version if isinstance(version, int) else 1,
        "profiles": profiles if isinstance(profiles, dict) else {},
        **({"order": data["order"]} if isinstance(data.get("order"), dict) else {}),
        **({"lastGood": data["lastGood"]} if isinstance(data.get("lastGood"), dict) else {}),
        **({"usageStats": data["usageStats"]} if isinstance(data.get("usageStats"), dict) else {}),
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Sync tenant auth-profiles.json from env-backed provider keys."
    )
    parser.add_argument("--tenant-home", required=True)
    parser.add_argument("--env-file", required=True)
    args = parser.parse_args()

    tenant_home = Path(args.tenant_home)
    env_file = Path(args.env_file)
    values = read_env_file(env_file)

    ollama_api_key = values.get("OLLAMA_API_KEY", "").strip() or values.get(
        "OLLAMA_CLOUD_API_KEY", ""
    ).strip()
    openai_api_key = values.get("OPENAI_API_KEY", "").strip()

    agent_dir = tenant_home / ".openclaw" / "agents" / "main" / "agent"
    agent_dir.mkdir(parents=True, exist_ok=True)
    auth_store_path = agent_dir / "auth-profiles.json"
    store = load_store(auth_store_path)

    if ollama_api_key:
        store["profiles"]["ollama:default"] = {
            "type": "api_key",
            "provider": "ollama",
            "key": ollama_api_key,
        }
    if openai_api_key:
        store["profiles"]["openai:default"] = {
            "type": "api_key",
            "provider": "openai",
            "key": openai_api_key,
        }

    auth_store_path.write_text(
        json.dumps(store, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
