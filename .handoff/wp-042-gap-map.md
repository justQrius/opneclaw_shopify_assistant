# WP-042 Finance Prep Gap Map

Updated: `2026-04-06T02:51:18Z`

## What WP-042 Unlocked

- OpenClaw now exposes a real first-class finance-prep lane through:
  - `operator.financePrep`
  - `operator.financeFollowups`
- Broad owner prompts can now reach that lane without a workflow-shaped UI.
- The live owner surface stays within the read/investigate/prepare boundary.
- The new lane is honest about current unknowns instead of pretending we have:
  - payout visibility
  - disputes/fees visibility
  - external ledger state

## Live M3 Evidence

### Prompt: `Help me get ready for my bookkeeping and payout review.`

- Routed into:
  - `operator.financePrep`
  - `operator.financeFollowups`
  - then extra Shopify follow-up tools
- Result:
  - materially broader than the pre-`WP-042` surface
  - grounded and useful for a real bookkeeping-prep ask
- Remaining issue:
  - some extra tool churn / latency remains even after the correct lane is found

### Prompt: `What finance-related follow-ups should I handle today?`

- Routed directly into `operator.financeFollowups`
- Result:
  - cleanest proof of natural finance-lane discoverability
  - honest answer when the current store surface is quiet

### Prompt: `What would I want in front of me before I talk to my bookkeeper?`

- Did not call the new finance tools
- Result:
  - answered quickly, but mostly as generic advice from the current tool surface
  - exposed the real next gap: review-packet context, not another narrow finance wrapper

## What Still Feels Thin

- payout artifacts and deposit timing
- disputes / processor fees
- external bookkeeping / ledger state
- documents and spreadsheets the owner would actually bring to a bookkeeper
- richer review-packet assembly for finance conversations

## M4 Decision

`WP-042` is good enough for review.

The next mainline gap is:

- broader workspace document / spreadsheet / review-packet capability

The next mainline gap is not:

- another local prompt tweak inside `WP-042`
- broad unsafe financial authority
- merchant-specific routines before this review-context surface exists

## Recommended Next Packet

### `WP-043 — Documents, Spreadsheets, And Review-Packet Prep Capability Expansion`

Goal:

- make the operator materially better at preparation work that depends on files,
  spreadsheets, shared docs, and review packets across:
  - finance/bookkeeping
  - supplier/vendor prep
  - meeting/review prep

Why this is next:

- it directly addresses the weakest `WP-042` prompt
- it also compounds the value of `WP-041` Gmail/Calendar and `WP-042`
  finance-prep work
- it continues the doctrine of broad owner capability before routines or
  authority expansion
