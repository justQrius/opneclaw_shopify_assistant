# Hermes Proof Host

This directory holds the repo-local operator surface for the dedicated Hermes
proof host introduced by `D015` and executed under `WP-032`.

Purpose:

- provision a dedicated DigitalOcean host for Hermes + the localhost HTTP JSON
  boundary + a Temporal-compatible proof deployment
- keep this host operationally separate from the paused OpenClaw rollback host
- make provisioning and teardown repeatable instead of chat-only

Current default:

- provider: DigitalOcean
- region: `tor1`
- size: `s-4vcpu-8gb`
- image: `ubuntu-24-04-x64`
- ssh key: `openclaw-bridge-do`

The provisioning script here is intentionally narrow: create the host, return
its droplet id and public IP, and preserve the result for follow-on setup.

Follow-on operator scripts:

- `bootstrap-system.ps1`
  installs Docker plus base host packages and creates the dedicated `hermes`
  runtime user
- `install-hermes.ps1`
  runs the official Hermes installer as the `hermes` user in non-interactive mode
- `sync-repo.ps1`
  uploads the current repo working tree to `/srv/openclaw_assistant_business`
  on the proof host for the local TypeScript boundary and service work
- `configure-owner-runtime.ps1`
  copies the owner-facing Telegram persona/config shape from the frozen
  OpenClaw baseline and writes a Hermes `.env` + `config.yaml` without storing
  secrets in git
- `install-gateway.ps1`
  installs the Hermes gateway as a system service running as the `hermes` user
- `stop-services.ps1` / `start-services.ps1`
  perform the `WP-032` proof-host rollback cutover by stopping or starting the
  local Hermes composite stack (`shopify-domain`, `policy-broker`,
  `temporal-dev`, `workflow-service`, `hermes-gateway`) and clearing any
  stop-time `failed` state before restart

DigitalOcean note:

- some API tokens can create droplets but cannot create tags
- `provision-droplet.ps1` now retries without tags when the token lacks
  `tag:create`
