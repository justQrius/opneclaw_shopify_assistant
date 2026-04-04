#!/usr/bin/env python3
"""
Validate that expected evidence artifacts exist before review/close-out.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def validate(paths: list[str], repo_root: Path) -> dict[str, list[str]]:
    issues: list[str] = []
    checked: list[str] = []
    for item in paths:
        path = (repo_root / item).resolve() if not Path(item).is_absolute() else Path(item).resolve()
        checked.append(str(path))
        if not path.exists():
            issues.append(f"Missing evidence artifact: {item}")
    return {"checked": checked, "issues": issues}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("paths", nargs="*", help="Evidence artifact paths to validate")
    parser.add_argument("--repo-path", default=".", help="Repository path")
    parser.add_argument("--json", action="store_true", help="Emit JSON")
    args = parser.parse_args()

    repo_root = Path(args.repo_path).resolve()
    result = validate(args.paths, repo_root)
    status = "pass" if not result["issues"] else "fail"

    payload = {"status": status, **result}
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(f"Repository: {repo_root}")
        print(f"Status: {status}")
        print("Checked:")
        for item in result["checked"]:
            print(f"  - {item}")
        if not result["checked"]:
            print("  - none")
        print("Issues:")
        for item in result["issues"]:
            print(f"  - {item}")
        if not result["issues"]:
            print("  - none")
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
