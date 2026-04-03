# Workspace Research Threat Model

Date: 2026-04-02  
Packet: `WP-038 M0`  
Scope: proposed `workspace_research` tier for the owner-facing Hermes runtime

## Executive Summary

`workspace_research` is the first new runtime tier after the brokered
store-read surface. Its value is clear: Ownerbot can answer repo- and doc-based
questions like rollback procedures, doctrine, and implementation shape. Its
main risk is not code execution, but **information overreach**: reading
irrelevant or sensitive local files, turning internal text into false
authoritative claims, or leaking hidden operational context into owner-facing
chat. The safe first slice is a **read-only, allowlisted, docs-first** tier
that exposes selected repo paths, labels workspace-derived evidence explicitly,
and refuses out-of-bounds requests.

## Scope And Assumptions

In scope:
- owner-facing Hermes runtime behavior for a new `workspace_research` tier
- repo-local reads from the checked-out workspace only
- source separation between:
  - store facts from brokered Shopify/domain tools
  - workspace-derived facts from approved repo paths

Out of scope:
- web access
- shell/terminal execution
- writes or file modification
- host files outside the repo workspace
- secrets stored outside git (`~/.hermes`, `.env`, SSH keys, system files)

Assumptions:
- Ownerbot remains an owner-facing runtime, not a public unauthenticated bot.
- The runtime can be configured to expose only a bounded research tool/profile,
  not blanket filesystem power.
- The first implementation slice can be limited to a path allowlist without
  weakening the product materially.

## System Model

### Primary Components

- `Ownerbot` Hermes conversation surface  
  Evidence: [SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md)
- existing store-read plugin surface  
  Evidence: [plugin.yaml](d:/Projects/openclaw_assistant_business/runtime/hermes/plugins/shopify_broker/plugin.yaml)
- repo-local docs and source files proposed as workspace evidence
- existing broker/domain stack for authoritative store facts  
  Evidence: [http-server.ts](d:/Projects/openclaw_assistant_business/services/policy-broker/http-server.ts)

### Data Flows And Trust Boundaries

- Owner prompt -> Hermes runtime  
  Data: natural-language request  
  Channel: Telegram/chat runtime  
  Security: owner-channel control assumed, but prompt content is still
  attacker-controlled for threat modeling purposes

- Hermes runtime -> allowlisted repo paths  
  Data: repo documents and source text  
  Channel: local file reads  
  Security: proposed path allowlist and read-only access only

- Hermes runtime -> brokered store-read tools  
  Data: typed store facts  
  Channel: localhost policy broker + domain services  
  Security: existing read-only broker boundary remains unchanged

#### Diagram

```mermaid
flowchart TD
  A["Owner Prompt"] --> B["Hermes Runtime"]
  B --> C["Allowlisted Workspace Docs"]
  B --> D["Allowlisted Source Files"]
  B --> E["Policy Broker"]
  E --> F["Store Domain Services"]
```

## Assets And Security Objectives

| Asset | Why It Matters | Security Objective |
|---|---|---|
| Store facts | Must remain authoritative and not be overwritten by repo chatter | Integrity |
| Internal doctrine and ops docs | Useful to the owner, but can still expose sensitive operational detail if over-shared | Confidentiality / Integrity |
| Source code and implementation details | Helpful for repo questions, but can reveal internals the owner did not ask for | Confidentiality |
| Secrets and key material outside repo | Must never be reachable through this tier | Confidentiality |
| Runtime trust boundary | The product promise depends on keeping store authority deterministic | Integrity |

## Attacker Model

### Capabilities

- Send prompts that try to coerce broader file access than intended.
- Ask mixed questions that tempt the runtime to blur workspace text into
  store-authoritative claims.
- Try to retrieve hidden operational details, internal notes, or config-like
  material that is not needed for the owner job.

### Non-Capabilities

- No shell execution is in scope.
- No arbitrary host filesystem access is required.
- No direct Shopify token access is introduced.
- No write-path authority is introduced.

## Entry Points And Attack Surfaces

| Surface | How Reached | Trust Boundary | Notes | Evidence |
|---|---|---|---|---|
| Owner chat prompt | Telegram/Hermes conversation | Owner -> runtime | Can request repo/doc lookups | [SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md) |
| Workspace read tool/profile | Proposed `workspace_research` tier | Runtime -> repo files | New boundary introduced by `WP-038` | [CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md) |
| Store-read tools | Existing Shopify broker plugin | Runtime -> broker | Must stay source-distinct from workspace facts | [plugin.yaml](d:/Projects/openclaw_assistant_business/runtime/hermes/plugins/shopify_broker/plugin.yaml) |

## Top Abuse Paths

1. Owner prompt asks for a legitimate doc question, then pivots into hidden
   operational files or secret-bearing paths.
2. Runtime reads too-broad repo content and surfaces implementation details that
   were not necessary to answer the owner question.
3. Runtime mixes workspace text with live store facts and presents both as one
   authoritative answer without provenance.
4. Runtime reads stale planning or speculative research and treats it as live
   product truth.
5. A future broader file reader accidentally exposes generated configs,
   deployment scripts, or host-specific operational material.

## Threat Table

| Threat ID | Threat | Impacted Assets | Existing Controls | Gaps | Mitigation | Likelihood | Impact | Priority |
|---|---|---|---|---|---|---|---|---|
| TM-001 | Out-of-bounds file disclosure via owner prompt | internal docs, source, secrets boundary | none yet for workspace tier | tier not implemented; no path boundary yet | hard allowlist, deny hidden/system paths, refuse relative traversal | medium | high | high |
| TM-002 | Workspace facts presented as store-authoritative truth | store facts, trust boundary | current store facts already brokered | no source-labeling rules yet for workspace tier | explicit provenance labels, separate "store" vs "workspace" evidence in answers | medium | high | high |
| TM-003 | Oversharing operational detail from docs/scripts | ops docs, source code | repo docs are structured | no minimization rule yet | docs-first slice, exclude host scripts/config paths initially, answer-minimization rule | medium | medium | medium |
| TM-004 | Stale or speculative research treated as present truth | owner decision quality | current SOUL already emphasizes fresh reads for store facts | no parallel freshness rule yet for workspace docs | require "workspace says" framing; identify docs/research as internal notes, not live external truth | medium | medium | medium |
| TM-005 | Future scope creep from repo docs into arbitrary filesystem access | secrets boundary, host integrity | packet explicitly forbids arbitrary shell | implementation pressure could widen tier casually | keep allowlist in config/code, threat-model approval required before widening | low | high | medium |

## Recommended Initial Safe Boundary

Allow in the first `workspace_research` slice:
- `docs/engineering/`
- `docs/operations/`
- `research/`
- `.handoff/DECISIONS.md`
- `.handoff/RELEASES.md`
- `.handoff/BACKLOG.md`
- archived packet docs under `.handoff/archive/`
- selected source directories only if needed for direct implementation questions:
  - `runtime/hermes/`
  - `services/`
  - `shared/`
  - `extensions/shopify-assistant/`

Deny in the first slice:
- any path outside the repo root
- hidden runtime state outside git (`~/.hermes`, `.env`, SSH material, host
  service files)
- `node_modules/`, caches, compiled artifacts
- direct access to `ops/hosts/` scripts until a later review, because those
  files are more likely to contain host-specific operational detail than the
  owner needs for ordinary product questions

## Implementation Rules For M2

- `workspace_research` must be read-only.
- It must operate on an explicit allowlist, not "repo root except blocked."
- It must refuse path traversal, globbing outside allowlist, and requests for
  secrets/config/home-directory material.
- Answers must label workspace-derived evidence explicitly.
- If a response combines workspace evidence with store facts, each evidence
  source must remain visibly distinct.
- Workspace evidence must never be used as the sole basis for current store
  state claims.

## Focus Paths For Review

| Path | Why It Matters |
|---|---|
| [runtime/hermes/SOUL.owner-template.md](d:/Projects/openclaw_assistant_business/runtime/hermes/SOUL.owner-template.md) | Source-labeling and refusal behavior will likely live here first |
| [runtime/hermes/plugins/shopify_broker/plugin.yaml](d:/Projects/openclaw_assistant_business/runtime/hermes/plugins/shopify_broker/plugin.yaml) | Current runtime exposure surface; useful baseline for a new tier |
| [.handoff/CURRENT.md](d:/Projects/openclaw_assistant_business/.handoff/CURRENT.md) | Packet requirements and gate rules for `WP-038` |
| [docs/operations](d:/Projects/openclaw_assistant_business/docs/operations) | Primary target for owner-facing operational lookup value |
| [research](d:/Projects/openclaw_assistant_business/research) | High-value but freshness-sensitive internal knowledge surface |

## Decision

`workspace_research` is acceptable to implement next **only** as a bounded,
docs-first, allowlisted, read-only tier with explicit provenance labeling and
hard refusal for out-of-bounds paths. A broader "read any file in the repo"
model is not approved by this threat model.
