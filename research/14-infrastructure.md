# Infrastructure: Cloud Platform Evaluation & Deployment Strategy

*Covers every platform option for running per-tenant always-on Docker containers,
with pricing at 10/100/1,000 tenants, programmatic provisioning API support,
and a phased recommendation anchored in startup economics.*

---

## The Problem Statement

Every customer gets their own isolated OpenClaw gateway container — always running
(the agent handles scheduled briefings and cron-fired alerts, so it can't sleep),
with a persistent volume for memory/QMD index and Shopify snapshots.

The infrastructure must support:
- **Always-on** containers — not serverless, not scale-to-zero
- **Persistent volumes** — 1–5GB per tenant for state, QMD index, snapshots
- **Programmatic provisioning** — spin up a new container when a customer signs up
- **Per-tenant env isolation** — Shopify token injected as env var, never shared
- **Cost efficiency** at multiple scales (5 → 100 → 1,000 tenants)

Additional platform implication:

- **Separate execution tier for risky agent-native work** — sandboxed shell/code
  execution and browser automation should be treated as isolated infrastructure,
  not folded directly into the core product trust boundary

This is a more demanding pattern than a typical stateless web app because we need
the container orchestration API in the happy path of every customer signup.

---

## The Context That Changes Everything: Revenue vs. Infrastructure Cost

At premium pricing ($99–299/month):

| Tenants | MRR (at $199/mo avg) | Fly.io cost | Infra as % of revenue |
|---|---|---|---|
| 10 | $1,990 | ~$33 | 1.7% |
| 100 | $19,900 | ~$334 | 1.7% |
| 500 | $99,500 | ~$1,670 | 1.7% |
| 1,000 | $199,000 | ~$3,340 | 1.7% |

Infrastructure is structurally not a meaningful cost driver until you're at very
high scale (5,000+ tenants) or have negotiated enterprise pricing. **The right
optimization target is operational burden (your time and reliability), not
raw compute spend.** Optimize costs when they're material; don't over-engineer
infrastructure while still searching for product-market fit.

---

## Platform Comparison: What We Evaluated

### 1. Fly.io — Recommended Primary

**What it is:** Containers run as Firecracker microVMs (real hardware isolation,
not shared container runtimes). Fly.io officially documents the
["One App Per Customer" pattern](https://fly.io/docs/machines/guides-examples/one-app-per-user-why/)
as a first-class use case. Their [per-user environments blueprint](https://fly.io/docs/blueprints/per-user-dev-environments/)
describes the exact provisioning model we need.

**Pricing:**

| Configuration | Monthly cost (always-on, 730h) |
|---|---|
| shared-cpu-1x, 256MB RAM | ~$1.94 |
| shared-cpu-1x, 512MB RAM | ~$3.19 |
| Persistent volume, 1GB | $0.15 |
| Persistent volume, 5GB | $0.75 |
| Outbound bandwidth | $0.02/GB |

**Cost at scale (512MB RAM + 2GB volume):**

| Tenants | Compute | Volumes | Total/month |
|---|---|---|---|
| 10 | $31.90 | $3.00 | **~$35** |
| 100 | $319 | $30 | **~$349** |
| 500 | $1,595 | $150 | **~$1,745** |
| 1,000 | $3,190 | $300 | **~$3,490** |

**Machines API (provisioning new tenants):**

```bash
# Create a new volume for a tenant
POST https://api.machines.dev/v1/apps/{org}-{tenantId}/volumes
{ "name": "tenant_data", "region": "ams", "size_gb": 2 }

# Create the machine with the volume attached
POST https://api.machines.dev/v1/apps/{org}-{tenantId}/machines
{
  "config": {
    "image": "registry.fly.io/yourbrand:latest",
    "env": {
      "SHOPIFY_ADMIN_TOKEN": "shpat_...",
      "OPENCLAW_STATE_DIR": "/data",
      "OPENCLAW_GATEWAY_TOKEN": "{generated}"
    },
    "mounts": [{ "volume": "{volume_id}", "path": "/data" }],
    "auto_destroy": false
  }
}
```

The API is a standard HTTP REST API with bearer token auth. Machine starts in
seconds. One API call to provision; one to stop; one to destroy.

**Critical Gotcha — App Quota:**

Fly.io enforces a **soft limit of ~20 apps per organization** for new accounts
(introduced late 2024). In the one-app-per-tenant model, you hit this at tenant
#20. Community posts confirm this can be raised upon request to `billing@fly.io`,
but you must resolve this before beta signups. Contact them when you sign up.

API rate limits: ~1 req/s per action, burst to 3 req/s. Not a concern at launch,
manageable at 100 tenants.

**Free tier:** No free tier for new accounts (sunset October 2024). Pay-as-you-go
from the first tenant.

**Verdict:** The best-fit platform for this use case. Official first-party support
for the exact pattern, competitive pricing, minimal ops overhead, and a clean
programmatic API. The app quota gotcha is the only real risk and is solvable.

---

### 2. Northflank — Strong Alternative

**What it is:** A platform built explicitly for programmatic per-tenant SaaS
deployment. Sentry uses Northflank for multi-tenant AI deployments. Provides a
REST API, CLI, and TypeScript SDK for creating isolated tenant namespaces.

**Pricing:**
- vCPU: $0.01667/vCPU-hour
- Memory: $0.00833/GB-hour
- At 0.1 vCPU + 256MB always-on: ~**$2/month per tenant**

**Cost at scale:**

| Tenants | Total/month (~$2 each) |
|---|---|
| 10 | ~$20 |
| 100 | ~$200 |
| 1,000 | ~$2,000 |

Slightly cheaper than Fly.io at scale, with comparable provisioning API quality.

**Why Fly.io over Northflank at launch:**
- Fly.io has more community documentation and examples for this exact pattern
- Fly.io's Machines API is better-known and easier to debug
- Northflank is worth evaluating as a Fly.io alternative if you hit the app quota
  wall and don't want to negotiate

---

### 3. Railway — Not Recommended for This Use Case

**What it is:** PaaS with a public GraphQL API for programmatic service management.
Developer-friendly, good for simple web apps. Recently raised $100M, building own
data centers.

**Pricing (usage-based per-second):**
- Memory: $0.000231/GB/minute → ~$10/GB/month
- vCPU: $0.000463/vCPU/minute → ~$20/vCPU/month
- Volume: $0.000003472/GB/minute → ~$0.15/GB/month

A container using ~256MB RAM + 0.1 vCPU always-on costs approximately:
- Memory: 0.25GB × $10 = $2.50/month
- CPU: 0.1 vCPU × $20 = $2.00/month
- **Total: ~$4.50/month per service** (before plan fee)

**Service count limits (the real problem):**

| Plan | Services/project | Projects |
|---|---|---|
| Hobby ($5/mo) | 50 | 50 |
| Pro ($20/mo) | 100 | 100 |
| Enterprise | Unlimited | Unlimited |

At 100 tenants, you need Pro + creative multi-project layout. At 1,000 tenants,
you need Enterprise. The per-service pricing also makes Railway ~40% more expensive
than Fly.io at equivalent scale.

**Verdict:** Works fine for the onboarding web app and provisioning service (the
control plane), but not suitable as the per-tenant container platform. Use Railway
for your service layer, not for tenant agents.

---

### 4. Render — Not Recommended

**Pricing (fixed instances, not usage-based):**
- Starter: $7/month (512MB RAM, 0.5 CPU)
- Standard: $25/month (2GB RAM, 1 CPU)
- Persistent disk: **$0.30/GB/month** (2x Fly.io pricing)

**Cost at scale:**

| Tenants | Starter ($7) + 1GB disk ($0.30) | Total |
|---|---|---|
| 10 | $73 | ~$73 |
| 100 | $730 | ~$730 |
| 1,000 | $7,300 | ~$7,300 |

2x Fly.io at small scale, 2.1x at 1,000 tenants. Volume pricing is the most
expensive of any option. The REST API for service creation exists but is not
designed for managing hundreds of independently provisioned services.

**Verdict:** Unsuitable for this use case. Render is excellent for simple stateless
web services, not for per-tenant container orchestration.

---

### 5. AWS ECS Fargate — Not Recommended for Early Stage

**Pricing (US East, Linux/x86, always-on):**

Per tenant per month at 0.25 vCPU + 512MB:
- vCPU: 0.25 × $0.04048/h × 730h = **$7.39**
- Memory: 0.5GB × $0.004445/h × 730h = **$1.62**
- EFS storage (required for persistence): **~$0.30/GB/month** standard tier
- Total: **~$9.31 + EFS** per tenant per month

| Tenants | Total/month (Fargate + EFS 2GB) |
|---|---|
| 10 | ~$95 |
| 100 | ~$955 |
| 1,000 | ~$9,550 |

3x Fly.io at all scales. AWS also adds operational complexity: IAM roles, VPCs,
security groups, CloudWatch for logs, ECS Service per tenant. There is no financial
or operational argument for Fargate over Fly.io at startup scale.

**When Fargate makes sense:** You're already heavily committed to the AWS ecosystem
(RDS, Cognito, Secrets Manager) and the integration overhead is worth it. Or you
have enterprise compliance requirements mandating AWS.

**ARM savings:** Graviton-based Fargate saves ~20% but doesn't close the gap with
Fly.io or Hetzner.

---

### 6. Hetzner VPS + Self-Managed Docker — Best at Scale (100+ tenants)

**What it is:** Hetzner is a German cloud provider with the best price-to-performance
ratio in Europe (roughly 3-5x cheaper than AWS/GCP for equivalent specs). You manage
Docker yourself (or with Coolify/K3s), or use Hetzner's Cloud API programmatically.

**Pricing (2025):**

| Plan | Specs | Price/month |
|---|---|---|
| CX22 | 2 vCPU, 4GB RAM, 40GB disk | €3.79 (~$4.10) |
| CX32 | 4 vCPU, 8GB RAM, 80GB disk | €6.80 (~$7.40) |
| CX42 | 8 vCPU, 16GB RAM, 160GB disk | €16.40 (~$17.80) |
| CX52 | 16 vCPU, 32GB RAM, 320GB disk | €47.00 (~$51) |

Persistent block storage (separate volumes): **€0.048/GB/month** (~$0.052/GB)
— 3x cheaper than Fly.io volumes.

All plans include 20TB traffic/month.

**Container density per server:**

Each tenant container needs ~512MB RAM + ~256MB OS/Docker headroom.
On a CX32 (8GB RAM):
- 8GB total − 1.5GB OS/Docker overhead = 6.5GB available
- 512MB per tenant = **~12 tenants per CX32** (conservatively)

**Cost at scale:**

| Tenants | Servers (CX32, 12 tenants/ea) | Cost (servers + block storage 2GB/tenant) |
|---|---|---|
| 10 | 1× CX32 | €6.80 + €0.96 = **~€8/month** |
| 100 | 9× CX32 | €61 + €9.60 = **~€71/month** |
| 500 | 42× CX32 | €286 + €48 = **~€334/month** |
| 1,000 | 84× CX32 | €571 + €96 = **~€667/month** |

At 1,000 tenants: Fly.io costs **~$3,490/month** vs Hetzner **~€667/month (~$724)**.
Hetzner is **5x cheaper** at this scale.

**Management options:**

1. **Docker Compose / Docker Engine API (simplest, Phase 1):**
   Single server, run all containers. No orchestration layer needed at 10–20 tenants.
   Provisioning = `docker run` via Hetzner SSH or Docker API.

2. **Coolify (Phase 2 management layer):**
   Open-source self-hosted PaaS. Handles Docker container lifecycle, deployments,
   SSL, reverse proxy, basic monitoring. Free, runs on a small control plane server.
   Good for managing ~100 containers. Has a webhook API for deployments but is not
   designed for fully programmatic per-tenant provisioning.

3. **K3s (lightweight Kubernetes, Phase 3):**
   Kubernetes without the full K8s complexity. One namespace per tenant,
   network policies, resource quotas, persistent volume claims. Hetzner has first-party
   support for external cloud controller and storage driver. At 500+ tenants, K3s
   provides the scheduling, health checking, and rollout machinery you'd otherwise
   have to build.

**Operational complexity — the honest trade-off:**

Self-managed means you are responsible for:
- Server provisioning and lifecycle
- Container networking and volume mounting
- Health monitoring and automatic restarts
- Log aggregation
- Zero-downtime deploys across tenant containers
- Multi-node scheduling as capacity grows

This is real engineering work, estimated at 2-4 hours/week at 100 tenants,
more at 500+. The cost savings don't outweigh this overhead while you're still
finding product-market fit.

**Verdict:** Financially correct at 500+ tenants, operationally premature at launch.
The migration path from Fly.io to Hetzner is well-trodden; many startups make this
exact move at Series A when infra optimization becomes worth the investment.

---

## Comparable Products: What They Use

**E2B.dev** (AI agent sandboxes — the closest comparable product):
- Runs Firecracker microVMs on GCP with fully custom orchestration
- Open-sourced their [infrastructure code](https://github.com/e2b-dev/infra)
- Built custom because no managed PaaS could handle sub-second microVM spin-up at their scale
- Relevant takeaway: for a product where cold start speed is critical, managed PaaS
  is not suitable. For our use case (always-on containers), this is not a constraint.

**Modal Labs** (AI compute platform):
- Raised $80M at $1.1B valuation
- Built fully custom container infrastructure with sub-second cold starts
- Not relevant unless we need serverless inference, which we don't

**HN Community consensus** on per-tenant infrastructure (from multiple threads):
- At early stage (< 50 tenants): managed PaaS is right, ops cost > infra savings
- At growth stage (50–500 tenants): depends on team capacity and growth rate
- At scale (500+ tenants): Kubernetes namespaces or per-VM + Hetzner is the
  dominant answer; Kubernetes namespaces provide "80% of the isolation benefit
  at 20% of the cost" of true container-per-tenant on managed PaaS

**The Fly.io community forum** has multiple threads from SaaS startups using the
Machines API for exactly this pattern. The main issues reported:
- App quota (20 apps/org, fixable)
- Volume pricing compounds at high tenant count
- Machine start reliability: generally excellent (< 1% failure rate reported)

---

## Supporting Infrastructure (Beyond Tenant Containers)

The tenant containers are the expensive part, but several other services are needed.

### Tenant Metadata Database

Stores: tenant ID, store domain (hashed), provisioning status, Shopify token
reference, subscription status. Does **not** store the raw Shopify token (token
is in container env; DB stores the reference/metadata).

| Option | Cost | Notes |
|---|---|---|
| Supabase | Free (500MB), $25/month Pro | Postgres + REST API + auth; easiest to start |
| Fly.io Managed Postgres | ~$2/month (1 shared CPU, 256MB) | Stays in Fly ecosystem |
| Railway Postgres | Included in $5 Hobby plan | Good if using Railway for control plane |
| PlanetScale | Free tier (MySQL) | Good scale story, less standard |

**Recommendation:** Supabase. Free for early beta, $25/month Pro for production.
Postgres-based, has a real dashboard, and the REST API is useful for the provisioning
service.

### Onboarding Web App & Provisioning Service

A minimal Node.js/Next.js service (4 endpoints for OAuth, plus the provisioning API).
This can run on any standard platform since it's a stateless web app:

| Option | Cost | Notes |
|---|---|---|
| Fly.io (same account) | ~$2-4/month | Stays in Fly ecosystem |
| Railway | $5/month Hobby | Good DX, easy deploys |
| Vercel | Free tier | Edge-based, good for Next.js but no persistent processes |
| Render | $7/month Starter | Works fine |

**Recommendation:** Railway or Fly.io (whichever is the primary tenant platform).
Keep control plane and tenant agents in the same ecosystem during early phase to
simplify networking.

### Secrets Management

The Shopify `shpat_` token must be encrypted at rest and injected into the
container's environment at provisioning time. Options:

| Option | Notes |
|---|---|
| Fly.io Secrets (built-in) | Per-app secrets injected as env vars automatically; free |
| Doppler | $0 free tier, syncs with Fly.io and Railway; excellent DX |
| AWS Secrets Manager | $0.40/secret/month; overkill at early stage |
| HashiCorp Vault | Self-managed; overkill at early stage |

**Recommendation:** Fly.io built-in secrets (env vars per tenant app). At provisioning
time, the provisioning service calls:
```bash
fly secrets set SHOPIFY_ADMIN_TOKEN=shpat_... --app tenant-{tenantId}
```
This encrypts the token at rest and Fly injects it into the machine's env. No
additional secrets infrastructure needed.

### Monitoring and Alerting

At launch, you need visibility into:
- Are all tenant containers running?
- Is the daily brief firing for each tenant?
- Are any containers consuming unusual CPU/memory?

| Option | Notes |
|---|---|
| Fly.io Metrics | Built-in Prometheus + Grafana; free for basic usage |
| Grafana Cloud | Free tier (10K metrics, 50GB logs); good self-service |
| BetterStack Uptime | Free tier; uptime checks per container |
| New Relic | Free tier; good APM but overkill at launch |

**Recommendation:** Fly.io built-in metrics + BetterStack Uptime for external health
checks. Add Grafana Cloud when you need log aggregation.

### Bot Infrastructure (Telegram/Discord)

The Telegram/Discord bot token is a **single shared credential** (your bot, not
per-tenant). Routing works as follows:
- One Telegram bot token (`@YourBrandBot`) handles all tenants
- The OpenClaw gateway in each tenant's container connects to Telegram using that
  shared bot token
- Messages are routed by Telegram chat ID — each tenant has a unique `chatId`
  stored in their config (`delivery.to`)
- No special infrastructure needed; the bot connection is managed inside each
  tenant container

For Discord: same pattern — one Discord bot token, per-tenant channel/user IDs.

---

## Recommended Architecture: Phased Approach

### Phase 1: Beta (5–20 tenants) — Single Hetzner VPS

**Why:** No programmatic provisioning needed at this scale. You're manually
onboarding beta clients. Zero ops complexity. Near-zero cost.

```
┌──────────────────────────────────────────────────┐
│  Hetzner CX32 (€6.80/month)                     │
│                                                  │
│  ├── tenant-alpha/   (docker container)          │
│  ├── tenant-beta/    (docker container)          │
│  ├── ...             (up to ~12 containers)      │
│  └── onboarding-app/ (your Node.js service)      │
│                                                  │
│  Managed with Docker Compose or Portainer        │
└──────────────────────────────────────────────────┘

Supabase (free) for tenant DB
```

- Add tenants manually via `docker run` or Portainer
- No API provisioning — manual is fine for 5–20 clients
- Estimated cost: **€8–15/month total**

### Phase 2: Early Growth (20–100 tenants) — Fly.io Machines API

**Why:** You need automated provisioning. Customers sign up and their container
spins up without your intervention. Fly.io has the right API for this and zero
ops overhead.

```
┌──────────────────────────────────────────────────────────────┐
│  Fly.io                                                      │
│                                                              │
│  App: yourbrand-control                                      │
│  ├── onboarding web app (Node.js)                           │
│  └── provisioning service                                    │
│                                                              │
│  Per-tenant apps: yourbrand-{tenantId}                       │
│  ├── yourbrand-tenant001  (shared-cpu-1x, 512MB, 2GB vol)   │
│  ├── yourbrand-tenant002  (...)                              │
│  └── ...                  (20-app limit → raise with Fly)   │
└──────────────────────────────────────────────────────────────┘

Supabase Pro ($25/month) for tenant DB
Fly.io built-in secrets for Shopify tokens
```

**Provisioning service code pattern:**
```typescript
import { FlyClient } from "@fly-sdk/client";  // or raw fetch to Machines API

async function provisionTenant(tenant: TenantConfig) {
  const fly = new FlyClient({ token: process.env.FLY_API_TOKEN });

  // 1. Create volume for persistent state
  const vol = await fly.volumes.create(tenant.appName, {
    region: "ams",
    sizeGb: 2,
  });

  // 2. Set the Shopify token as a secret
  await fly.secrets.set(tenant.appName, {
    SHOPIFY_ADMIN_TOKEN: tenant.shpatToken,
    OPENCLAW_GATEWAY_TOKEN: generateSecureToken(),
  });

  // 3. Create and start the machine
  await fly.machines.create(tenant.appName, {
    image: "registry.fly.io/yourbrand:latest",
    env: {
      OPENCLAW_STATE_DIR: "/data",
    },
    mounts: [{ volume: vol.id, path: "/data" }],
    autoDestroy: false,
  });
}
```

Estimated cost at 100 tenants: **~$349/month** (1.75% of MRR at $199/tenant avg).

### Phase 3: Growth (100–500 tenants) — Stay on Fly.io + Negotiate

- Contact `billing@fly.io` for app quota increase (documented path)
- Consider Northflank as alternative if Fly.io quota proves unworkable
- At 500 tenants, Fly.io costs ~$1,750/month vs Hetzner ~€334/month
- The $1,400/month delta is small vs $99,500 MRR — don't migrate prematurely

### Phase 4: Scale (500–1,000+ tenants) — Migrate to Hetzner + K3s

**Why now:** At 500 tenants, infrastructure becomes a real expense. The migration
engineering investment (~2 weeks) pays back within the first month of savings.

```
┌────────────────────────────────────────────────────────────────────┐
│  Hetzner Cloud                                                     │
│                                                                    │
│  K3s cluster:                                                      │
│  ├── Control node: CX22 (€3.79/month)                             │
│  ├── Worker-1: CX52 (16 vCPU, 32GB RAM, ~60 tenants) €47/month   │
│  ├── Worker-2: CX52 (same)                             €47/month  │
│  └── Worker-N: ... (add as needed)                                 │
│                                                                    │
│  One Kubernetes namespace per tenant                               │
│  NetworkPolicy for isolation                                       │
│  PersistentVolumeClaim per tenant (Hetzner CSI driver)            │
│  HorizontalPodAutoscaler per namespace (optional)                  │
└────────────────────────────────────────────────────────────────────┘

Estimated: €100–200/month for 500 tenants (vs $1,750 on Fly.io)
```

K3s vs. full K8s: K3s is a production-grade, CNCF-certified Kubernetes
distribution by Rancher that uses ~512MB RAM for the control plane (vs. 4GB+
for full K8s). It's the right choice for a startup that needs Kubernetes
scheduling without hyperscaler complexity.

---

## Decision Tree for Platform Selection

```
At < 20 tenants AND manual onboarding is acceptable?
  YES → Hetzner single VPS + Docker Compose (cheapest, simplest)
  NO  → continue

Need automated provisioning? (Answer: yes at production)
  → Fly.io Machines API

At > 500 tenants?
  NO  → Stay on Fly.io (costs are trivial vs. revenue)
  YES → Evaluate migration to Hetzner + K3s
        ROI calculation: (Fly.io cost - Hetzner cost) / migration engineering cost
        Typically pays back in 1-2 months at 500+ tenants
```

---

## Platform Comparison at a Glance

| Platform | 10 tenants | 100 tenants | 1,000 tenants | Prog. API | Ops complexity | Verdict |
|---|---|---|---|---|---|---|
| **Fly.io** | ~$35 | ~$349 | ~$3,490 | ✅ Excellent | Low | **Primary recommendation** |
| **Northflank** | ~$20 | ~$200 | ~$2,000 | ✅ Good | Low | Strong alternative |
| **Railway** | ~$47 | ~$465 | ~$4,650+ | ✅ GraphQL | Low | Control plane only |
| **Render** | ~$73 | ~$730 | ~$7,300 | ⚠️ Limited | Low | Skip |
| **AWS Fargate** | ~$95 | ~$955 | ~$9,550 | ✅ AWS SDK | High | Skip unless AWS-committed |
| **Hetzner self-managed** | ~€8 | ~€71 | ~€670 | ✅ Hetzner API | High | Phase 4+ |

*Assumes: 512MB RAM per container, 2GB persistent volume. Fly.io uses shared-cpu-1x.*

---

## Infrastructure Costs by Phase

| Phase | Tenants | Platform | Estimated monthly | Notes |
|---|---|---|---|---|
| Beta | 5–20 | Hetzner VPS (CX32) | ~€8–15 | Manual provisioning |
| Early | 20–100 | Fly.io | ~$35–349 | Automated via Machines API |
| Growth | 100–500 | Fly.io | ~$349–1,750 | Negotiate app quota |
| Scale | 500+ | Hetzner + K3s | ~€250–700 | Migration required |

---

## Open Questions Before Going Live

1. **Fly.io app quota** — contact `billing@fly.io` before onboarding first paid
   customer and request increase to 200+ apps. Document the response and timeline.

2. **Single-region vs. multi-region** — starting in a single Fly.io region (e.g.
   `ams` for EU users, `iad` for US) is correct. Multi-region becomes relevant
   when latency matters to specific customers or for disaster recovery.

3. **Container start-time SLA** — what's the acceptable delay between a customer
   completing OAuth and receiving their first Telegram message? Fly.io Machines
   start in ~500ms; the OpenClaw gateway startup adds ~5–10 seconds (Node.js + tsx
   cold boot). Plan for 30-second provisioning confirmation UX.

4. **Backup strategy** — QMD index and Shopify snapshots are in Fly.io volumes.
   Fly.io volume snapshots will become billable in early 2026. Confirm backup
   approach for tenant data before beta (daily snapshots, tested restore).

5. **Tenant offboarding** — when a customer cancels, the container and volume must
   be cleanly destroyed. Build this into the provisioning service from day one;
   data retention obligations (GDPR) require documented deletion procedures.

---

## References

- [07 — Technical Architecture](./07-technical-architecture.md) — per-tenant container model
- [08 — Production Deployment Guide](./08-production-deployment.md) — provisioning service design
- [09 — Security and Access](./09-security-and-access.md) — token handling, env injection
- [Fly.io Machines API docs](https://fly.io/docs/machines/api/) — REST API reference
- [Fly.io One App Per Customer](https://fly.io/docs/machines/guides-examples/one-app-per-user-why/) — official per-tenant pattern
- [Fly.io Per-User Environments Blueprint](https://fly.io/docs/blueprints/per-user-dev-environments/) — pre-provisioning patterns
- [Fly.io Resource Pricing](https://fly.io/docs/about/pricing/) — current prices
- [Northflank Multi-Tenant Deployment](https://northflank.com/blog/multi-tenant-cloud-deployment)
- [E2B Infrastructure (open source)](https://github.com/e2b-dev/infra) — comparable product's infra
- [Hetzner Cloud API](https://docs.hetzner.cloud/) — server provisioning API
- [K3s Documentation](https://k3s.io/) — lightweight Kubernetes
