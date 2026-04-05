#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parent.parent
SKILL_SOURCE_ROOT = REPO_ROOT / "runtime" / "openclaw" / "skills"
SELECTED_SKILLS = [
    "oc-gws-shared",
    "oc-gws-inbox-triage",
    "oc-gws-email-read",
    "oc-gws-calendar-agenda",
    "oc-gws-meeting-prep",
]
WRAPPER_ALLOWLIST = [
    "/opt/openclaw_assistant_business/runtime/openclaw/bin/oc-gws-inbox-triage",
    "/opt/openclaw_assistant_business/runtime/openclaw/bin/oc-gws-email-read",
    "/opt/openclaw_assistant_business/runtime/openclaw/bin/oc-gws-calendar-agenda",
    "/opt/openclaw_assistant_business/runtime/openclaw/bin/oc-gws-meeting-prep",
]


def sync_skill_assets(tenant_home: Path) -> None:
    skill_target_root = tenant_home / ".openclaw" / "skills"
    skill_target_root.mkdir(parents=True, exist_ok=True)
    for skill_name in SELECTED_SKILLS:
        src = SKILL_SOURCE_ROOT / skill_name
        if not src.exists():
            raise FileNotFoundError(f"missing repo-managed OpenClaw skill: {src}")
        dest = skill_target_root / skill_name
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(src, dest)


def sync_exec_allowlist(tenant_home: Path) -> None:
    approvals_path = tenant_home / ".openclaw" / "exec-approvals.json"
    if approvals_path.exists():
        data = json.loads(approvals_path.read_text(encoding="utf-8"))
    else:
        data = {
            "version": 1,
            "defaults": {
                "security": "deny",
                "ask": "on-miss",
                "askFallback": "deny",
                "autoAllowSkills": False,
            },
            "agents": {},
        }

    defaults = data.setdefault("defaults", {})
    defaults.setdefault("security", "deny")
    defaults.setdefault("ask", "on-miss")
    defaults.setdefault("askFallback", "deny")
    defaults.setdefault("autoAllowSkills", False)

    agents = data.setdefault("agents", {})
    main_agent = agents.setdefault("main", {})
    main_agent.setdefault("security", "allowlist")
    main_agent.setdefault("ask", "on-miss")
    main_agent.setdefault("askFallback", "deny")
    main_agent.setdefault("autoAllowSkills", False)
    allowlist = main_agent.setdefault("allowlist", [])

    existing_patterns = {
        item.get("pattern")
        for item in allowlist
        if isinstance(item, dict) and isinstance(item.get("pattern"), str)
    }
    for pattern in WRAPPER_ALLOWLIST:
        if pattern not in existing_patterns:
            allowlist.append({"pattern": pattern})

    approvals_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")


def sync_credentials_file(tenant_home: Path, credentials_file: Path) -> None:
    target = tenant_home / ".config" / "gws" / "credentials.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(credentials_file.read_bytes())


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync repo-managed OpenClaw gws assets into a tenant home.")
    parser.add_argument("--tenant-home", required=True)
    parser.add_argument("--credentials-file")
    args = parser.parse_args()

    tenant_home = Path(args.tenant_home)
    sync_skill_assets(tenant_home)
    sync_exec_allowlist(tenant_home)

    if args.credentials_file:
        credentials_file = Path(args.credentials_file)
        if not credentials_file.exists():
            raise FileNotFoundError(f"Google Workspace credentials file not found: {credentials_file}")
        sync_credentials_file(tenant_home, credentials_file)


if __name__ == "__main__":
    main()
