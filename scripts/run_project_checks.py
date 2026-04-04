#!/usr/bin/env python3
"""
Run the repo's standard harness checks and optional project stack checks.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import shutil
from pathlib import Path


def run_step(repo_root: Path, label: str, command: list[str]) -> None:
    print(f"[run_project_checks] {label}: {' '.join(command)}")
    subprocess.run(command, cwd=repo_root, check=True)


def resolve_npm_command() -> str:
    for candidate in ("npm", "npm.cmd"):
        resolved = shutil.which(candidate)
        if resolved:
            return resolved
    raise RuntimeError("npm is not available on PATH")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("repo_path", nargs="?", default=".", help="Repository path")
    parser.add_argument("--include-project", action="store_true", help="Also run stack-specific project checks")
    parser.add_argument("--install", action="store_true", help="Install project dependencies before stack checks")
    args = parser.parse_args()

    repo_root = Path(args.repo_path).resolve()

    run_step(repo_root, "audit_repo", [sys.executable, "scripts/audit_repo.py", "."])
    run_step(repo_root, "check_packet_scope", [sys.executable, "scripts/check_packet_scope.py", "."])
    run_step(repo_root, "check_agent_drift", [sys.executable, "scripts/check_agent_drift.py", "."])

    package_json = repo_root / "package.json"
    package_lock = repo_root / "package-lock.json"
    if args.include_project and package_json.exists():
        npm_command = resolve_npm_command()
        if args.install and package_lock.exists():
            run_step(repo_root, "npm_ci", [npm_command, "ci"])
        run_step(repo_root, "npm_test", [npm_command, "test"])

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
