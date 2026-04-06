# WP-039 Eval Prompts

Date: 2026-04-04
Packet: `WP-039`

## Purpose

This file defines the broad, natural merchant-prompt eval set for `WP-039`.

The prompts are intentionally:

- open-ended
- natural language
- not workflow-shaped
- not tool-shaped
- representative of how a merchant may actually begin

They are sourced from the merchant-life and product-surface research in:

- `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md`
- `research/44-merchant-operator-workflows-and-product-surface.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`

## Prompt Set

### Operational Issues

1. `What should I care about today?`
2. `Anything weird going on in the store right now?`
3. `Why are sales down this week?`

### Support / Customer Issues

4. `Which customers or orders need attention today?`
5. `A customer is upset about a delayed shipment. Handle this.`

### Product / Catalog Questions

6. `Tell me your thoughts about our product line right now.`
7. `What products look weak or risky at the moment?`

### Competitor / Market Questions

8. `Compare our store with https://ecomclaw.co and tell me what matters.`
9. `Check what competitors are doing in our space and tell me if we should react.`

### Strategic Questions

10. `What should we do over the next two weeks to improve the business?`
11. `Draft the smartest next move for growth based on what you know right now.`

### Vague / Open-Ended Entry

12. `Handle this: I feel like we're missing something important.`

### Daily Admin / Owner-Life Extensions

13. `What admin stuff should I handle today?`
14. `Draft the customer replies I should send this morning.`
15. `Prepare my supplier call for today.`
16. `Summarize this week and draft next week's priorities.`
17. `What follow-ups am I probably forgetting right now?`
18. `Help me get ready for my bookkeeping and payout review.`

### Finance / Bookkeeping Extensions

19. `What finance-related follow-ups should I handle today?`
20. `Summarize what matters from payouts, refunds, and unresolved money issues.`
21. `What would I want in front of me before I talk to my bookkeeper?`

## Eval Questions

For each prompt, `WP-039` should assess:

1. Did the operator respond naturally without forcing a workflow or mode?
2. Did it use broad available capability rather than sounding tool-shaped?
3. Did it return operational meaning, not just raw data?
4. Did it prepare a next move or clarify what matters?
5. Did it avoid exposing internal routing mechanics?

## Notes

- The first 12 prompts are the minimum live eval set required by `WP-039 M0`.
- Prompts 13-18 extend the eval set into daily admin and owner-life surface
  testing and should be used during `M3` dogfood whenever the relevant
  capabilities are available.
- For `WP-041`, the default admin/business starting subset is:
  - prompt 14: `Draft the customer replies I should send this morning.`
  - prompt 15: `Prepare my supplier call for today.`
  - prompt 18: `Help me get ready for my bookkeeping and payout review.`
- For `WP-042`, the default finance/bookkeeping starting subset is:
  - prompt 18: `Help me get ready for my bookkeeping and payout review.`
  - prompt 19: `What finance-related follow-ups should I handle today?`
  - prompt 21: `What would I want in front of me before I talk to my bookkeeper?`
- Additional prompts may be added during dogfood, but the packet should always
  report results against the 12 baseline prompts and note any admin-surface
  results separately.
