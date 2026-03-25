#!/usr/bin/env python3
"""
Inspect the current git diff for obvious packet and harness hygiene violations.
"""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path


APPROVED_STATUS_PREFIXES = [
    "approved",
    "in-progress",
    "review-requested",
    "review-complete",
    "done",
]

DURABLE_LOG_PATHS = {
    ".handoff/CURRENT.md",
    ".handoff/DECISIONS.md",
    ".handoff/REVIEWS.md",
    ".handoff/RELEASES.md",
}

HARNESS_PATH_PREFIXES = (
    ".handoff/",
    "docs/engineering/",
    ".github/workflows/",
    "scripts/",
)

HARNESS_SINGLE_FILES = {
    "AGENTS.md",
    "CLAUDE.md",
}

NO_ACTIVE_SENTINEL = "No active work packet."


def run_git(repo_root: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", *args],
        cwd=repo_root,
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout


def parse_changed_files(repo_root: Path) -> list[str]:
    output = run_git(repo_root, "status", "--porcelain", "--untracked-files=all")
    changed: list[str] = []
    for line in output.splitlines():
        if len(line) < 4:
            continue
        path_text = line[3:]
        if " -> " in path_text:
            path_text = path_text.split(" -> ", 1)[1]
        changed.append(path_text.replace("\\", "/"))
    return changed


def parse_current_state(text: str) -> tuple[bool, str, str]:
    if any(line.strip() == NO_ACTIVE_SENTINEL for line in text.splitlines()):
        return False, "", ""

    status = ""
    packet_id = ""
    for line in text.splitlines():
        if line.startswith("- Status:"):
            status = line.split(":", 1)[1].strip()
        elif line.startswith("- Packet ID:"):
            packet_id = line.split(":", 1)[1].strip()
    return True, status, packet_id


def status_allows_nontrivial_work(status: str) -> bool:
    normalized = status.lower().strip()
    return any(normalized.startswith(prefix) for prefix in APPROVED_STATUS_PREFIXES)


def is_harness_path(path_text: str) -> bool:
    return path_text in HARNESS_SINGLE_FILES or path_text.startswith(HARNESS_PATH_PREFIXES)


def is_nontrivial_change(path_text: str) -> bool:
    if path_text.startswith(("scripts/", ".github/workflows/", "docs/engineering/")):
        return True
    if path_text in HARNESS_SINGLE_FILES:
        return True
    if path_text.endswith(".md"):
        return False
    return True


def allows_idle_closeout(changed_files: list[str]) -> bool:
    archive_changes = [path for path in changed_files if path.startswith(".handoff/archive/")]
    return bool(
        archive_changes
        and ".handoff/REVIEWS.md" in changed_files
    )


def check_scope(repo_root: Path) -> dict:
    issues: list[str] = []
    warnings: list[str] = []

    current_path = repo_root / ".handoff" / "CURRENT.md"
    if not current_path.exists():
        return {"issues": ["Missing .handoff/CURRENT.md"], "warnings": warnings}

    changed_files = parse_changed_files(repo_root)
    if not changed_files:
        return {"issues": issues, "warnings": warnings, "changed_files": changed_files}

    current_text = current_path.read_text(encoding="utf-8")
    has_active_packet, status, packet_id = parse_current_state(current_text)

    nontrivial_changes = [path for path in changed_files if is_nontrivial_change(path)]
    if nontrivial_changes and not has_active_packet:
        if not allows_idle_closeout(changed_files):
            issues.append("Non-trivial changes are present, but CURRENT.md has no active work packet")
    elif nontrivial_changes and not status_allows_nontrivial_work(status):
        issues.append(
            "Non-trivial changes are present, but the active packet is not in an approved working state"
        )

    harness_changes = [path for path in changed_files if is_harness_path(path)]
    if harness_changes and not DURABLE_LOG_PATHS.intersection(changed_files):
        issues.append(
            "Harness changes are present without any durable log updates in CURRENT.md, DECISIONS.md, REVIEWS.md, or RELEASES.md"
        )

    if harness_changes and ".handoff/CURRENT.md" not in changed_files and not allows_idle_closeout(changed_files):
        warnings.append("Harness changes are present without a CURRENT.md note update")

    normalized_status = status.lower().strip()
    if normalized_status.startswith("review-requested") and ".handoff/REVIEWS.md" not in changed_files:
        warnings.append(
            f"Packet {packet_id} is review-requested and current changes do not yet update REVIEWS.md"
        )
    elif (
        normalized_status.startswith("review-complete")
        or normalized_status.startswith("done")
    ) and ".handoff/REVIEWS.md" not in changed_files:
        issues.append(
            f"Packet {packet_id} is {status}, but current changes do not update REVIEWS.md"
        )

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
    print("Changed files:")
    for item in result.get("changed_files", []):
        print(f"  - {item}")
    if not result.get("changed_files"):
        print("  - none")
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
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
