FROM node:22-bookworm-slim

ARG OPENCLAW_VERSION=2026.3.2

RUN apt-get update \
  && apt-get install -y --no-install-recommends bash ca-certificates git procps tini \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g "openclaw@${OPENCLAW_VERSION}"

WORKDIR /opt/openclaw_assistant_business
COPY . /opt/openclaw_assistant_business
RUN chmod +x /opt/openclaw_assistant_business/ops/containers/openclaw-tenant/entrypoint.sh \
  && chmod -R u=rwX,go=rX /opt/openclaw_assistant_business

RUN mkdir -p /srv/tenant/.openclaw /srv/tenant/tmp \
  && chown -R node:node /opt/openclaw_assistant_business /srv/tenant

ENV HOME=/srv/tenant

USER node

ENTRYPOINT ["/usr/bin/tini", "--", "/opt/openclaw_assistant_business/ops/containers/openclaw-tenant/entrypoint.sh"]
