# Dual-Runtime Strategy and Capability Matrix

Date: 2026-04-03

Superseded note (2026-04-07):
The dual-runtime policy in this document (item 1: "Both OpenClaw and Hermes
should be implemented and maintained") has been superseded by D030: dual-runtime
parity is deferred indefinitely. The version tracking process (item 2), the
capability mapping (item 3), and the official integrations catalog (item 4)
remain useful as reference. The current direction is: pick one runtime, ship
the product, and only revisit runtime choice if it creates a material product
limitation. See research/51 for the full correction.

## Purpose

This document establishes:

1. ~~**Dual-runtime policy** — Both OpenClaw and Hermes should be implemented and maintained~~ **Superseded by D030**
2. **Version tracking process** — Always use latest versions with changelog analysis
3. **Capability mapping** — Which implementation method (plugin, skill, MCP, CLI) fits each use case
4. **Official integrations catalog** — What's available vs what needs to be built

## Why Dual-Runtime

### Strategic Rationale

The project's reference architecture (research/22) explicitly treats the runtime as **replaceable**.
The durable value lives in layers above: policy broker, domain packages, durable workflows, control plane.

Given this, maintaining both OpenClaw and Hermes runtimes is:

1. **Resilience** — If one runtime stagnates or diverges, we have a fallback
2. **Capability coverage** — Each runtime has different strengths
3. **Migration path** — We can test features on one before rolling to the other
4. **Market optionality** — We're not locked into one community or vendor

### Runtime Strengths

| Dimension | OpenClaw | Hermes |
|-----------|----------|--------|
| **Language** | TypeScript | Python |
| **Plugin API** | Mature, stable | Rapidly evolving |
| **Channels** | 39+ extensions | 15+ platforms, same core set |
| **MCP Support** | Native `mcporter` client | Native discovery + namespacing |
| **Security Model** | Mature, hardened | Newer, still evolving |
| **Community** | Established, slower | Growing fast, pre-1.0 churn |
| **Profiles** | Multi-tenant by design | New profiles feature (v0.6.0) |
| **Migration** | Baseline | `hermes claw migrate` from OpenClaw |

### Recommendation

- **OpenClaw**: Production baseline for the current Shopify-first vertical
- **Hermes**: Experimental track for broader capability exploration, Python domain packages

Both runtimes should be tracked, tested, and capable of running the same domain logic through the policy broker layer.

---

## Version Tracking Process

### Current Versions (2026-04-03)

| Runtime | Version | Last Updated | Notes |
|---------|---------|--------------|-------|
| OpenClaw | v2026.4.2 | Apr 2, 2026 | Breaking: plugin web fetch config migrated |
| Hermes | v0.6.0 | Mar 30, 2026 | Profiles, MCP server mode, Docker |

### Changelog Monitoring

**Weekly cadence:**

1. Check GitHub releases for OpenClaw and Hermes
2. Review `CHANGELOG.md` for breaking changes, security fixes, new capabilities
3. Assess impact on current implementation
4. Document relevant changes in this research doc

**Security-critical updates:**

- Hermes v0.5.0 removed compromised `litellm` dependency, pinned versions, added CVE scanning
- OpenClaw v2026.3.31 added fail-closed for dangerous-code findings, tar path traversal fix

These must be applied immediately when identified.

### Recent Notable Changes

#### Hermes v0.6.0 (Mar 30, 2026)

- **Profiles**: Isolated instances with separate configs/memory/skills — matches our multi-tenant need
- **MCP Server Mode**: Claude Desktop/Cursor/VS Code integration
- **Docker**: First-class container support
- **Security**: `litellm` removal, CVE fixes, supply chain CI scanning

#### OpenClaw v2026.3.31 (Mar 31, 2026)

- **Security**: Skills/Plugins install fails closed on dangerous-code findings
- **Security**: `trusted-proxy` rejects mixed shared-token configs
- **Capabilities**: MCP remote HTTP/SSE support, SearXNG web search

---

## Capability Mapping: Plugin vs Skill vs MCP vs CLI

### Decision Framework

For each new capability, choose the implementation method:

| Method | Use When | Pros | Cons |
|--------|----------|------|------|
| **Official MCP Server** | Available, trusted vendor | Standardized, maintained by vendor, cross-runtime | May not exist for niche needs |
| **Official Plugin/Skill** | Runtime-specific, tightly integrated | Native API access, performance | Runtime-specific, maintenance burden |
| **Custom Plugin** | Domain-specific, no official option | Full control, tailored | Full maintenance burden |
| **CLI Wrapper** | Existing CLI tool, bounded use | Leverage existing tools, security controls | Subprocess overhead, security surface |
| **API Integration** | No suitable tool, official API | Direct control | Full implementation, maintenance |

### Capability Matrix

| Capability | Method | Status | Notes |
|------------|--------|--------|-------|
| **Shopify Store Data** | Custom Plugin | ✅ Implemented | `shopify-assistant` plugin |
| **Stripe Payments** | Official MCP | ⚠️ Available | `stripe` MCP server exists |
| **Customer Support** | Custom Plugin | 🔴 Needed | Gorgias/Tidio integration |
| **Email Marketing** | Custom Plugin/MCP | 🔴 Needed | No official Klaviyo MCP |
| **Accounting** | Custom Plugin | 🔴 Needed | No official QuickBooks/Xero MCP |
| **Ads Management** | Custom Plugin | 🔴 Needed | No official Google/Meta Ads MCP |
| **Browser Automation** | CLI Wrapper | ✅ Implemented | `agent-browser` wrapper |
| **Web Search** | OpenClaw Built-in | ✅ Available | `web_search` skill |
| **Document Processing** | OpenClaw Built-in | ✅ Available | PDF processing |
| **Memory** | OpenClaw Built-in | ✅ Available | QMD/LanceDB backends |
| **Cron/Scheduling** | OpenClaw Built-in | ✅ Available | File-based scheduling |
| **Webhooks** | OpenClaw Built-in | ✅ Available | HMAC validation |

### Implementation Priority

**Tier 1: Use What Exists**

1. OpenClaw built-in capabilities (web search, memory, cron, webhooks)
2. Official MCP servers (Stripe, HubSpot, GitHub, Slack)
3. Official plugins/skills from trusted sources

**Tier 2: Wrap Official CLIs**

1. `agent-browser` for bounded browser automation (✅ implemented)
2. Stripe CLI for payment operations
3. Shopify CLI for store management

**Tier 3: Build Custom**

1. Shopify deep integration (✅ done — `shopify-assistant`)
2. Customer support (Gorgias, Tidio)
3. Email marketing (Klaviyo API)
4. Accounting (QuickBooks/Xero API)
5. Ads (Google/Meta API)

---

## Official Integrations Catalog

### Available Official MCP Servers

| Category | Server | Maintainer | Capabilities |
|----------|--------|------------|--------------|
| **Payments** | `stripe` | Stripe | Payments, customers, subscriptions |
| **Payments** | `stripe-remote` | Stripe | Remote Stripe operations |
| **Payments** | `razorpay` | Razorpay | Payment processing |
| **Payments** | `paypal` | PayPal | Online payments |
| **CRM** | `hubspot` | HubSpot | Marketing, sales, service |
| **Collaboration** | `slack` | Slack | Workspace integration |
| **Dev** | `github` | GitHub | Repository automation |
| **Dev** | `linear` | Linear | Issue tracking |
| **Project** | `monday` | Monday.com | Workflow management |
| **Browser** | `playwright` | Community | Browser automation |
| **Browser** | `firecrawl` | Firecrawl | Web scraping, search |
| **Browser** | `browserbase` | Browserbase | AI web automation |
| **Browser** | `puppeteer` | Community | Browser automation |

### NOT Available (Need Custom)

| Category | Need | Status |
|----------|------|--------|
| **E-commerce** | Shopify MCP | 🔴 No official server |
| **Email Marketing** | Klaviyo MCP | 🔴 No official server |
| **Accounting** | QuickBooks MCP | 🔴 No official server |
| **Accounting** | Xero MCP | 🔴 No official server |
| **Ads** | Google Ads MCP | 🔴 No official server |
| **Ads** | Meta Ads MCP | 🔴 No official server |
| **Fulfillment** | ShipStation MCP | 🔴 No official server |
| **Support** | Gorgias MCP | 🔴 No official server |

### Official Plugins/Skills (Runtime-Specific)

| Runtime | Capability | Status |
|---------|-----------|--------|
| OpenClaw | `web_search` | ✅ Built-in |
| OpenClaw | `web_fetch` | ✅ Built-in |
| OpenClaw | `memory` | ✅ Built-in (QMD/LanceDB) |
| OpenClaw | `cron` | ✅ Built-in |
| Hermes | `agent-browser` wrapper | ✅ Implemented in WP-038 |

---

## agent-browser Integration

### What It Is

- **Maintainer**: Vercel Labs
- **Repo**: [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser)
- **Version**: v0.24.0 (April 3, 2026)
- **Architecture**: Rust CLI, accessibility-tree snapshots, element refs (`@e1`, `@e2`)

### Why It's the Best Fit

| Alternative | Issue |
|-------------|-------|
| Playwright MCP | Powerful but weaker trust boundary by default |
| Browserbase/Stagehand | Remote browser, heavier operational footprint |
| Puppeteer MCP | Automation-first, not agent-optimized |

**agent-browser advantages:**

- Token-efficient element selection via accessibility tree
- Domain allowlists for bounded research
- Action policies for safe agent deployments
- Content boundaries to prevent prompt injection
- Session persistence and CDP mode

### Current Implementation (WP-038)

- Wrapped as `public_browser_research` tier in Hermes plugin
- Bounded to explicit public URL/domain inspection
- Allowed-domain restriction
- Fixed safe commands: `open`, `wait`, `get title`, `get url`, `get text body`, `close`
- No form/actions/auth
- Explicit source labeling

---

## Impact on Current Work

### WP-038 Implications

The current packet (Tiered Runtime Power) already implements:

- ✅ `workspace_research` bounded tier
- ✅ `web_research` bounded tier
- ✅ `public_browser_research` via agent-browser CLI wrapper

What's still needed:

- 🔴 Write-path authority (WP-039)
- 🔴 Multi-system integration (Stripe, Klaviyo, etc.)
- 🔴 Proactive workflows

### Future Packet Guidance

When planning future capabilities:

1. **Check official MCP first** — Is there an official server?
2. **Check official plugin/skill** — Does the runtime have built-in support?
3. **Check CLI wrapping** — Is there a trusted CLI we can wrap?
4. **Build custom last** — Only when no other option

### Version Tracking in Packets

Every packet should:

1. Specify runtime versions tested against
2. Note any breaking changes from recent releases
3. Document security-relevant updates
4. Plan for version upgrades in deployment

---

## Recommended Updates

### 1. Add Dual-Runtime Testing

- Maintain OpenClaw and Hermes test environments
- Run critical paths on both runtimes before release
- Document runtime-specific quirks

### 2. Weekly Changelog Review

- Add to project cadence: Check OpenClaw/Hermes releases weekly
- Security-critical: Apply immediately
- Document changes in `research/38` updates

### 3. Capability Matrix in Packets

- Each new capability packet should specify implementation method
- Justify why plugin vs MCP vs CLI
- Link to official sources

### 4. Official Integration Registry

- Maintain catalog of available official MCP servers
- Track which platforms still need custom integration
- Update as ecosystem evolves

---

## Sources

- [Hermes Agent Releases](https://github.com/NousResearch/hermes-agent/releases)
- [OpenClaw GitHub](https://github.com/openclaw/openclaw)
- [OpenClaw Releases](https://github.com/openclaw/openclaw/releases)
- [agent-browser GitHub](https://github.com/vercel-labs/agent-browser)
- [MCP Server Catalog](https://github.com/modelcontextprotocol)
- [Anthropic MCP Servers](https://github.com/anthropics/anthropic-cookbook/tree/main/mcp)

---

## Related Documents

- [33 — Hermes Agent Runtime Evaluation](./33-hermes-agent-runtime-evaluation.md)
- [35 — Composite Runtime Architecture](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [36 — Browser Tier Options](./36-browser-tier-options-for-hermes-and-openclaw.md)
- [37 — Production Agentic Commerce Reality Check](./37-production-agentic-commerce-reality-check.md)
- [11 — Integration Strategy](./11-integration-strategy.md)