# Research Resource Stack and Freshness Policy

Date: 2026-03-06

## Why This Document Exists

A research process is only as good as its source stack.

If the source mix is too narrow, we get pulled around by vendor narratives.
If it is too broad, we drown in noise and stale takes.

This document defines:

1. what source categories we should rely on
2. which organizations, labs, individuals, and platforms are high-signal
3. where our current coverage is strong versus weak
4. how to stay current without turning research into doomscrolling

## Executive Summary

The right resource stack for this project needs six lanes:

1. first-party vendor and platform sources
2. neutral standards and infrastructure sources
3. independent evaluation, benchmark, and safety organizations
4. academic and open research platforms
5. practitioner and engineering voices
6. market and product-pattern signals

Our current research coverage is strong on:

- Anthropic
- OpenAI
- Google
- MCP
- Temporal
- OpenTelemetry

It is weaker than it should be on:

- Microsoft and DeepMind as platform and research inputs
- independent eval and benchmark organizations
- practitioner sources outside vendor blogs
- a formal freshness cadence for recurring review

The answer is not “more sources.” It is a balanced, tiered source stack with
clear quality rules and a review rhythm.

## What Makes A Resource High Quality

Use these quality filters.

### 1. Proximity to the truth

Prefer:

- official docs
- official engineering blogs
- official specs
- primary papers
- source code and repo history

Be careful with:

- recap newsletters
- social media summaries
- secondary blog posts that cite each other

### 2. Relevance to production systems

Prefer sources that talk about:

- real systems
- deployment
- evals
- failures
- tradeoffs
- operating constraints

Not only:

- benchmarks
- demos
- generic trend language

### 3. Observable update cadence

A resource is better if it is clearly active and current.

Good signals:

- current docs
- recent changelogs
- current engineering posts
- active repos
- updated benchmark pages

### 4. Clear incentives

Ask what the source is incentivized to optimize for.

Examples:

- vendor docs optimize for adoption and successful use
- benchmark orgs optimize for measurement
- safety orgs optimize for risk visibility
- practitioner blogs often optimize for practical truth and repeatability

Use that knowledge when weighting claims.

### 5. Ability to cross-check

The best resources can be checked against:

- code
- docs
- benchmarks
- papers
- product behavior

If a source cannot be cross-checked, lower its weight.

## The Resource Stack

### Lane 1: First-Party Vendor and Platform Sources

Use for:

- current capabilities
- official product direction
- supported integration patterns
- current platform limitations

Core organizations:

- Anthropic
- OpenAI
- Google / Google DeepMind
- Microsoft
- Meta
- AWS

High-signal resource surfaces:

- Anthropic Engineering and platform docs
- OpenAI API docs, resources, and product announcements
- Google AI Dev docs, Google Developers Blog, Google DeepMind blog, Google Research blog
- Microsoft Research and Microsoft Security / Foundry material when relevant
- Meta AI research and open-weight release material
- AWS Bedrock and AgentCore docs for infra and enterprise patterns

Examples:

- [Anthropic Engineering](https://www.anthropic.com/engineering)
- [Anthropic platform docs](https://docs.anthropic.com/)
- [OpenAI API docs](https://platform.openai.com/docs/)
- [OpenAI resources](https://developers.openai.com/resources/)
- [Google AI Dev](https://ai.google.dev/)
- [Google Developers Blog](https://developers.googleblog.com/)
- [Google DeepMind blog](https://deepmind.google/discover/blog/)
- [Google Research blog](https://research.google/blog/)
- [Microsoft Research](https://www.microsoft.com/en-us/research/)

How to use this lane:

- trust it for what the platform explicitly supports
- do not trust it alone for strategic conclusions

### Lane 2: Neutral Standards and Infrastructure Sources

Use for:

- protocol direction
- trust boundaries
- security practices
- durable production primitives

Core organizations and projects:

- Model Context Protocol
- NIST
- OWASP GenAI Security Project
- OpenTelemetry
- Temporal

Examples:

- [Model Context Protocol](https://modelcontextprotocol.io/)
- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [NIST AI Resource Center](https://airc.nist.gov/)
- [NIST AI RMF Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence)
- [OWASP GenAI Security Project](https://genai.owasp.org/)
- [OpenTelemetry docs](https://opentelemetry.io/docs/)
- [Temporal docs](https://docs.temporal.io/)

How to use this lane:

- use it to anchor architecture, security, and governance decisions
- prefer it when vendor positioning conflicts with risk reality

### Lane 3: Independent Evaluation, Benchmark, and Safety Organizations

Use for:

- capability tracking
- benchmark evolution
- agent evaluation quality
- monitorability and risk signals

Core organizations:

- METR
- ARC Prize Foundation
- Apollo Research
- Redwood Research

Examples:

- [METR research](https://metr.org/research/)
- [ARC Prize](https://arcprize.org/)
- [ARC Prize resources](https://arcprize.org/resources)
- [Apollo Research](https://www.apolloresearch.ai/)

Why this lane matters:

- it counterbalances vendor optimism
- it helps track what is actually improving
- it is especially important for long-horizon agents, evals, and safety claims

Current note:

- our existing research has underused this lane relative to its importance

### Lane 4: Academic and Open Research Platforms

Use for:

- literature reviews
- survey papers
- benchmark papers
- systems papers
- open-source research implementations

Core platforms:

- arXiv
- Semantic Scholar
- Hugging Face
- GitHub
- Papers with Code

How to use this lane:

- use papers to understand frontiers and methods
- use GitHub to see what is actually implemented and maintained
- use Hugging Face and benchmark repositories to track open ecosystems

Important rule:

- papers are useful for direction and mechanism
- they are not a substitute for production evidence

### Lane 5: Practitioner and Engineering Voices

Use for:

- practical heuristics
- system design lessons
- debugging patterns
- edge-case awareness
- cross-vendor synthesis

High-signal individuals and practitioner sources:

- Simon Willison
- Eugene Yan / Applied LLMs
- Chip Huyen
- Lilian Weng / Lil'Log
- Hamel Husain when working on evals and agent systems
- François Chollet when tracking benchmark philosophy and reasoning measurement

Examples:

- [Simon Willison](https://simonwillison.net/tags/ai-agents/)
- [Applied LLMs](https://applied-llms.org/)
- [Chip Huyen](https://huyenchip.com/)
- [Lil'Log archive](https://lilianweng.github.io/archives/)
- [ARC Prize Foundation](https://arcprize.org/)

Why these are valuable:

- they often compress hard-won implementation lessons faster than formal papers
- they are useful for pattern recognition across vendors and products

Important rule:

- treat practitioner sources as interpretation and synthesis
- still cross-check the key claims

### Lane 6: Product and Market Signal Sources

Use for:

- what users are adopting
- which product patterns are resonating
- what is becoming table stakes

High-signal sources:

- official product launch posts
- product docs
- engineering blogs tied to real products
- benchmark and usage trend reports with transparent methodology

Examples:

- Anthropic product announcements and engineering posts
- OpenAI product announcements and system cards
- Google product and developer announcements
- selected trend reports when the methodology is clear

Use carefully:

- product popularity is a signal
- it is not a substitute for architecture truth

## Are We Staying Current?

Partially, yes.

### Current strengths

Our recent research has been current on:

- Anthropic platform and engineering direction
- OpenAI agent/product direction
- Google ADK / A2A / Gemini direction
- MCP protocol evolution
- current runtime and integration alternatives

### Current weaknesses

We have not yet systematized enough attention to:

- Microsoft as a serious enterprise agent platform and governance signal
- Google DeepMind and Google Research as separate from product docs
- independent eval organizations like METR and Apollo Research
- benchmark stewards like ARC Prize
- a curated practitioner layer that is not vendor-owned
- recurring refresh cadence

Conclusion:

- we are current enough for directional platform work
- we are not yet broad enough to claim a fully balanced research system

## Recommended Coverage Baseline

Every major research pass should include at least:

### Mandatory

- 2 to 4 first-party vendor sources
- 1 neutral standard or governance source
- 1 independent benchmark/eval/safety source
- 1 repo-grounded or docs-grounded implementation source

### Strongly recommended

- 1 practitioner synthesis source
- 1 academic or systems paper if the question touches evaluation, safety, memory, or long-horizon behavior

## Freshness Cadence

### Weekly

Check:

- Anthropic Engineering
- OpenAI resources / announcements
- Google Developers Blog / AI Dev updates
- Simon Willison

Goal:

- catch product and tooling shifts early

### Biweekly or monthly

Check:

- Microsoft Research / Foundry signals
- Google DeepMind blog
- METR research
- ARC Prize updates
- Apollo Research
- OWASP / NIST updates if any

Goal:

- update architectural assumptions and eval expectations

### Quarterly

Review:

- the full resource stack
- the scorecard criteria
- the shortlist of runtimes, infra, memory, and eval tooling
- what the model platforms have absorbed since the last review

Goal:

- avoid stale moats and stale stack assumptions

## Platforms To Keep In The Workflow

For actual research execution, keep using:

- local repo docs and code
- official docs and repos
- `deepwiki`
- `context7`
- MCP Docker catalog tools
- web search for current official sources

Each platform has a different role:

- `deepwiki` for repo-grounded summaries
- `context7` for current docs-grounded framework details
- MCP Docker for widening the search space and reaching repo, search, docs, and paper tools
- web for current product and official documentation verification

## Final Recommendation

Adopt this as the default research stack:

1. Vendor/platform: Anthropic, OpenAI, Google, Microsoft, DeepMind
2. Neutral standards/infrastructure: MCP, NIST, OWASP, OpenTelemetry, Temporal
3. Independent eval/benchmark/safety: METR, ARC Prize, Apollo Research, Redwood Research
4. Academic/open platforms: arXiv, Semantic Scholar, GitHub, Hugging Face
5. Practitioners: Simon Willison, Applied LLMs, Chip Huyen, Lilian Weng
6. Execution tools: local repo, DeepWiki, Context7, MCP Docker, web

That gives us enough range to stay current without becoming dependent on any one
vendor, benchmark, or narrative.

## Related Documents

- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [23 — Technology Decision Scorecard for an Agent-Native Platform](./23-technology-decision-scorecard-for-an-agent-native-platform.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
