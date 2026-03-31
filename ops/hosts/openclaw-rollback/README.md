# OpenClaw Rollback Host

This directory holds the operator surface for the paused hardened OpenClaw host
that remains intact under `D015` as the rollback target while Hermes proof work
runs on a dedicated separate host.

The purpose is intentionally narrow:

- stop current host services cleanly before Hermes proof execution
- restart them cleanly if rollback is required
- keep the current host shape reproducible and explicit in repo docs

Current rollback host:

- provider: DigitalOcean
- name: `openclaw-hardened-wp016`
- public IP: `143.110.219.117`

The scripts here operate only on service/container lifecycle. They do not
destroy the host, delete volumes, or remove tenant state.

Workstation wrappers:

- `stop-services.ps1`
  uploads and executes `stop-services.sh` on the hardened rollback host
- `start-services.ps1`
  uploads and executes `start-services.sh` on the hardened rollback host
