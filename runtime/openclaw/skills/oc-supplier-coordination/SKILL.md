---
name: oc-supplier-coordination
description: "Use the repo-managed supplier lane for supplier context, supplier follow-ups, and supplier-review prep."
metadata:
  version: 1
  openclaw:
    category: "operations"
---

# Supplier Coordination Lane

This tenant can coordinate supplier work through:

- supplier context stored in the workspace
- durable supplier follow-ups in the open-loops lane
- Google Workspace artifacts already available through the review lane

Available tools:

- `operator.supplierContext`
- `operator.supplierUpsert`
- `operator.followupList`
- `operator.followupUpsert`
- `operator.reviewPacketPrep`

Use this lane for:

- supplier prep
- supplier coordination memory
- supplier follow-ups
- supplier-review packets

Operating rules:

- Prefer this lane over generic Shopify-only summaries for supplier work.
- If supplier artifacts are already in Google Workspace, use them instead of
  claiming the context is unavailable.
- Keep this lane read-only / prepare-oriented in this packet; do not send
  supplier communication automatically.
