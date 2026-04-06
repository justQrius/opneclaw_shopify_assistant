# WP-043 Review-Packet Prep Gap Map

Updated: `2026-04-06T05:05:00Z`

## What WP-043 Unlocked

- OpenClaw now exposes a real first-class review-packet lane through:
  - `operator.reviewArtifactSearch`
  - `operator.reviewDocumentRead`
  - `operator.reviewSheetRead`
  - `operator.reviewPacketPrep`
- Broad owner prompts can now reach workspace-backed review prep without
  switching into a file browser or document mode.
- The live owner surface stays within the read/investigate/prepare boundary.
- The review-packet lane compounds the value of:
  - the Gmail / Calendar admin lane from `WP-041`
  - the finance-prep lane from `WP-042`

## Live M3 Evidence

### Prompt: `What should I have in front of me before I talk to my bookkeeper?`

- Routed into the new review-prep lane instead of answering as generic advice.
- Result:
  - materially broader than the pre-`WP-043` surface
  - can now ground the answer in real workspace artifacts plus finance-prep
    context
- Remaining issue:
  - usefulness still depends heavily on the relevance of the connected
    workspace documents

### Prompt: `Pull together what I need for payout and bookkeeping review.`

- Routed into `operator.reviewPacketPrep` with the finance lane attached.
- Result:
  - strongest proof of the packet
  - assembles a real review packet instead of only listing generic bookkeeping
    advice

### Prompt: `Prepare the docs and notes I need for my supplier review.`

- Routed into the review-prep lane instead of collapsing to Shopify-only
  reasoning.
- Result:
  - confirms discoverability of the new lane on a non-finance review prompt
- Remaining issue:
  - output can still be verbose, repetitive, or generic when the current
    connected workspace does not contain obviously supplier-specific artifacts

## What Still Feels Thin

- relevance shaping across generic workspace content
- repeated or overly formatted final answers after the right lane is found
- richer merchant-specific context about which docs and sheets actually matter
  most for this owner
- reusable preparation patterns across repeated review conversations

## M4 Decision

`WP-043` is good enough for review.

The next mainline gap is:

- merchant-specific memory and emergent routines across the now-broader
  operator surface

The next mainline gap is not:

- another substrate packet for docs / sheets / Drive access
- broad file mutation authority
- premature action loops before the operator is more personally relevant

## Recommended Next Packet

### `WP-044 — Merchant-Specific Memory And Emergent Routines`

Goal:

- make the broader OpenClaw operator surface feel less generic and more like
  this owner's operator through remembered preferences, recurring preparation
  patterns, and emergent routines

Why this is next:

- the capability surface is now broad enough that relevance and continuity are
  the real next leverage point
- it directly addresses the remaining thinness exposed in `WP-043`
- it follows the doctrine: build breadth first, then personalize, then expand
  authority
