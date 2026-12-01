# =====================================================
# Stage 1: install deps + build the UI
# =====================================================
FROM node:20-alpine AS build

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package*.json ./
COPY api/package*.json ./api/
COPY ui/package*.json ./ui/

RUN npm install --workspaces --include-workspace-root --no-audit --no-fund

COPY api ./api
COPY ui ./ui
COPY scripts ./scripts
COPY nginx ./nginx

RUN npm run build:ui

RUN npm prune --workspaces --include-workspace-root --omit=dev --omit=optional

# =====================================================
# Stage 2: runtime (node api + nginx serving the built UI)
# =====================================================
FROM node:20-alpine AS runtime

RUN apk add --no-cache nginx

WORKDIR /app
COPY --from=build /app /app

ENV APP_ROOT=/app
ENV NODE_ENV=production

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD wget -q -O- http://127.0.0.1:8080/api/health || exit 1

CMD ["node", "scripts/start.js"]
