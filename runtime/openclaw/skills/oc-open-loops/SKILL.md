---
name: oc-open-loops
description: "Use the repo-managed open-loop lane for durable follow-ups, reminders, deadlines, and unresolved operator work."
metadata:
  version: 1
  openclaw:
    category: "productivity"
---

# Open Loops Lane

The repo-managed open-loop substrate is the durable source of truth for:

- follow-ups
- reminders
- deadlines
- stale unresolved loops

Available tools:

- `operator.followupList`
- `operator.followupUpsert`
- `operator.followupResolve`

Use this lane when the owner asks:

- what am I forgetting
- what follow-ups are due
- what still needs attention

Operating rules:

- Prefer this lane over short-lived conversational memory for durable follow-up
  tracking.
- Keep captured items concise and operator-useful.
- Do not mark items resolved without clear owner confirmation or grounded
  evidence that the loop is complete.
