# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# CuidaMás · imagen multi-stage
#   target "dev"     -> Metro / Expo dev server (Expo Go + web con hot reload)
#   target "runtime" -> build web estático (expo export) servido por nginx
# ---------------------------------------------------------------------------

ARG NODE_VERSION=24.11-slim
ARG NGINX_VERSION=1.29-alpine

# ---------- deps: instala node_modules desde el lockfile ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
ENV CI=1
RUN --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=package-lock.json,target=package-lock.json \
    --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# ---------- dev: servidor de desarrollo Expo ----------
FROM node:${NODE_VERSION} AS dev
WORKDIR /app
ENV NODE_ENV=development \
    EXPO_NO_TELEMETRY=1 \
    EXPO_USE_FAST_RESOLVER=1
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node . .
USER node
# 8081 = Metro bundler (Expo Go y web)
EXPOSE 8081
ENTRYPOINT ["npx", "expo", "start"]
CMD ["--lan"]

# ---------- build: exporta la versión web estática ----------
FROM node:${NODE_VERSION} AS build
WORKDIR /app
ENV NODE_ENV=production \
    EXPO_NO_TELEMETRY=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# La API key se pasa como BuildKit secret (no queda en capas ni en `docker history`).
# OJO: al ser EXPO_PUBLIC_*, Expo la incrusta en el bundle JS servido al navegador.
RUN --mount=type=secret,id=gemini_api_key,required=false \
    if [ -s /run/secrets/gemini_api_key ]; then \
      export EXPO_PUBLIC_GEMINI_API_KEY="$(cat /run/secrets/gemini_api_key)"; \
    fi && \
    npx expo export --platform web --output-dir dist

# ---------- runtime: nginx sin privilegios ----------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION} AS runtime
LABEL org.opencontainers.image.title="cuidamas-web" \
      org.opencontainers.image.description="CuidaMás · Seguimiento CRED y Vacunación con IA (DevFest Lima 2026)" \
      org.opencontainers.image.licenses="MIT"
COPY --link docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --link docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --link --from=build --chown=101:101 /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
