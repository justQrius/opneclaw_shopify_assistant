# Generative UI Architecture and Channel Surface

Date: 2026-04-07

## Purpose

This note maps the generative UI landscape to our product surface architecture
(research/52) and answers a critical question: **how does the operator render
rich, dynamic UI inside the channel where the merchant lives?**

The answer turns out to be simpler than expected because OpenClaw already ships
two production-grade generative UI systems. The gap is not in building a
rendering engine — it is in connecting that engine to the Telegram Mini App
surface.

Read alongside:
- [52 — Product Surface Architecture](./52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md)
- [51 — Operator Package Architecture](./51-operator-package-architecture-and-custom-code-correction.md)

## What Is Generative UI?

Generative UI means the AI agent dynamically produces interface components at
runtime, rather than returning plain text. The agent decides *what to show*,
*how to structure it*, and *when to show it* — within guardrails the developer
defines.

Three patterns exist across the ecosystem:

### Pattern A: Static/Controlled Generative UI

Developer pre-builds specific components. The agent decides *when* to show them
and *what data* to pass. The agent never invents UI — it selects from a
catalog.

- **CopilotKit**: `useFrontendTool` registers a tool name + handler + renderer.
  Agent calls the tool, handler executes, renderer shows the result.
- **Vercel AI SDK**: Tools return structured data. Matching React components
  render the data through three states: `input-available` → `output-available`
  → `output-error`.
- **Security**: Strongest pattern. Agent can only compose approved components.

### Pattern B: Declarative Generative UI

Agent returns structured UI specifications (JSON/JSONL) describing components
from a curated catalog. The frontend renders the specification with its own
styling and layout rules.

- **A2UI (Google)**: Agent generates JSONL payloads with `surfaceUpdate`,
  `dataModelUpdate`, and `beginRendering` envelopes. Client renders using a
  curated component catalog (Card, List, Form, etc.).
- **LangChain json-render**: Agent produces a flat JSON spec with ID references.
  Client-side renderer maps component types to platform-native rendering.
- **CopilotKit v2**: Supports A2UI as a second pattern alongside static.
- **Security**: Agent composes from a catalog, not arbitrary code. Rendering is
  sandboxed to approved component types with validated props.

### Pattern C: Open-Ended Generative UI

Agent returns complete HTML/JS/iframe content. The frontend acts as a container.
Maximum flexibility, maximum risk.

- **CopilotKit MCP Apps**: Agent generates raw HTML/SVG/Canvas, rendered in a
  sandboxed iframe.
- **OpenClaw Canvas**: Agent can present any URL, execute arbitrary JavaScript,
  and take screenshots via `canvas.eval`.
- **Security**: Weakest pattern. Requires careful sandboxing. Hard to style
  consistently and port across platforms.

## OpenClaw's Existing Generative UI Systems

OpenClaw already ships two complementary generative UI systems. This is not
theoretical — it is production code on macOS, iOS, and Android.

### System 1: Canvas (Open-Ended HTML/WebView)

The Canvas system gives the agent a full WebView for arbitrary content.

**Agent API (5 actions):**

| Action | Purpose |
|--------|---------|
| `canvas.present` | Show canvas with optional target URL |
| `canvas.hide` | Hide the canvas |
| `canvas.navigate` | Navigate to a new URL |
| `canvas.eval` | Execute arbitrary JavaScript in the canvas |
| `canvas.snapshot` | Capture a screenshot of the canvas |

**Architecture:** A local HTTP server (`canvasHost`) serves static files from
`~/clawd/canvas/`. A Node Bridge (TCP) communicates canvas URLs to connected
node apps. Node apps render content in native WebViews (`WKWebView` on macOS/iOS,
Android WebView on Android).

**Bidirectional:** Deep links from the UI back to the agent:
```
window.location.href = "openclaw://agent?message=Review%20this%20design";
```

Source: `skills/canvas/SKILL.md`

### System 2: A2UI (Declarative Component Catalog)

A2UI is Google's open-source Agent-to-User Interface protocol. OpenClaw has
fully integrated it. The agent generates JSONL payloads describing UI components,
and the client renders them using a curated catalog.

**A2UI Protocol (v0.8 — currently supported):**

| Envelope | Purpose |
|----------|---------|
| `surfaceUpdate` | Send a flat list of components with IDs |
| `beginRendering` | Signal the client to start rendering with a root component |
| `dataModelUpdate` | Update data bindings in the UI |
| `deleteSurface` | Remove a surface |

**A2UI Component Catalog (what the agent can generate):**

| Category | Components |
|----------|-----------|
| Layout | Column, Row, Surface |
| Content | Text (h1-h5, caption, body), Image (icon/avatar/feature), Icon, Divider |
| Input | Button, CheckBox, TextField, DateTimeInput, Slider, MultipleChoice |
| Containers | Card, Tabs, Modal, List |
| Media | Audio, Video |

**How the agent pushes A2UI:**

```
canvas.a2ui.pushJSONL  →  gateway  →  canvas host  →  openclaw-a2ui-host LitElement  →  rendered UI
```

**Security model:** A2UI is explicitly a declarative data format, not executable
code. The agent can only compose components from the approved catalog. No
arbitrary code execution from the agent's UI payload.

**Bidirectional:** User interactions in A2UI components flow back to the agent
via native bridges:
- iOS: `window.webkit.messageHandlers.openclawCanvasA2UIAction.postMessage(...)`
- Android: `window.openclawCanvasA2UIAction.postMessage(...)`

Source: `vendor/a2ui/`, `src/canvas-host/a2ui.ts`,
`apps/shared/OpenClawKit/Tools/CanvasA2UI/bootstrap.js`

### Key Insight: We Don't Need to Build a Rendering Engine

The rendering engine already exists. A2UI's Lit-based renderer runs in any
browser environment — including a Telegram Mini App WebView. The agent
pushes declarative JSONL payloads, and the client renders them from the
catalog.

The gap is not in building generative UI. The gap is in connecting OpenClaw's
existing A2UI/Canvas systems to the Telegram Mini App surface so the merchant
sees rich, dynamic UI inline in their conversation.

## How Generative UI Maps to Telegram Mini Apps

Telegram Mini Apps are full HTML/CSS/JS WebViews embedded in the chat. This
means both OpenClaw generative UI systems can run inside a Mini App:

### A2UI in a Mini App

```
┌──────────────────────────────────────────────────┐
│  TELEGRAM MINI APP (WebView)                     │
│                                                   │
│  ┌──────────────────────────────────────────────┐│
│  │  openclaw-a2ui-host LitElement               ││
│  │                                              ││
│  │  Agent pushes:                               ││
│  │    surfaceUpdate → Card, List, TextField...   ││
│  │    dataModelUpdate → Live data bindings       ││
│  │    beginRendering → Show the UI               ││
│  │                                              ││
│  │  User interacts:                             ││
│  │    Button click → A2UI action → agent        ││
│  │    TextField input → data model → agent       ││
│  │    Approval flow → callback → agent          ││
│  └──────────────────────────────────────────────┘│
│                                                   │
└──────────────────────────────────────────────────┘
         │                           ▲
         │  A2UI JSONL payloads       │  User action callbacks
         ▼                           │
┌──────────────────────────────────────────────────┐
│  OPENCLAW GATEWAY                                │
│  canvas.a2ui.pushJSONL                           │
│  canvas.a2ui.reset                               │
└──────────────────────────────────────────────────┘
```

This works because:
1. Mini Apps are full WebViews — A2UI's Lit renderer runs natively
2. The agent already pushes A2UI JSONL via the canvas tool
3. User interactions can flow back via `Telegram.WebApp.sendData()` or the
   OpenClaw native bridge
4. The A2UI component catalog (Card, List, Button, TextField, etc.) covers
   the rich interactions our product needs

### Canvas (Open-Ended) in a Mini App

For cases where the agent needs to render arbitrary content (custom dashboards,
embedded charts, third-party embeds), the Canvas system can present any URL
inside the Mini App WebView:

```
┌──────────────────────────────────────────────────┐
│  TELEGRAM MINI APP (WebView)                     │
│                                                   │
│  ┌──────────────────────────────────────────────┐│
│  │  Canvas WebView                               ││
│  │  canvas.present(url) → load URL               ││
│  │  canvas.eval(js) → dynamic DOM manipulation    ││
│  │  canvas.snapshot() → screenshot for agent      ││
│  └──────────────────────────────────────────────┘│
│                                                   │
└──────────────────────────────────────────────────┘
```

### Which Pattern For Our Product?

Our operator surface should use both patterns strategically:

| Use Case | Pattern | Why |
|----------|---------|-----|
| Morning brief card | A2UI (declarative) | Standardized, secure, fast |
| Store status dashboard | A2UI (declarative) | Catalog components cover this |
| Approval flow (approve/reject/modify) | A2UI (declarative) | Button callbacks, structured |
| Review packet with drill-down | A2UI (declarative) | Card + List + Tabs composition |
| Custom financial chart | Canvas (open-ended) | Arbitrary visualization |
| Third-party embed (Stripe checkout) | Canvas (open-ended) | Needs full webview |
| Product image gallery | A2UI (declarative) | Image + List composition |

**Default to A2UI. Use Canvas only when the A2UI catalog cannot express
the UI the operator needs.** A2UI's security model (catalog-only, no arbitrary
code) is a feature, not a limitation, for a merchant-facing product.

## Generative UI in the System Prompt

The system prompt should instruct the operator to use generative UI for rich
interactions instead of plain text. This is not an afterthought — it is core
product behavior.

**System prompt instruction pattern:**

```
When presenting information that benefits from visual structure, use A2UI
surfaces instead of plain text. Prefer:
- A Card for summaries, status updates, and alerts
- A List for ordered items, order line items, and inventory lists
- A Button for approval actions and quick responses
- A TextField for structured input requests
- Tabs for multi-section views

Only use Canvas for visualizations and embeds that cannot be expressed in
the A2UI catalog.
```

This maps directly to the "human-like operator experience" doctrine (research/52):
the operator should show the merchant a dashboard card, not a wall of text.

## Comparison With Other Frameworks

| Framework | Pattern | Rendering | Streaming | Cross-Platform | Fit For Mini App |
|-----------|---------|-----------|-----------|----------------|-----------------|
| **OpenClaw A2UI** | Declarative catalog | Lit web components | JSONL push | macOS, iOS, Android, any WebView | Direct fit |
| **OpenClaw Canvas** | Open-ended | Full WebView | URL/JS push | macOS, iOS, Android, any WebView | Direct fit |
| **CopilotKit** | All three | React-first, AG-UI protocol | SSE events | React only (v2 core agnostic) | Needs adapter |
| **Vercel AI SDK** | Static (tool-render) | React components | Tool lifecycle states | React only | Needs adapter |
| **LangChain** | Declarative (json-render) | React, Vue, Svelte, Angular | Progressive | Multi-framework | Needs adapter |

OpenClaw's built-in systems are the strongest fit because they already run in
WebView environments and have bidirectional communication. No adapter layer
is needed — only a Telegram Mini App host that loads the A2UI renderer.

## Implications For WP-047

### M0 (Merchant-Zero Flow) — Now Includes Generative UI

The merchant-zero flow must prove that the operator can render rich UI inline
in Telegram, not just send text. The first live experience should include:

1. A morning brief rendered as an A2UI Card (not plain text)
2. An approval flow rendered as A2UI Buttons (not "reply YES or NO")
3. A store status rendered as an A2UI List with drill-down (not a text dump)

This means M0 needs:
- A Telegram Mini App that loads the A2UI renderer
- A bridge between the OpenClaw gateway's `canvas.a2ui.pushJSONL` and the
  Mini App WebView
- A bridge from Mini App user interactions back to the OpenClaw agent

### System Prompt (M1) — Must Include Generative UI Instructions

The system prompt must instruct the operator to prefer A2UI surfaces over
plain text for structured information. This is part of the "human-like operator"
doctrine — a business partner shows you a dashboard, they don't paste a table.

### Pack Interface (M3) — A2UI Is the Default Rendering Path

Packs should define their UI vocabulary. The Shopify pack might define
product cards, order lists, and inventory alerts. The Google Workspace pack
might define calendar events, email summaries, and meeting prep cards.
The A2UI catalog already has the building blocks.

## Relation To Research 51 And 52

- **51** answered: "what should we build with?" — configured agent + MCP, not
  custom tools
- **52** answered: "what does the merchant experience, on which surface?" —
  channel IS the product, Telegram primary, merchant-zero flow first
- **This doc (53)** answers: "how does the operator render rich UI in the
  channel?" — A2UI (declarative catalog) for standard interactions, Canvas
  (open-ended) for arbitrary visualizations, both already built into OpenClaw

Together they define:
- The implementation model (51: configured agent, not custom code)
- The product surface (52: channel IS the product, Telegram Mini App)
- The rendering engine (53: A2UI + Canvas, already in OpenClaw)
- The merchant experience (52: merchant-zero flow, human-like operator)

## Closing

We do not need to build a generative UI engine. OpenClaw already has one.
A2UI provides declarative, catalog-based rendering with strong security
properties. Canvas provides open-ended rendering for arbitrary content.

The implementation gap is narrow: connect OpenClaw's existing A2UI/Canvas
systems to the Telegram Mini App surface. The Mini App is a WebView — the
A2UI Lit renderer runs in it directly. The agent already pushes A2UI JSONL
payloads via the canvas tool.

The system prompt must instruct the operator to use A2UI surfaces for
structured information instead of plain text. This is the mechanism that
makes "the channel IS the product" technically real: the operator doesn't
just send text — it renders dashboards, approval flows, and review packets
inline in the conversation.

Generative UI is not a feature we add later. It is the primary interaction
model for the merchant-zero experience.