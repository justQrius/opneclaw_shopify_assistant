# Hermes Proof Host

This document records the dedicated Hermes proof host introduced by `D015` and
provisioned during `WP-032`.

## Classification

- Environment: owner-first composite-runtime proof host
- Purpose: primary Hermes runtime surface for `WP-032`
- Rollback pair: hardened OpenClaw host remains intact and restartable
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
  - `POST /v1/policy/execute` returns `pending` for `shopify.syncNow`
  - structured policy audit events are written under `/home/hermes/.policy-broker/audit/`

## Temporal Proof Mode

`WP-032` uses the lightest official single-node Temporal mode on this host:

- Temporal CLI development server
- command shape: `temporal server start-dev`
- rationale:
  - no need for a multi-service cluster during the first owner durable flow
  - easier rollback than a broader self-hosted Temporal stack
  - fits the packet's host-safe proof requirement while preserving real workflow semantics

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

Manual proof commands on the host:

```bash
curl -sS http://127.0.0.1:8787/healthz
curl -sS -X POST http://127.0.0.1:8787/v1/shopify/status -H 'Content-Type: application/json' -d '{}'
curl -sS http://127.0.0.1:8788/healthz
curl -sS -X POST http://127.0.0.1:8788/v1/policy/execute -H 'Content-Type: application/json' -d '{"operation":"shopify.status","actor":{"runtime":"hermes","channel":"telegram","subject":"8370336410"},"input":{}}'
curl -sS -X POST http://127.0.0.1:8788/v1/policy/execute -H 'Content-Type: application/json' -d '{"operation":"shopify.syncNow","actor":{"runtime":"hermes","channel":"telegram","subject":"8370336410"},"input":{"triggeredBy":"manual"}}'
sudo -u hermes -H env HOME=/home/hermes HERMES_HOME=/home/hermes/.hermes python3 /srv/openclaw_assistant_business/runtime/hermes/shopify_status_client.py
```

## Known Gaps

- Hermes core is installed, but the upstream installer reported a Playwright
  browser dependency failure during Chromium setup. That does not block the
  Telegram-first `WP-032` path, but browser-backed Hermes tools are not yet part
  of the trusted proof surface.
- Temporal workflow code is not yet deployed. This document now captures
  host/runtime foundation, the first read-only HTTP seam, and the first brokered
  trust-boundary slice, but not the durable owner flow yet.
