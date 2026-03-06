# Runtime Selection for Production

Date: 2026-03-05

## Executive Summary

OpenClaw is good enough for prototyping and beta learning, but it is not the best long-term production runtime for a Shopify-focused assistant business. Its trust model assumes one trusted operator and trusted plugins, and its product surface is broader than what this business needs.

The recommended production direction is:

1. Extract the Shopify assistant logic into a framework-agnostic core.
2. Use PydanticAI as the primary production agent runtime.
3. Use Temporal for durable workflows, retries, replay, and long-running jobs.
4. Keep OpenClaw only as a short-term bridge while the production stack is built.

LangGraph is the strongest alternative if graph-style orchestration becomes central. Semantic Kernel is a credible enterprise runner-up, but it is heavier and less aligned with the current product shape. CoPaw and Hermes Agent are not recommended replacements for OpenClaw because they repeat the same broad personal-assistant pattern rather than solving the domain-specific runtime problem.

This does **not** mean de-emphasizing agent-native technology. It means keeping
agent-native runtimes, tools, and patterns at the product surface while avoiding
placing the wrong runtime abstraction at the core trust boundary.

## What Was Evaluated

Local repo workspace:

- `tmp/runtime-research/repos/runtimes/openclaw`
- `tmp/runtime-research/repos/runtimes/pi-mono`
- `tmp/runtime-research/repos/runtimes/CoPaw`
- `tmp/runtime-research/repos/runtimes/hermes-agent`
- `tmp/runtime-research/repos/runtimes/semantic-kernel`
- `tmp/runtime-research/repos/runtimes/langgraph`
- `tmp/runtime-research/repos/runtimes/pydantic-ai`
- `tmp/runtime-research/repos/runtimes/openai-agents-python`
- `tmp/runtime-research/repos/runtimes/crewAI`
- `tmp/runtime-research/repos/runtimes/mastra`

Evaluation criteria:

- Security model and trust boundaries
- Production deployment fit
- Integration model and maintainability
- Runtime surface area versus product needs
- Durability and workflow support
- Portability of the current Shopify code
- Long-term ownership cost

## Findings

### OpenClaw

OpenClaw remains useful for self-hosted operator workflows and as a live harness for the current plugin. It is not the strongest foundation for a hosted merchant product. The main issue is not that OpenClaw is "bad"; the issue is that its model is optimized for a trusted local operator using trusted tools, while this product needs tighter control over execution, tenancy, approval, and integration boundaries.

Implications:

- It is acceptable for beta deployments with strict isolation.
- It is not the preferred final runtime for a multi-tenant or semi-managed production service.
- The current Shopify plugin should be treated as a portable capability layer, not as proof that OpenClaw must remain the permanent shell.

Sources:

- [OpenClaw README](https://github.com/badlogic/openclaw)
- [OpenClaw SECURITY](https://github.com/badlogic/openclaw/blob/main/SECURITY.md)

### pi-mono

`pi-mono` is important because it shows the lower-level substrate behind OpenClaw. It is thinner, less product-shaped, and more reusable. That makes it a useful reference and possible source of patterns or selected components if a TypeScript-first custom runtime is desired.

It is still not enough by itself to settle the production problem. It does not replace the need for a durable workflow layer, a stronger control plane, or an opinionated production integration boundary.

Conclusion:

- Good reference and possible source of borrowed components
- Not the recommended end-state runtime on its own

Source:

- [pi-mono](https://github.com/badlogic/pi-mono)

### CoPaw and Hermes Agent

These projects are interesting, but they do not materially improve the core production decision. Both are closer to broad assistant platforms than to a narrow, durable, domain-first execution runtime. Replacing OpenClaw with one of them would mostly trade one assistant shell for another.

Conclusion:

- Not recommended as primary production replacements

Sources:

- [CoPaw](https://github.com/agentscope-ai/CoPaw)
- [Hermes Agent](https://github.com/NousResearch/hermes-agent)

### LangGraph

LangGraph is a strong production candidate. Its durable execution model, stateful workflows, and graph-oriented design fit complex agent workflows well. If the product evolves toward deeper agent planning, branching, and human approval steps, LangGraph is a serious option.

Tradeoffs:

- Strong workflow model
- Good durability story
- More framework gravity than needed for the current deterministic Shopify assistant
- Tighter coupling to the LangChain ecosystem than this project currently needs

Conclusion:

- Strong second-place runtime choice

Sources:

- [LangGraph Overview](https://docs.langchain.com/oss/python/langgraph/overview)
- [LangGraph Durable Execution](https://docs.langchain.com/oss/python/langgraph/durable-execution)

### PydanticAI

PydanticAI is the best fit for the current business problem. The project needs a typed, controllable agent layer around a largely deterministic Shopify core, not a general consumer assistant shell. PydanticAI matches that well because it is oriented around Python application logic, structured schemas, tool control, and durable execution.

Why it fits:

- Typed tool and model boundaries
- Cleaner fit for a domain-specific assistant service
- Good support for MCP without forcing MCP to be the center of the product
- Durable execution model that pairs well with Temporal
- Lower product baggage than OpenClaw, CoPaw, or Hermes Agent

Conclusion:

- Recommended primary production runtime

Sources:

- [PydanticAI Durable Execution](https://ai.pydantic.dev/durable_execution/overview/)
- [PydanticAI MCP Overview](https://ai.pydantic.dev/mcp/overview/)
- [pydantic-ai](https://github.com/pydantic/pydantic-ai)

### Semantic Kernel

Semantic Kernel is credible for enterprise-grade agent applications. It has a strong orchestration story and broad language support. The downside is that it is heavier, broader, and more Microsoft-shaped than necessary for this product.

Conclusion:

- Viable enterprise alternative
- Not the first recommendation for this repo

Sources:

- [Semantic Kernel](https://github.com/microsoft/semantic-kernel)

### OpenAI Agents SDK

The OpenAI Agents SDK is clean and improving quickly. It becomes more attractive when used with LiteLLM or multiple providers rather than as an OpenAI-only stack. Even then, it is still less compelling for this product than PydanticAI because the project needs a broader application-runtime posture, not just a provider-centered agent SDK.

Conclusion:

- Reasonable secondary option
- Not the top recommendation

Sources:

- [OpenAI Agents Models](https://openai.github.io/openai-agents-python/models/)
- [OpenAI Agents LiteLLM](https://openai.github.io/openai-agents-python/models/litellm/)
- [openai-agents-python](https://github.com/openai/openai-agents-python)

## Runtime Decision

Recommended ranking:

1. PydanticAI plus Temporal
2. LangGraph plus Temporal
3. Semantic Kernel if enterprise ecosystem alignment becomes decisive
4. OpenClaw as a short-term bridge only

Not recommended:

- Swapping OpenClaw for CoPaw or Hermes Agent
- Treating `pi-mono` as a complete production answer by itself
- Building the long-term product around general assistant-shell software when the actual need is a Shopify-specific assistant platform

## What This Means for This Repo

The current Shopify plugin should be treated as an extraction target. The business logic is more valuable than the OpenClaw runtime coupling.

Practical direction:

1. Stop deepening OpenClaw-specific coupling.
2. Extract reusable Shopify sync, query, alert, and webhook logic into a framework-agnostic core.
3. Build the next runtime adapter against PydanticAI.
4. Keep OpenClaw only for bridge deployments and regression comparison while migration is underway.

## Final Decision

OpenClaw is not the best long-term production runtime for this product. The best path is to keep it temporarily, extract the reusable Shopify core, and move the production runtime toward PydanticAI with Temporal handling durable workflows.
