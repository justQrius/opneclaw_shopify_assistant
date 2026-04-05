---
name: oc-gws-meeting-prep
description: "Prepare for the next meeting or supplier call using the repo-managed Google Workspace wrapper instead of browser."
metadata:
  version: 1
  openclaw:
    category: "productivity"
    requires:
      bins:
        - oc-gws-meeting-prep
---

# Meeting Prep

Read `../oc-gws-shared/SKILL.md` first for auth and safety rules.

Use this skill when the owner asks for:

- supplier call prep
- meeting prep
- what I need before my next call
- prepare my supplier call for today
- help me get ready for my next meeting

Command:

```bash
oc-gws-meeting-prep
```

Optional flag:

- `--calendar <id>`

This returns the next meeting with agenda/context details when available. Use it
to prepare a concise operator-style briefing in chat.

Rules:

- Prefer this skill over browser for meeting prep on this runtime.
- If there is no upcoming meeting, say that clearly and suggest the next best prep step.
