FROM node:22-bookworm-slim AS base

WORKDIR /workspace

COPY apps/backend/package*.json ./apps/backend/
COPY apps/frontend/package*.json ./apps/frontend/

RUN cd apps/backend && npm install
RUN cd apps/frontend && npm install

COPY apps ./apps
COPY scripts ./scripts

EXPOSE 3001
EXPOSE 5173

CMD ["sh", "/workspace/scripts/start-dev.sh"]
