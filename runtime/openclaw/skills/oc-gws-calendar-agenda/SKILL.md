---
name: oc-gws-calendar-agenda
description: "Read Google Calendar directly through the repo-managed Google Workspace wrapper for schedule review, admin planning, and meeting prep without using browser."
metadata:
  version: 1
  openclaw:
    category: "productivity"
    requires:
      bins:
        - oc-gws-calendar-agenda
---

# Calendar Agenda

Read `../oc-gws-shared/SKILL.md` first for auth and safety rules.

Use this skill when the owner asks:

- what is on my schedule today
- what admin or follow-up work should I handle today
- what meetings or calls do I need to prepare for
- what is on my calendar today
- what calls are coming up

Commands:

```bash
oc-gws-calendar-agenda --today
oc-gws-calendar-agenda --days 3
```

Optional flags:

- `--calendar <id>`
- `--timezone <iana>`

This skill is read-only.

Rules:

- Prefer this skill over browser for Google Calendar on this runtime.
- Use it when the owner asks broad admin/day-planning questions that likely depend on today's schedule.
