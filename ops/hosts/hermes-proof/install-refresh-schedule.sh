#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "install-refresh-schedule.sh must run as root" >&2
  exit 1
fi

if ! id -u hermes >/dev/null 2>&1; then
  echo "missing hermes user; run bootstrap-system.sh first" >&2
  exit 1
fi

if [[ ! -x /usr/local/bin/temporal ]]; then
  echo "missing /usr/local/bin/temporal; run install-workflow-service.sh first" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/.env ]]; then
  echo "missing /home/hermes/.hermes/.env; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

if [[ ! -f /home/hermes/.hermes/shopify-assistant.config.json ]]; then
  echo "missing /home/hermes/.hermes/shopify-assistant.config.json; run configure-owner-runtime.ps1 first" >&2
  exit 1
fi

set -a
source /home/hermes/.hermes/.env
set +a

schedule_id="${OWNER_REFRESH_BRIEF_SCHEDULE_ID:-owner-refresh-and-brief-daily}"
cron_expr="${OWNER_REFRESH_BRIEF_CRON:-0 9 * * *}"
interval_expr="${OWNER_REFRESH_BRIEF_INTERVAL:-}"
remaining_actions="${OWNER_REFRESH_BRIEF_SCHEDULE_REMAINING_ACTIONS:-}"
temporal_address="${TEMPORAL_ADDRESS:-127.0.0.1:7233}"
temporal_namespace="${TEMPORAL_NAMESPACE:-default}"
temporal_task_queue="${TEMPORAL_TASK_QUEUE:-owner-refresh-and-brief}"
schedule_timezone="${OWNER_REFRESH_BRIEF_TIMEZONE:-}"
actor_subject="${POLICY_BROKER_DEFAULT_SUBJECT:-${TELEGRAM_HOME_CHANNEL:-}}"
actor_channel="${POLICY_BROKER_DEFAULT_CHANNEL:-telegram}"

if [[ -z "$actor_subject" ]]; then
  echo "missing actor subject; expected POLICY_BROKER_DEFAULT_SUBJECT or TELEGRAM_HOME_CHANNEL in .env" >&2
  exit 1
fi

if [[ -z "$schedule_timezone" ]]; then
  schedule_timezone="$(python3 - <<'PY'
import json
from pathlib import Path

config = json.loads(Path("/home/hermes/.hermes/shopify-assistant.config.json").read_text(encoding="utf-8"))
timezone = str(config.get("timezone", "")).strip()
if timezone:
    print(timezone)
PY
)"
fi

if [[ -z "$schedule_timezone" ]]; then
  schedule_timezone="America/Toronto"
fi

if [[ -z "$interval_expr" && -z "$cron_expr" ]]; then
  echo "either OWNER_REFRESH_BRIEF_INTERVAL or OWNER_REFRESH_BRIEF_CRON must be set" >&2
  exit 1
fi

workflow_input="$(python3 - <<PY
import json
print(json.dumps({
    "actor": {
        "runtime": "temporal",
        "channel": "$actor_channel",
        "subject": "$actor_subject",
    },
    "input": {
        "triggeredBy": "cron",
    },
}))
PY
)"

if /usr/local/bin/temporal schedule describe --address "$temporal_address" --namespace "$temporal_namespace" --schedule-id "$schedule_id" >/dev/null 2>&1; then
  /usr/local/bin/temporal schedule delete --address "$temporal_address" --namespace "$temporal_namespace" --schedule-id "$schedule_id" >/dev/null
fi

create_args=(
  schedule create
  --address "$temporal_address"
  --namespace "$temporal_namespace"
  --schedule-id "$schedule_id"
  --workflow-id "${schedule_id}-workflow"
  --task-queue "$temporal_task_queue"
  --type ownerRefreshAndBriefWorkflow
  --time-zone "$schedule_timezone"
  --overlap-policy Skip
  --memo "scheduleType=\"owner-refresh-and-brief\""
  --input "$workflow_input"
)

if [[ -n "$interval_expr" ]]; then
  create_args+=(--interval "$interval_expr")
else
  create_args+=(--cron "$cron_expr")
fi

if [[ -n "$remaining_actions" ]]; then
  create_args+=(--remaining-actions "$remaining_actions")
fi

/usr/local/bin/temporal "${create_args[@]}"
/usr/local/bin/temporal schedule describe \
  --address "$temporal_address" \
  --namespace "$temporal_namespace" \
  --schedule-id "$schedule_id" \
  --output json
