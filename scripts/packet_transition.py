#!/usr/bin/env python3
"""
Lightweight packet status transition helper.
"""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path


NO_ACTIVE_SENTINEL = "No active work packet."
ALLOWED_STATUSES = {
    "draft",
    "approved",
    "in-progress",
    "review-requested",
    "review-complete",
    "done",
}


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def replace_header_field(text: str, field: str, value: str) -> str:
    pattern = rf"(^- {re.escape(field)}:\s*).*$"
    if not re.search(pattern, text, flags=re.MULTILINE):
        raise RuntimeError(f"CURRENT.md missing header field: {field}")
    return re.sub(pattern, rf"\g<1>{value}", text, count=1, flags=re.MULTILINE)


def transition_packet(current_path: Path, new_status: str) -> dict[str, str]:
    normalized = new_status.strip().lower()
    if normalized not in ALLOWED_STATUSES:
        raise RuntimeError(f"Unsupported packet status: {new_status}")

    text = current_path.read_text(encoding="utf-8")
    if any(line.strip() == NO_ACTIVE_SENTINEL for line in text.splitlines()):
        raise RuntimeError("CURRENT.md is idle; there is no active packet to transition.")

    text = replace_header_field(text, "Status", normalized)
    text = replace_header_field(text, "Updated", f"`{utc_now()}`")
    current_path.write_text(text, encoding="utf-8")
    return {"status": normalized, "path": str(current_path)}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("new_status", help="New packet status")
    parser.add_argument("repo_path", nargs="?", default=".", help="Repository path")
    parser.add_argument("--json", action="store_true", help="Emit JSON")
    args = parser.parse_args()

    repo_root = Path(args.repo_path).resolve()
    current_path = repo_root / ".handoff" / "CURRENT.md"
    result = transition_packet(current_path, args.new_status)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Updated {result['path']} -> {result['status']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
