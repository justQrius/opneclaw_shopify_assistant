# Draft: OpenClaw Shopify Assistant Market Teardown

## Requirements (confirmed)
- Current-market teardown of AI startup landing pages and controlled beta motions in 2025-2026.
- Read repo context first from `research/05-full-product-vision.md`, `research/12-execution-gates-beta-learning-ai-agents.md`, `research/28-execution-roadmap-and-program-plan.md`, `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`, and `research/10-shopify-app-requirements.md`.
- Collect 8-12 current examples of AI/agent startup landing pages and beta motions.
- Identify patterns in headline/value proposition, CTA choice, proof format, launch channels, and typical stack/tools.
- Separate durable patterns from hype/fad patterns.
- Recommend what OpenClaw Shopify assistant should copy, adapt, and avoid.
- Deliver table of examples, pattern synthesis, tool stack recommendation, copy/adapt/avoid, suggested landing page structure, suggested outreach strategy for first 20 beta prospects, and source list with links.
- Favor official product/company pages, official docs, and primary launch resources.
- Explicitly mark inference vs direct statement.

## Technical Decisions
- Research-first output, not implementation.
- Use repo research docs as product truth and current web research as market truth.
- Favor primary sources over commentary or secondary analysis.

## Research Findings
- `research/05-full-product-vision.md`: product is positioned as a personal AI business partner for Shopify owners; proactive, channel-native, and trustworthy at the trust boundary.
- `research/12-execution-gates-beta-learning-ai-agents.md`: rollout must stay gate-driven; trust and onboarding metrics outrank feature expansion.
- `research/28-execution-roadmap-and-program-plan.md`: near-term priority is production baseline and production learning, not broad expansion.
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`: hosted beta should be staged, bridge-first, and cohort-limited.
- `research/10-shopify-app-requirements.md`: direct-install SaaS via Stripe is the chosen commercial path; app-store listing is deferred.
- External sample set now includes official/self-published pages for `getnori.ai`, `opengem.ai`, `lindy.ai`, `stack-ai.com`, `ai21.com/maestro`, `inventive.ai`, `kiro.dev`, and primary launch resources on Product Hunt for Microagents, Shipable AI, and ComputerX.
- Early cross-sample pattern: self-serve products lean on `try free`, `request access`, or `launch offer`; enterprise products lean on `book demo` / `talk to sales` and front-load compliance, customer logos, and workflow screenshots.
- Strong proof formats recur across samples: embedded demo video, staged product walkthrough, customer logos/testimonials, and visible integrations.
- Stack signals from primary pages: Next.js is directly inferable from `_next` routes on Nori; Framer is directly inferable from `framerusercontent.com` assets on StackAI; Webflow is directly inferable from `cdn.prod.website-files.com` assets on Lindy and Inventive; Product Hunt pages expose some declared launch tooling (e.g. Framer, Vercel, Pipedream, Cursor, Claude).
- Official docs gathered for recommendation layer: PostHog docs, Tally help/docs, Cal.com docs, and Loops docs.
- Stack synthesis from official docs + visible implementations: Plausible/PostHog for analytics, Tally/Typeform for forms, Cal.com/Calendly for scheduling, and Loops/Attio/HubSpot as the main email+CRM funnel layers depending on stage and sales motion.
- Working stack conclusion: founder-led/self-serve AI products skew toward Framer or Next.js + lightweight analytics + request-access or free-trial CTA; enterprise agent products skew toward Webflow/Framer + demo CTA + sales-assisted CRM stack.

## Open Questions
- Which sample set best matches this product: founder/self-serve assistant launches, enterprise agent platforms, or vertical AI SaaS with controlled beta. Current working answer: blend of founder/self-serve and vertical SaaS with a few enterprise contrasts.
- How aggressively to bias the recommendations toward founder/self-serve vs high-trust vertical SaaS. Current working answer: bias toward high-trust vertical SaaS because the repo's beta gates and compliance posture are closer to that category.

## Scope Boundaries
- INCLUDE: landing-page messaging, access motion, proof patterns, launch channels, funnel tools, and beta outreach implications.
- EXCLUDE: implementation of the landing page, code changes, or new GTM assets.
