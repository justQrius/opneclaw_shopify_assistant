FROM node:22-bookworm-slim

WORKDIR /app

COPY --chown=node:node ops/onboarding/server.mjs ./server.mjs

ENV HOST=0.0.0.0
ENV PORT=3000

EXPOSE 3000

USER node

CMD ["node", "server.mjs"]
