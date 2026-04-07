# WP-045 Capability Sourcing

Date: 2026-04-06
Packet: `WP-045`

## Purpose

Audit the entrepreneur/operator capability families synthesized from
`39` through `46` and choose the best next substrate per family.

The planning unit here is not prompt class. It is:

1. capability family
2. installed state
3. best agent-native substrate
4. best host
5. install complexity
6. breadth unlock

## Decision Frame

This audit follows the corrected rule:

1. choose the best agent-native substrate first
2. prefer runtime-native only when it is actually strongest
3. prefer official plugins / skills / MCP / CLI before custom repo code
4. use prompts only as verification probes later

It also uses the integrated taxonomy from `research/50`:

- business/store operations
- customer support and customer communication
- inbox and general communication
- calendar, meetings, and scheduling
- docs, notes, and spreadsheets
- finance, bookkeeping, and reconciliation
- inventory, supplier, and purchasing coordination
- marketing, growth, and ads
- customer intelligence and CRM context
- follow-ups, reminders, deadlines, and open loops
- reporting, weekly review, and business prioritization
- founder strategy, market research, and decision support
- personal operating support around the business
- memory, preferences, and emergent routines
- later bounded actions

## Current Baseline

### Installed and real enough today

- Shopify operator surface on OpenClaw via the repo-owned plugin
- Google Workspace lane on OpenClaw via `gws` wrappers for Gmail, Calendar,
  Drive, Docs, and Sheets
- merchant-specific preference memory on OpenClaw via workspace-native files
  plus thin repo-owned tools

### Partially present but not yet deliberate enough

- business review / morning brief substrate
- supplier prep and coordination substrate
- broader follow-up and reminder substrate
- founder strategy / research substrate

### Underinstalled or missing

- explicit task/reminder system substrate
- CRM/customer-intelligence substrate beyond Shopify
- broader finance/accounting substrate outside Shopify-only prep
- broader marketing/ads substrate
- personal operating support substrate around the business

## External Baselines Used

- OpenClaw memory / workspace / standing orders / web tools:
  - https://docs.openclaw.ai/concepts/memory
  - https://docs.openclaw.ai/tools
  - https://docs.openclaw.ai/tools/web
  - https://docs.openclaw.ai/automation/standing-orders
- Hermes memory / sessions / configuration / skills:
  - https://hermes-agent.nousresearch.com/docs/user-guide/configuration/
  - https://hermes-agent.nousresearch.com/docs/user-guide/sessions/
  - https://hermes-agent.nousresearch.com/docs/skills
- Google Workspace CLI:
  - https://github.com/googleworkspace/cli
- Official MCP / agent-usable external substrates:
  - Notion MCP: https://developers.notion.com/docs/mcp
  - Asana MCP: https://developers.asana.com/docs/using-asanas-mcp-server
  - HubSpot remote MCP: https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server
  - Todoist API: https://developer.todoist.com/api/v1/

## Sourcing Matrix

### 1. Business / Store Operations

- Current status: installed and strong
- Current best substrate:
  - repo-owned OpenClaw Shopify plugin
- Host winner:
  - OpenClaw
- Why:
  - This is already the strongest real product lane in the repo.
  - It is business-specific and owner-surface tested.
- Complexity:
  - already installed
- Breadth unlock:
  - high, foundational
- Recommendation:
  - treat as the anchor substrate, not the next install target

### 2. Customer Support And Customer Communication

- Current status: partial
- Candidate substrates:
  - OpenClaw + `gws` inbox lane for draft/reply prep
  - Hermes bundled `google-workspace` skill as fallback
  - later helpdesk / CRM substrates where needed
- Host winner now:
  - OpenClaw
- Why:
  - Gmail substrate is already live on the active owner runtime.
  - It already broadens the owner surface without another platform shift.
- Complexity:
  - low to medium
- Breadth unlock:
  - high
- Recommendation:
  - extend the current inbox lane when needed, but do not make this the next
    install wave because the substrate itself is already present

### 3. Inbox And General Communication

- Current status: installed and real enough
- Current best substrate:
  - OpenClaw + `gws`
  - Hermes `google-workspace` as fallback/comparison
- Host winner:
  - OpenClaw
- Complexity:
  - already installed
- Breadth unlock:
  - high
- Recommendation:
  - keep as a base substrate, not the next install target

### 4. Calendar, Meetings, And Scheduling

- Current status: installed and real enough
- Current best substrate:
  - OpenClaw + `gws`
  - Hermes `google-workspace` as fallback/comparison
- Host winner:
  - OpenClaw
- Complexity:
  - already installed
- Breadth unlock:
  - medium to high
- Recommendation:
  - already sufficient for current product pressure

### 5. Docs, Notes, And Spreadsheets

- Current status: installed and real enough
- Current best substrate:
  - OpenClaw + `gws`
  - Notion MCP as later candidate if the owner's real workspace depends on Notion
- Host winner now:
  - OpenClaw + `gws`
- Why:
  - Real docs/sheets review-packet prep already works.
  - Notion should be treated as an optional later add, not assumed.
- Complexity:
  - already installed for Google Workspace; medium for Notion
- Breadth unlock:
  - high
- Recommendation:
  - do not install a docs platform just for symmetry; add Notion only if owner
    usage requires it

### 6. Finance, Bookkeeping, And Reconciliation

- Current status: partial
- Candidate substrates:
  - current Shopify finance-prep lane
  - later external accounting substrate
  - later payment / payout / dispute substrate
- Host winner now:
  - OpenClaw plugin for prep
- External candidates later:
  - accounting system chosen from the owner's actual stack
- Why:
  - The current product already supports prep, but not real ledger/payout
    visibility.
  - This is likely an investment install, not first-wave coverage.
- Complexity:
  - high for external accounting
- Breadth unlock:
  - medium
- Recommendation:
  - keep partial for now; do not let accounting integration hijack the first
    install wave

### 7. Inventory, Supplier, And Purchasing Coordination

- Current status: partial
- Candidate substrates:
  - Shopify data
  - Gmail / Calendar / Docs already installed
  - explicit supplier-memory / supplier-follow-up layer
- Host winner now:
  - OpenClaw
- Why:
  - Most of the base substrate is already present.
  - The missing piece is a deliberate coordination layer, not a new heavy
    external platform.
- Complexity:
  - low to medium
- Breadth unlock:
  - medium
- Recommendation:
  - make this part of the first install wave as a quick win after follow-ups

### 8. Marketing, Growth, And Ads

- Current status: underinstalled
- Candidate substrates:
  - runtime-native web and browser for competitive/market reads
  - later official ad-platform or email-platform substrate if the owner's stack
    demands it
- Host winner now:
  - OpenClaw for read/investigate
- Why:
  - The owner can already benefit from broad research before ad-platform writes
    exist.
  - Full platform integrations are heavier and not yet justified generically.
- Complexity:
  - medium to high depending on the external system
- Breadth unlock:
  - medium
- Recommendation:
  - fold market/competitor reads into the broader founder-strategy/research lane
    first

### 9. Customer Intelligence And CRM Context

- Current status: underinstalled
- Candidate substrates:
  - Shopify customer/order context
  - HubSpot remote MCP if the owner actually uses HubSpot
  - later CRM-specific substrate chosen from the real stack
- Host winner now:
  - no generic winner yet
- Why:
  - There is no evidence yet that HubSpot is the owner's current CRM.
  - Installing CRM substrate before confirming the actual system would be tool
    shopping.
- Complexity:
  - medium
- Breadth unlock:
  - medium to high if the stack is known
- Recommendation:
  - defer until the actual CRM stack is known; do not install generically

### 10. Follow-Ups, Reminders, Deadlines, And Open Loops

- Current status: underinstalled
- Candidate substrates:
  - OpenClaw workspace memory + hooks + heartbeat + standing orders + thin repo
    layer
  - Hermes memory / sessions / cron as comparison path
  - external task substrate when needed
  - Asana MCP if the owner is already an Asana user
  - Todoist API only as a later direct integration, since no current official
    MCP path was established from official docs reviewed here
- Host winner now:
  - OpenClaw
- Why:
  - This family touches the most broad operator prompts.
  - It can be broadened immediately on the active runtime without waiting for a
    new SaaS dependency.
  - Runtime-native memory/automation plus a thin repo layer is the highest
    leverage quick win.
- Complexity:
  - low to medium
- Breadth unlock:
  - very high
- Recommendation:
  - `P1` first install wave target

### 11. Reporting, Weekly Review, And Business Prioritization

- Current status: partial
- Candidate substrates:
  - existing Shopify + Gmail + Calendar + Docs + Sheets + finance-prep + future
    follow-up substrate
  - Notion MCP only if the owner's real review artifacts live there
- Host winner now:
  - OpenClaw
- Why:
  - Most base substrate already exists, but it is fragmented.
  - This family becomes much stronger after follow-up and strategy substrate are
    installed.
- Complexity:
  - medium
- Breadth unlock:
  - high
- Recommendation:
  - `P4` second-wave target; not first because it depends on the families above

### 12. Founder Strategy, Market Research, And Decision Support

- Current status: underinstalled as a deliberate family
- Candidate substrates:
  - OpenClaw `web_search`, `web_fetch`, `browser`
  - Hermes research/browser/web surface as comparison
  - later external research memory if needed
- Host winner now:
  - OpenClaw
- Why:
  - The active runtime already has the substrate installed.
  - The current gap is deliberate first-class exposure and shaping, not absence
    of raw capability.
- Complexity:
  - low
- Breadth unlock:
  - high
- Recommendation:
  - `P2` first install wave target

### 13. Personal Operating Support Around The Business

- Current status: underinstalled
- Candidate substrates:
  - calendar + follow-up substrate + memory
  - later external task system if the owner uses one
  - later broader personal workspace integration
- Host winner now:
  - no generic external winner yet
- Why:
  - The substrate overlaps heavily with follow-ups/tasks and calendar.
  - It should ride on that install wave rather than start as a separate system
    integration.
- Complexity:
  - medium
- Breadth unlock:
  - medium
- Recommendation:
  - defer as a dependent family behind follow-up/task substrate

### 14. Memory, Preferences, And Emergent Routines

- Current status: installed and real enough for the first proof
- Current best substrate:
  - OpenClaw workspace memory + repo-owned preference tools
  - Hermes as stronger fallback if OpenClaw persistence becomes a real blocker
- Host winner:
  - OpenClaw
- Complexity:
  - already installed
- Breadth unlock:
  - high, horizontal
- Recommendation:
  - keep improving through future packets; not the current install target

### 15. Later Bounded Actions

- Current status: intentionally deferred
- Current best substrate:
  - OpenClaw standing orders / approval gates / message surface
  - repo-owned authority policy later
- Host winner now:
  - undecided until action pressure returns
- Complexity:
  - high
- Breadth unlock:
  - high, but later
- Recommendation:
  - keep out of `WP-045`

## M1 Decision

The first install wave should not chase the heaviest missing systems.

It should install the highest-leverage missing capability families that:

- broaden the entrepreneur/operator surface substantially
- reuse substrate already partly present
- avoid premature heavy external integrations

### First install wave

1. `P1` follow-ups / tasks / reminders / open loops
   - winner: OpenClaw runtime-native memory + automation + thin repo layer
   - classification: quick win
2. `P2` founder strategy / market research / decision support
   - winner: OpenClaw runtime-native web/browser surface with first-class
     deliberate exposure
   - classification: quick win
3. `P3` supplier coordination
   - winner: OpenClaw, built on current Gmail/Calendar/Docs plus a supplier
     coordination layer
   - classification: quick win

### Second-wave candidates

4. `P4` business review / reporting
5. `P5` broader finance / accounting
6. `P6` personal operating support around the business

## Practical Consequences For M2

`M2` should not start with a new accounting stack, CRM stack, or personal-life
stack.

It should:

1. make follow-up/task substrate explicit and durable on the active owner runtime
2. expose research/market-awareness as a first-class entrepreneur lane
3. add supplier coordination memory/follow-up on top of the current Gmail and
   docs substrate

That is the highest-leverage coverage expansion from the current base.
