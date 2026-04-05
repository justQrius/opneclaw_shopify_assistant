#!/usr/bin/env python3
from __future__ import annotations

import argparse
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


def write_secret(path: Path, value: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value + "\n", encoding="utf-8", newline="\n")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Sync tenant channel secret files from env-backed values."
    )
    parser.add_argument("--tenant-home", required=True)
    parser.add_argument("--env-file", required=True)
    args = parser.parse_args()

    tenant_home = Path(args.tenant_home)
    env_file = Path(args.env_file)
    values = read_env_file(env_file)

    telegram_bot_token = values.get("TELEGRAM_BOT_TOKEN", "").strip()
    if telegram_bot_token:
        write_secret(
            tenant_home / ".openclaw" / "telegram-bot-token.txt",
            telegram_bot_token,
        )


if __name__ == "__main__":
    main()
