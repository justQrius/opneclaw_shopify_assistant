# Integration Layer Selection for Production

Date: 2026-03-05

## Executive Summary

The integration decision should be separated from the runtime decision. Even if OpenClaw stayed, the current business still should not rely on community plugin ecosystems as its main production trust boundary.

The recommended production integration stack is:

1. Direct official APIs and SDKs for core Shopify business actions
2. Official MCP servers only where they add clear value and can be brokered safely
3. Temporal for durable orchestration, retries, replay, and scheduled workflows
4. Optional internal automation tooling only for operations, not as the product core

This means the center of the product should not be OpenClaw plugins, generic automation SaaS clones, or community MCP examples. The center should be a controlled application layer that calls official vendor interfaces directly and uses orchestration where durability matters.

This still leaves agent-native integration technology very much in scope. MCP,
CLI-backed adapters, sandboxed execution, and browser automation all have a role.
The key is to place them at the correct trust boundary rather than letting them
become the uncontrolled center of the product.

## What Was Evaluated

Local repo workspace:

- `tmp/runtime-research/repos/integrations/temporal`
- `tmp/runtime-research/repos/integrations/node-red`
- `tmp/runtime-research/repos/integrations/kestra`
- `tmp/runtime-research/repos/integrations/n8n`
- `tmp/runtime-research/repos/integrations/windmill`
- `tmp/runtime-research/repos/integrations/composio`
- `tmp/runtime-research/repos/integrations/mcp-servers`
- `tmp/runtime-research/repos/integrations/github-mcp-server`
- `tmp/runtime-research/repos/integrations/notion-mcp-server`
- `tmp/runtime-research/repos/integrations/stripe-agent-toolkit`
- `tmp/runtime-research/repos/integrations/shop-chat-agent`
- `tmp/runtime-research/repos/integrations/reasonableai`

Evaluation criteria:

- Officialness and vendor trust
- Credential isolation
- Auditability and replay
- Suitability for core merchant workflows
- Self-hosting and operational fit
- Lock-in and licensing risk

## Integration Principles

The product should follow this hierarchy:

1. Direct official APIs for high-trust business flows
2. Official MCP for selected non-core tools or agent context access
3. Temporal for orchestration around those integrations
4. Internal ops tooling for support workflows only

That hierarchy matters because MCP is not, by itself, a security boundary. It is a protocol. Safety still depends on what server is exposed, what permissions exist, what approvals are required, and how credentials are scoped.

Source:

- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)

## Findings

### Shopify Core Integrations

For the core product capability, direct Shopify Admin API integration remains the correct choice. The product's main jobs include sync, alerts, daily briefings, and domain-specific analytics. Those are better served by direct GraphQL and webhook code than by routing through a generalized agent-facing protocol.

Implications:

- Keep the core Shopify integration as first-party application code
- Do not replace core Admin API calls with MCP
- Keep deterministic sync and alert logic outside the agent shell

Relevant sources:

- [Shopify storefront MCP docs](https://shopify.dev/docs/apps/build/storefront-mcp)
- [Shopify agents catalog for storefront MCP](https://shopify.dev/docs/agents/catalog/storefront-mcp)

### Official MCP

Official MCP is promising when the vendor owns the server or clearly supports the integration model. It is most useful for bounded tool access, contextual retrieval, and non-core workflows. It is not the right foundation for the product's primary merchant data plane.

The strongest examples found during this review are GitHub and Stripe.

GitHub:

- Official MCP support exists
- The trust model is clearer than community servers
- Suitable for engineering and support workflows, not merchant-core analytics

Stripe:

- Official MCP exists
- Strong fit for payment-adjacent support workflows
- Must be brokered with permission restriction and approval

Sources:

- [GitHub MCP server docs](https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp/use-the-github-mcp-server)
- [GitHub coding agent MCP docs](https://docs.github.com/en/copilot/concepts/agents/coding-agent/mcp-and-coding-agent)
- [Stripe MCP](https://docs.stripe.com/mcp)

### Community MCP Servers

The reference MCP server ecosystem is useful for experimentation and local enablement, but it is not a strong default production dependency for a high-trust merchant product. The protocol is valuable; the average community server quality and credential model are too inconsistent to sit at the center of the business.

Conclusion:

- Use community MCP servers cautiously
- Do not put them on the main production trust path

Source:

- [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers)

### Temporal

Temporal is the strongest orchestration layer for this product. It solves the durability problems that neither OpenClaw plugins nor ordinary request-response agent runtimes solve well: retries, replay, stateful workflows, scheduled jobs, compensations, and observability for business processes.

Good fits here:

- Merchant provisioning and onboarding
- Webhook-driven reconciliation
- Scheduled sync and daily briefing pipelines
- Retry-heavy vendor operations
- Human approval or escalation steps

Conclusion:

- Recommended orchestration backbone

Source:

- [Temporal docs](https://docs.temporal.io/)

### Node-RED and Kestra

Both are useful operational tools, especially for internal support and no-code or low-code flow visibility. Neither should be the product's core integration boundary. They are better positioned as internal tools than as the heart of the merchant assistant platform.

Conclusion:

- Optional internal ops tools
- Not recommended as the core integration architecture

Sources:

- [Node-RED](https://github.com/node-red/node-red)
- [Kestra](https://github.com/kestra-io/kestra)

### n8n, Windmill, Activepieces, Composio

These tools all solve real problems, but none should sit at the center of the core merchant product.

n8n and Activepieces:

- Strong for broad workflow automation
- Better suited to ops automation than to the main business trust boundary
- License posture and product shape make them poor choices as the product core

Windmill:

- Powerful internal platform
- AGPL makes it a poor fit if embedded deeply into a proprietary product backbone

Composio:

- Useful connector breadth
- Good acceleration layer for selected features
- Not strong enough as the central trust and control plane for core merchant actions

Sources:

- [n8n](https://github.com/n8n-io/n8n)
- [Windmill](https://github.com/windmill-labs/windmill)
- [Activepieces license](https://www.activepieces.com/docs/about/license)
- [Composio](https://github.com/ComposioHQ/composio)

### Shopify and ReasonableAI Experimental Repos

`shop-chat-agent` is useful evidence that Shopify is exploring agent experiences, but it is storefront and customer-facing in shape. It does not replace the merchant-side Admin API integration pattern this product needs.

`reasonableai` is useful as a signal, not as production substrate.

Sources:

- [Shopify shop-chat-agent](https://github.com/Shopify/shop-chat-agent)
- [Shopify reasonableai](https://github.com/Shopify/reasonableai)

## Recommended Integration Architecture

Recommended stack:

1. Direct Shopify Admin API and webhooks for core merchant data flows
2. Official vendor MCP only where clearly justified
3. A small integration broker that enforces allowlists, scoped credentials, approvals, and audit logging
4. Temporal for orchestration and scheduled execution

Minimum broker controls:

- Per-tool allowlists
- Per-tenant credential scoping
- Read-versus-write permission classes
- Approval requirements for sensitive actions
- Full audit logging
- Kill switch and revocation path

## Final Decision

The production integration layer should be direct official APIs first, official MCP second, and Temporal as the orchestration backbone. OpenClaw plugins, community MCP servers, and generic automation platforms should not be the main trust boundary for the core Shopify assistant product.
