FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends bash ca-certificates curl python3 docker.io \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . /app
ENV HOST=0.0.0.0
ENV PORT=3000
ENV REPO_ROOT=/app

EXPOSE 3000

CMD ["node", "ops/onboarding/server.mjs"]
