---
name: oc-gws-email-read
description: "Read a specific Gmail message through the repo-managed Google Workspace wrapper so reply drafts stay grounded in the actual email."
metadata:
  version: 1
  openclaw:
    category: "productivity"
    requires:
      bins:
        - oc-gws-email-read
---

# Email Read

Read `../oc-gws-shared/SKILL.md` first for auth and safety rules.

Use this skill after inbox triage when a specific message needs grounded context.

Command:

```bash
oc-gws-email-read --id <gmail-message-id> --headers
```

Rules:

- Use it only for messages you already identified as relevant.
- Prefer `--headers` when drafting replies so sender, subject, and date stay explicit.
- Draft the reply in chat. Do not send it.
- Prefer this skill over browser when the message is already identified.
