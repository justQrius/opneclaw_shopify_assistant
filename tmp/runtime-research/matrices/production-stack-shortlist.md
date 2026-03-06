# Production Stack Shortlist

Date: 2026-03-05

## Runtime Shortlist

| Candidate | Role | Decision | Reason |
| --- | --- | --- | --- |
| OpenClaw | Current bridge runtime | Keep temporarily | Good beta harness, weak final trust boundary for hosted product |
| pi-mono | Lower-level reference | Borrow selectively | Useful TypeScript substrate ideas, not enough alone |
| PydanticAI | Primary target runtime | Recommend | Best fit for typed, domain-specific assistant service |
| LangGraph | Secondary target runtime | Backup option | Strong durable workflow model, more framework gravity |
| Semantic Kernel | Enterprise alternative | Conditional | Strong platform, heavier than needed |
| OpenAI Agents SDK | Provider-oriented SDK | Conditional | Clean SDK, less compelling than PydanticAI here |
| CoPaw | Assistant platform | Reject | Repeats assistant-shell shape, not the core solution |
| Hermes Agent | Assistant platform | Reject | Same mismatch as CoPaw for this product |

## Integration Shortlist

| Candidate | Role | Decision | Reason |
| --- | --- | --- | --- |
| Direct Shopify Admin API | Core merchant integration | Recommend | Highest trust and best domain control |
| Official vendor MCP | Selected tools only | Recommend selectively | Useful when official and brokered safely |
| Temporal | Orchestration backbone | Recommend | Best fit for durable workflows and replay |
| GitHub MCP | Official MCP example | Accept | Clear vendor support and bounded use cases |
| Stripe MCP | Official MCP example | Accept selectively | Good for payment-adjacent workflows with approval |
| Node-RED | Internal ops tooling | Optional | Good for ops, not product core |
| Kestra | Internal ops tooling | Optional | Good for ops, not product core |
| n8n | Automation platform | Reject as core | Product shape and trust boundary mismatch |
| Windmill | Internal platform | Reject as core | AGPL and wrong center of gravity |
| Composio | Connector breadth | Optional accelerator | Useful edge tool, not core trust boundary |
| Community MCP examples | Experimentation | Reject as core | Protocol useful, average server trust too weak |

## End-State Stack

- Control plane: custom application services
- Runtime: PydanticAI
- Workflow durability: Temporal
- Core integrations: direct official APIs
- Selected external tools: official MCP with broker policy
- Data: Postgres, Redis, object storage
