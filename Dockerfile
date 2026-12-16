# syntax=docker/dockerfile:1

# ---- build: compile the static app
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- run: Caddy serves the app and proxies the LMS paths
FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
# Address of the LMS web port, e.g. http://192.168.1.20:9000
ENV LMS_URL=http://lms:9000
EXPOSE 8080
# Caddy needs no root to listen on 8080; run as the image's nobody user.
USER 65534:65534
ENV XDG_CONFIG_HOME=/tmp XDG_DATA_HOME=/tmp
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
