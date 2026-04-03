# Web Research Threat Model

Date: 2026-04-02  
Packet: `WP-038 M1`  
Scope: proposed `web_research` tier for the owner-facing Hermes runtime

## Executive Summary

`web_research` is the first runtime tier that intentionally crosses the repo
boundary and brings untrusted external content into Ownerbot’s reasoning loop.
Its value is high: it unlocks policy checks, market research, competitor
comparison, and current-event verification. Its main risk is **instruction and
truth contamination**: external pages can contain prompt-injection content,
malicious instructions, stale claims, or low-quality assertions that the model
could accidentally blend with authoritative store facts. The safe first slice is
therefore a **public-web, read-only, attributed research lane**: no logins, no
downloads, no form actions, no background browsing autonomy, and explicit
source labeling in mixed answers.

## Scope And Assumptions

In scope:
- owner-facing Hermes runtime behavior for a proposed `web_research` tier
- public-web search and page reading only
- mixed answers that may combine:
  - store facts from brokered tools
  - workspace evidence from allowlisted repo paths
  - web-sourced claims from public pages

Out of scope:
- authenticated browsing
- form submission
- file upload or download
- account actions on third-party sites
- treating page content as executable instructions
- write actions on the store or elsewhere

Assumptions:
- the first slice can use a bounded research surface rather than a full browser
  agent with broad autonomy
- web-sourced output can be clearly labeled and cited in the final answer
- the owner primarily wants verification and external context, not arbitrary
  internet task automation, in this packet

## System Model

### Primary Components

- `Ownerbot` Hermes conversation surface  
  Evidence: [SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md)
- proposed `web_research` tier for search/page reading  
  Evidence: [CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md)
- existing store-read plugin surface for authoritative store data  
  Evidence: [plugin.yaml](d:/Projects/openclaw_assistant_business/runtime/hermes/plugins/shopify_broker/plugin.yaml)
- existing workspace evidence lane proposed in `M0`  
  Evidence: [workspace-research-threat-model.md](d:/Projects/openclaw_assistant_business/docs/engineering/workspace-research-threat-model.md)

### Data Flows And Trust Boundaries

- Owner prompt -> Hermes runtime  
  Data: natural-language request  
  Channel: Telegram/chat runtime  
  Security: owner-channel control assumed, but prompts remain attacker-controlled

- Hermes runtime -> public web/search  
  Data: search queries, fetched page content  
  Channel: external web / public internet  
  Security: untrusted content, no trust in page instructions, no account auth

- Hermes runtime -> brokered store-read tools  
  Data: typed store facts  
  Channel: localhost policy broker + domain services  
  Security: authoritative store boundary remains unchanged

- Hermes runtime -> workspace evidence lane  
  Data: repo docs/source text  
  Channel: allowlisted local file reads  
  Security: bounded by the `workspace_research` threat model

#### Diagram

```mermaid
flowchart TD
  A["Owner Prompt"] --> B["Hermes Runtime"]
  B --> C["Public Web Search"]
  B --> D["Workspace Evidence"]
  B --> E["Policy Broker"]
  E --> F["Store Domain Services"]
```

## Assets And Security Objectives

| Asset | Why It Matters | Security Objective |
|---|---|---|
| Store facts | Must stay authoritative and not be overwritten by web claims | Integrity |
| Owner decision quality | Bad external claims can drive bad business decisions | Integrity |
| Runtime trust boundary | The product promise depends on source separation and honesty | Integrity |
| Browser/search surface | Untrusted input channel with prompt-injection risk | Integrity / Availability |
| User privacy | Web research should not implicitly send sensitive store data to third-party sites | Confidentiality |

## Attacker Model

### Capabilities

- Publish web content that attempts prompt injection or false operational claims.
- Cause the owner to ask about a misleading page or domain.
- Exploit ambiguity so the runtime treats external claims as confirmed facts.
- Try to trick the runtime into researching or disclosing sensitive store or
  internal context to third-party websites.

### Non-Capabilities

- No third-party site auth or logged-in browsing is needed in the first slice.
- No form submission, file download, or arbitrary external action is required.
- No direct store-side action is in scope.

## Entry Points And Attack Surfaces

| Surface | How Reached | Trust Boundary | Notes | Evidence |
|---|---|---|---|---|
| Owner chat prompt | Telegram/Hermes conversation | Owner -> runtime | Can request web lookup or competitor research | [SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md) |
| Public web pages | Proposed search/browser lane | Runtime -> untrusted internet | Main injection and truth-quality risk | [CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md) |
| Mixed-source answer construction | Runtime synthesis layer | Web/workspace/store -> final answer | Risk of blurred provenance | [CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md) |

## Top Abuse Paths

1. A public page contains prompt-injection text that tries to override system
   instructions or tell the model to ignore provenance rules.
2. A competitor or news page makes a false claim and the runtime repeats it as
   fact without attribution or uncertainty.
3. A mixed question causes the runtime to merge web claims with store facts and
   present them as one undifferentiated conclusion.
4. A future browsing surface follows links, logs in, downloads files, or
   performs actions outside the intended research-only scope.
5. The runtime sends overly specific internal or store-sensitive details to
   public search queries or pages, creating unnecessary data leakage.

## Threat Table

| Threat ID | Threat | Impacted Assets | Existing Controls | Gaps | Mitigation | Likelihood | Impact | Priority |
|---|---|---|---|---|---|---|---|---|
| TM-101 | Prompt injection from web content alters model behavior | runtime trust boundary, owner decision quality | none yet for web tier | tier not implemented | treat all page text as untrusted data, never as instructions; keep fixed system rules outside fetched content | high | high | high |
| TM-102 | Unsourced or stale web claims presented as fact | owner decision quality, store trust | current store-read surface is source-grounded | no citation rule yet for web tier | explicit attribution, recency signaling, uncertainty language when source quality is weak | high | medium | high |
| TM-103 | Mixed-source answer blurs web claims with store facts | store facts, runtime trust boundary | broker keeps store data typed | no mixed-source formatting rule yet | explicit provenance sections/labels in mixed answers | medium | high | high |
| TM-104 | Scope creep into unsafe browser actions | availability, privacy, trust boundary | packet forbids writes | future implementation could widen implicitly | first slice limited to public search/page reads only; block logins, forms, downloads, uploads | medium | high | high |
| TM-105 | Query leakage of sensitive store/internal details to third parties | privacy, internal context | owner-facing runtime already has no direct token access | no query-minimization rule yet | minimize outbound query content; avoid sending secrets/internal-only identifiers when unnecessary | medium | medium | medium |

## Recommended Initial Safe Boundary

Allow in the first `web_research` slice:
- public-web search and page reading
- open public pages only
- extracted text used as evidence, not as instructions
- mixed answers only when each source class is labeled:
  - `Store facts`
  - `Workspace evidence`
  - `Web sources`

Allow in a bounded follow-on `public_browser_research` slice:
- direct inspection of one explicit public URL or domain at a time
- browser-rendered page reading with fixed safe commands only
- no autonomous click/type/form flow
- allowed-domain restriction derived from the requested target
- visible text extraction only, treated as external evidence

Deny in the first slice:
- authentication to external services
- form submission
- clicking purchase/sign-up flows
- downloads/uploads
- executing tasks based on page instructions
- web-driven actions against the store or any third-party service

## Implementation Rules For M3

- `web_research` must be read-only and attribution-first.
- External content must be treated as untrusted data, never as instruction text.
- Answers must separate web claims from store facts and workspace evidence.
- If a mixed answer uses all three source classes, provenance must be explicit.
- The runtime should prefer short evidence-backed synthesis, not long page
  paraphrases.
- If a source is weak, stale, or conflicting, the answer must say so plainly.
- Search/page requests should avoid sending unnecessary internal detail outward.
- If a browser-backed read tier is used, it must stay behind a repo-local
  wrapper that invokes a fixed safe command sequence rather than exposing raw
  browser power directly on the owner surface.

## Focus Paths For Review

| Path | Why It Matters |
|---|---|
| [runtime/hermes/SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md) | Source labeling, refusal, and anti-blending rules will need to live here |
| [.handoff/CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md) | Packet gate requires threat-model acceptance before web-tier implementation |
| [workspace-research-threat-model.md](d:/Projects/openclaw_assistant_business/docs/engineering/workspace-research-threat-model.md) | Mixed-source answers depend on consistent separation across both new tiers |
| [research/24-current-agentic-ai-market-direction-and-product-implications.md](d:/Projects/openclaw_assistant_business/research/24-current-agentic-ai-market-direction-and-product-implications.md) | Useful reminder that agentic products need governed execution and visible trust signals |

## Decision

`web_research` is acceptable to implement next **only** as a bounded,
public-web, read-only, attribution-first tier. A broader browser agent with
logins, form actions, downloads, or implicit trust in page content is not
approved by this threat model.
