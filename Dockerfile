# syntax=docker/dockerfile:1
# Build: docker build -t eva-dashboard .   Run: see docker-compose.yml
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PORT=8088 \
    CONFIG_PATH=/config/services.yaml
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/build ./build
# The setup check (npm run check) loads the app's parsers from source.
COPY scripts ./scripts
COPY app/lib ./app/lib
COPY app/server/config.server.ts app/server/kuma-normalize.ts app/server/glances-parse.ts app/server/url-check.ts ./app/server/
USER node
EXPOSE 8088
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8088)+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["npm", "start"]
