---
name: oc-gws-inbox-triage
description: "Read unread Gmail directly through the repo-managed Google Workspace wrapper so the operator can triage inbox and draft customer replies without using browser."
metadata:
  version: 1
  openclaw:
    category: "productivity"
    requires:
      bins:
        - oc-gws-inbox-triage
---

# Inbox Triage

Read `../oc-gws-shared/SKILL.md` first for auth and safety rules.

Use this skill when the owner asks for:

- customer replies to draft this morning
- inbox triage
- what messages matter most right now
- check unread Gmail
- what emails need my attention today

Command:

```bash
oc-gws-inbox-triage --max 10
```

Optional flags:

- `--query "<gmail query>"`
- `--labels`

Workflow:

1. Start with inbox triage to identify the few messages that actually matter.
2. If a message needs a reply draft, read that specific message with `oc-gws-email-read`.
3. Draft the reply in chat. Do not send it.

Rules:

- Prefer this skill over browser for Gmail on this runtime.
- If triage returns no relevant customer emails, say that clearly instead of inventing inbox work.
