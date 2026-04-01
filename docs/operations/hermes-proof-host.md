# Hermes Proof Host

This document records the dedicated Hermes proof host introduced by `D015` and
provisioned during `WP-032`.

## Classification

- Environment: owner-first composite-runtime proof host
- Purpose: primary Hermes runtime surface for `WP-032`
- Rollback pair: hardened OpenClaw host remains intact and restartable
- Former learning host `178.128.225.131` was released from this repo on `2026-04-01`
- Scope: Hermes runtime, local TypeScript boundary, Temporal proof mode

## Current Host Shape

- Provider: DigitalOcean
- Region: `tor1`
- VM size: `s-4vcpu-8gb`
- OS: Ubuntu 24.04
- Host name: `hermes-proof-wp032`
- Droplet id: `561957994`
- Public IP: `142.93.157.121`
- Runtime user: `hermes`
- Repo path: `/srv/openclaw_assistant_business`
- Hermes install path: `/home/hermes/.hermes/hermes-agent`

## Access Model

- Shared SSH key:
  `C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519`
- SSH path:

```bash
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 root@142.93.157.121
```

## Provisioning Surface

Create or discover the proof host:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\provision-droplet.ps1 -WaitForActive
```

Bootstrap Docker, base packages, and the dedicated runtime user:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\bootstrap-system.ps1
```

Install Hermes as the `hermes` user:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\install-hermes.ps1
```

Sync the current repo working tree onto the host:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\sync-repo.ps1
```

Render the owner-facing Hermes runtime config from the frozen OpenClaw baseline:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\configure-owner-runtime.ps1
```

Install and start the Hermes gateway as a system service:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\install-gateway.ps1
```

Install the first local Shopify domain service and prove the read-only seam:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\install-domain-shopify-service.ps1
```

Install the first policy broker and prove allow/pending mediation:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\install-policy-broker-service.ps1
```

Install Temporal dev server + the durable owner workflow service and prove the
first Temporal-backed owner flow:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\install-workflow-service.ps1
```

Stop the Hermes proof-host services for rollback:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\stop-services.ps1
```

Restart the Hermes proof-host services after rollback:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hosts\hermes-proof\start-services.ps1
```

Measure host viability against the actual Hermes runtime user:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops\hermes\check-host-viability.ps1 -RemoteHost 142.93.157.121 -RuntimeUser hermes
```

## M0 Findings

- Raw host headroom is sufficient for `WP-032` proof work:
  - `4` CPU cores
  - about `7.4 GiB` available RAM on a fresh host
  - about `153 GiB` free disk
- Docker Engine and Compose are installed and working.
- Hermes is installed and usable under the `hermes` user.
- The repo working tree is deployed locally to the proof host, which keeps the
  TypeScript boundary on the same machine as Hermes.
- The `WP-032` host viability check passes when evaluated against the actual
  Hermes runtime user rather than root-only PATH assumptions.
- Owner-facing Hermes config now carries forward:
  - Telegram bot token and allowlist/home channel
  - a Hermes-native owner persona rendered from `runtime/hermes/SOUL.owner-template.md`
  - Ollama Cloud credential mapped onto Hermes' custom OpenAI-compatible path
  - proof-phase Docker terminal ceiling lowered to `3072` MB
- Owner-facing Hermes bootstrap now also materializes the first runtime-neutral
  Shopify seam inputs under `/home/hermes/.hermes/`:
  - `shopify-assistant.config.json`
  - `shopify-assistant.env`
  - `policy-broker.config.json`
- External dependency probes on the proof host succeeded:
  - Telegram `getMe`: `200`
  - Ollama-compatible `/v1/models`: `200`
  - Ollama-compatible `/v1/chat/completions`: `200`
- A direct non-interactive Hermes query on the proof host returned the expected
  response, which confirms the configured runtime can answer outside the gateway.
- `M1` is closed:
  - live owner Telegram messages reached the Hermes proof host
  - outbound replies were observed in gateway logs
- `M2` read-only seam is closed:
  - `shopify-domain.service` binds locally on `127.0.0.1:8787`
  - `POST /v1/shopify/status` returns a valid typed JSON response
  - the Hermes-side Python client `runtime/hermes/shopify_status_client.py`
    successfully called the local HTTP seam end to end
- `M3` policy mediation is closed:
  - `policy-broker.service` binds locally on `127.0.0.1:8788`
  - `POST /v1/policy/execute` allows `shopify.status` for the owner Telegram actor
  - `POST /v1/policy/execute` submits `shopify.syncNow` into the Temporal-backed
    owner workflow and returns a real workflow ID / run ID payload
  - structured policy audit events are written under `/home/hermes/.policy-broker/audit/`
- `M4` durable owner flow is closed:
  - `temporal-dev.service` runs the official single-node Temporal dev server on
    `127.0.0.1:7233` with local state persisted at
    `/home/hermes/.temporal/dev.db`
  - `workflow-service.service` binds locally on `127.0.0.1:8789`
  - `POST /v1/workflows/refresh-and-brief/start` starts the first durable owner
    flow and returns a workflow ID plus run ID
  - `POST /v1/workflows/refresh-and-brief/status` returns typed workflow progress
  - the Hermes-side client `runtime/hermes/shopify_sync_client.py --wait`
    completed the full `owner refresh-and-brief` flow on the proof host
  - the workflow sends the owner a Telegram start message and completion brief
    using the same live bot identity

## Temporal Proof Mode

`WP-032` uses the lightest official single-node Temporal mode on this host:

- Temporal CLI development server
- command shape: `temporal server start-dev`
- rationale:
  - no need for a multi-service cluster during the first owner durable flow
  - easier rollback than a broader self-hosted Temporal stack
  - fits the packet's host-safe proof requirement while preserving real workflow semantics

Current proof-host install result:

- Temporal CLI: `1.6.2`
- Embedded Temporal server: `1.30.2`
- Embedded UI: `2.45.3`

## Current Local Service Surface

- Service: `shopify-domain.service`
- Bind: `127.0.0.1:8787`
- Health check: `GET /healthz`
- First seam: `POST /v1/shopify/status`
- Runtime owner: `hermes`

- Service: `policy-broker.service`
- Bind: `127.0.0.1:8788`
- Health check: `GET /healthz`
- First mediation endpoint: `POST /v1/policy/execute`
- Runtime owner: `hermes`

- Service: `temporal-dev.service`
- Bind: `127.0.0.1:7233`
- UI: `http://127.0.0.1:8233`
- Persistence: `/home/hermes/.temporal/dev.db`
- Runtime owner: `hermes`

- Service: `workflow-service.service`
- Bind: `127.0.0.1:8789`
- Health check: `GET /healthz`
- Start endpoint: `POST /v1/workflows/refresh-and-brief/start`
- Status endpoint: `POST /v1/workflows/refresh-and-brief/status`
- Runtime owner: `hermes`

Manual proof commands on the host:

```bash
curl -sS http://127.0.0.1:8787/healthz
curl -sS -X POST http://127.0.0.1:8787/v1/shopify/status -H 'Content-Type: application/json' -d '{}'
curl -sS http://127.0.0.1:8788/healthz
curl -sS -X POST http://127.0.0.1:8788/v1/policy/execute -H 'Content-Type: application/json' -d '{"operation":"shopify.status","actor":{"runtime":"hermes","channel":"telegram","subject":"8370336410"},"input":{}}'
curl -sS -X POST http://127.0.0.1:8788/v1/policy/execute -H 'Content-Type: application/json' -d '{"operation":"shopify.syncNow","actor":{"runtime":"hermes","channel":"telegram","subject":"8370336410"},"input":{"triggeredBy":"manual"}}'
curl -sS http://127.0.0.1:8789/healthz
curl -sS -X POST http://127.0.0.1:8789/v1/workflows/refresh-and-brief/status -H 'Content-Type: application/json' -d '{"workflowId":"owner-refresh-and-brief:8370336410:..."}'
sudo -u hermes -H env HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes python3 /srv/openclaw_assistant_business/runtime/hermes/shopify_status_client.py
sudo -u hermes -H env HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes python3 /srv/openclaw_assistant_business/runtime/hermes/shopify_sync_client.py --wait
```

## Known Gaps

- Hermes core is installed, but the upstream installer reported a Playwright
  browser dependency failure during Chromium setup. That does not block the
  Telegram-first `WP-032` path, but browser-backed Hermes tools are not yet part
  of the trusted proof surface.
- Hermes browser-backed tools are still outside the trusted proof surface until
  the upstream Playwright install issue is resolved.

## M5 Rollback Drill

`WP-032` exercised the rollback path on `2026-03-31`:

- Hermes proof-host services were stopped before rollback cutover.
- The hardened OpenClaw rollback host (`143.110.219.117`) was restarted with
  `ops/hosts/openclaw-rollback/start-services.ps1`.
- `proof-owner` passed `bash ops/tenant-smoke.sh --tenant proof-owner` after a
  short startup grace period while the gateway finished binding on port
  `19789`.
- A real owner Telegram delivery was sent from the rollback host with
  `docker exec proof-owner openclaw message send --channel telegram --target 8370336410 ...`
  and returned `Message ID: 264`.
- The rollback host was then stopped again with
  `ops/hosts/openclaw-rollback/stop-services.ps1`.
- Hermes proof-host services were restored and re-proven with a successful
  `runtime/hermes/shopify_sync_client.py --wait` run.

Operator notes from the drill:

- stopping `shopify-domain.service` and `policy-broker.service` leaves them in
  `failed (status=143)` unless `systemctl reset-failed` is run after stop; the
  Hermes proof-host wrappers now handle that automatically
- the rollback OpenClaw tenant may reset the first smoke request if the gateway
  has not finished binding yet; wait briefly and rerun the smoke instead of
  treating the first reset as a deployment failure
