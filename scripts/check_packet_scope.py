#!/usr/bin/env python3
"""
Inspect the current git diff for obvious packet and harness hygiene violations.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import re
import subprocess
from pathlib import Path


DURABLE_LOG_PATHS = {
    ".handoff/CURRENT.md",
    ".handoff/DECISIONS.md",
    ".handoff/REVIEWS.md",
    ".handoff/RELEASES.md",
    ".handoff/QUALITY.md",
}

HARNESS_PATH_PREFIXES = (
    "docs/engineering/",
    ".handoff/templates/",
    ".github/workflows/",
    "scripts/",
)

HARNESS_SINGLE_FILES = {
    "AGENTS.md",
    "CLAUDE.md",
    "Taskfile.yml",
}


def run_git(repo_root: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", *args],
        cwd=repo_root,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    return result.stdout


def parse_changed_files(repo_root: Path) -> list[str]:
    output = run_git(repo_root, "status", "--porcelain")
    changed: list[str] = []
    for line in output.splitlines():
        if len(line) < 4:
            continue
        path_text = line[3:].strip()
        if " -> " in path_text:
            path_text = path_text.split(" -> ", 1)[1]
        changed.append(path_text.replace("\\", "/"))
    return changed


def parse_status_and_packet_id(text: str) -> tuple[str, str]:
    status = ""
    packet_id = ""
    for line in text.splitlines():
        if line.startswith("- Status:"):
            status = line.split(":", 1)[1].strip()
        elif line.startswith("- Packet ID:"):
            packet_id = line.split(":", 1)[1].strip()
    return status, packet_id


def extract_declared_path_patterns(raw_value: str) -> list[str]:
    value = raw_value.strip().strip("`")
    if not value:
        return []

    extracted = re.findall(r"`([^`]+)`", value)
    if extracted:
        return [item.replace("\\", "/") for item in extracted]

    lowered = value.lower()
    for prefix in ("new:", "updated:", "existing:", "removed:", "delete:", "deprecated:"):
        if lowered.startswith(prefix):
            value = value[len(prefix):].strip()
            break

    for separator in (" — ", " ("):
        if separator in value:
            value = value.split(separator, 1)[0].strip()

    return [value.replace("\\", "/")] if "/" in value or "." in value else []


def parse_affected_file_patterns(text: str) -> list[str]:
    lines = text.splitlines()
    in_affected = False
    in_files = False
    patterns: list[str] = []

    for raw_line in lines:
        line = raw_line.rstrip()
        stripped = line.strip()

        if stripped == "## Affected Areas":
            in_affected = True
            in_files = False
            continue
        if in_affected and stripped.startswith("## "):
            break
        if not in_affected:
            continue

        if stripped == "- Files:":
            in_files = True
            continue
        if stripped.startswith("- Systems:") or stripped.startswith("- Trust boundaries:"):
            in_files = False
            continue
        if in_files and stripped.startswith("- "):
            patterns.extend(extract_declared_path_patterns(stripped[2:]))

    return patterns


def status_allows_nontrivial_work(status: str) -> bool:
    normalized = status.strip().lower()
    return normalized.startswith(("approved", "in-progress", "review-requested"))


def is_harness_path(path_text: str) -> bool:
    return path_text in HARNESS_SINGLE_FILES or path_text.startswith(HARNESS_PATH_PREFIXES)


def is_declared_affected_path(path_text: str, patterns: list[str]) -> bool:
    normalized = path_text.replace("\\", "/")
    for pattern in patterns:
        if fnmatch.fnmatch(normalized, pattern):
            return True
    return False


def check_scope(repo_root: Path) -> dict:
    issues: list[str] = []
    warnings: list[str] = []
    changed_files = parse_changed_files(repo_root)

    if not changed_files:
        return {"issues": issues, "warnings": warnings, "changed_files": changed_files}

    current_path = repo_root / ".handoff" / "CURRENT.md"
    if not current_path.exists():
        issues.append("Missing .handoff/CURRENT.md")
        return {"issues": issues, "warnings": warnings, "changed_files": changed_files}

    current_text = current_path.read_text(encoding="utf-8")
    status, packet_id = parse_status_and_packet_id(current_text)
    declared_affected_files = parse_affected_file_patterns(current_text)

    if not packet_id:
        issues.append("CURRENT.md is missing Packet ID")

    if not status:
        issues.append("CURRENT.md is missing Status")

    nontrivial_changes = [
        path
        for path in changed_files
        if not path.endswith(".md") or path.startswith(("scripts/", ".github/", "docs/engineering/"))
    ]
    if nontrivial_changes and not status_allows_nontrivial_work(status):
        issues.append(
            "Implementation-like changes are present, but the active packet is not in an approved working state"
        )

    harness_changes = [path for path in changed_files if is_harness_path(path)]
    if harness_changes and not any(path in changed_files for path in DURABLE_LOG_PATHS):
        issues.append(
            "Harness changes are present without any durable log updates in CURRENT.md, DECISIONS.md, REVIEWS.md, or RELEASES.md"
        )

    if ".handoff/CURRENT.md" not in changed_files and harness_changes:
        warnings.append("Harness changes are present without a CURRENT.md note update")

    if packet_id and status.lower().startswith("review") and ".handoff/REVIEWS.md" not in changed_files:
        warnings.append(f"Packet {packet_id} is in review state and current changes do not touch REVIEWS.md")

    undeclared_paths = []
    for path in changed_files:
        if is_harness_path(path):
            continue
        if path in DURABLE_LOG_PATHS:
            continue
        if is_declared_affected_path(path, declared_affected_files):
            continue
        undeclared_paths.append(path)
    for path in undeclared_paths:
        warnings.append(f"Changed file is not declared under Affected Areas -> Files: {path}")

    return {"issues": issues, "warnings": warnings, "changed_files": changed_files}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("repo_path", nargs="?", default=".", help="Path to the repository")
    parser.add_argument("--json", action="store_true", help="Emit JSON only")
    args = parser.parse_args()

    repo_root = Path(args.repo_path).resolve()
    result = check_scope(repo_root)
    status = "pass" if not result["issues"] else "fail"

    if args.json:
        print(json.dumps({"status": status, **result}, indent=2))
        return 0 if status == "pass" else 1

    print(f"Repository: {repo_root}")
    print(f"Status: {status}")
    print("Issues:")
    for item in result["issues"]:
        print(f"  - {item}")
    if not result["issues"]:
        print("  - none")
    print("Warnings:")
    for item in result["warnings"]:
        print(f"  - {item}")
    if not result["warnings"]:
        print("  - none")
    print("Changed files:")
    for path in result["changed_files"]:
        print(f"  - {path}")
    if not result["changed_files"]:
        print("  - none")
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
