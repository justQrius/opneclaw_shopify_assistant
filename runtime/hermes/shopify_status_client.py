#!/usr/bin/env python3
import json
import os
import sys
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


def main() -> int:
    load_env_file()
    base_url = os.environ.get("POLICY_BROKER_URL", "http://127.0.0.1:8788").rstrip("/")
    default_subject = os.environ.get("POLICY_BROKER_DEFAULT_SUBJECT", "").strip()
    default_channel = os.environ.get("POLICY_BROKER_DEFAULT_CHANNEL", "telegram").strip() or "telegram"
    request_body = json.dumps(
        {
            "operation": "shopify.status",
            "actor": {
                "runtime": "hermes",
                "channel": default_channel,
                **({"subject": default_subject} if default_subject else {}),
            },
            "input": {},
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
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        print(f"shopify status request failed: HTTP {error.code} {detail}", file=sys.stderr)
        return 1
    except Exception as error:  # pragma: no cover - defensive runtime path
        print(f"shopify status request failed: {error}", file=sys.stderr)
        return 1

    decision = payload.get("decision")
    message = payload.get("message")
    if decision != "allow":
        print(
            message if isinstance(message, str) and message.strip() else f"shopify status blocked: {decision}",
            file=sys.stderr,
        )
        return 1

    result = payload.get("result")
    if not isinstance(result, dict):
        print("policy broker response missing result payload", file=sys.stderr)
        return 1

    text = result.get("text")
    if not isinstance(text, str) or not text.strip():
        print("shopify status response missing text", file=sys.stderr)
        return 1

    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
