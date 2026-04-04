#!/usr/bin/env python3
"""
Check that AGENTS.md and CLAUDE.md remain semantically aligned in shared sections.
"""

from __future__ import annotations

import argparse
import difflib
import json
from pathlib import Path


SPLIT_MARKER = "## Collaboration Process:"


def normalize_shared_text(text: str) -> str:
    normalized = text.replace("AGENTS.md", "__AGENT_DOC__").replace("CLAUDE.md", "__AGENT_DOC__")
    return normalized.replace("\r\n", "\n").strip()


def shared_prefix(text: str) -> str:
    return text.split(SPLIT_MARKER, 1)[0]


def check_drift(repo_root: Path) -> dict[str, object]:
    agents_text = (repo_root / "AGENTS.md").read_text(encoding="utf-8")
    claude_text = (repo_root / "CLAUDE.md").read_text(encoding="utf-8")

    left = normalize_shared_text(shared_prefix(agents_text))
    right = normalize_shared_text(shared_prefix(claude_text))
    if left == right:
        return {"issues": [], "diff": []}

    diff = list(
        difflib.unified_diff(
            left.splitlines(),
            right.splitlines(),
            fromfile="AGENTS.shared",
            tofile="CLAUDE.shared",
            lineterm="",
        )
    )
    return {"issues": ["AGENTS.md and CLAUDE.md drift in shared sections"], "diff": diff}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("repo_path", nargs="?", default=".", help="Repository path")
    parser.add_argument("--json", action="store_true", help="Emit JSON")
    args = parser.parse_args()

    repo_root = Path(args.repo_path).resolve()
    result = check_drift(repo_root)
    status = "pass" if not result["issues"] else "fail"

    payload = {"status": status, **result}
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(f"Repository: {repo_root}")
        print(f"Status: {status}")
        print("Issues:")
        for item in result["issues"]:
            print(f"  - {item}")
        if not result["issues"]:
            print("  - none")
        if result["diff"]:
            print("Diff:")
            for line in result["diff"]:
                print(line)
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
