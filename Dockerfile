# syntax=docker/dockerfile:1
# Production image, deployed on the Kimsufi server with Kamal (kolok/kimsufi-infra).
# One process: the custom server (server.ts) serves Next.js and Socket.IO on :3000.
# At start the container applies the Drizzle migrations, then starts the server.
# Published to GHCR by .github/workflows/release.yml (label service=quizz, required by Kamal).

FROM node:22-alpine AS base
# pnpm through Corepack, at the version pinned by "packageManager" in package.json.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    HUSKY=0
RUN corepack enable
WORKDIR /app

# All dependencies: needed to build.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# Production dependencies only (next, socket.io, drizzle-orm, pg, tsx…).
# --ignore-scripts: skips `prepare` (husky, a dev dependency).
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts

FROM deps AS build
COPY . .
# Server modules are imported while collecting page data: build-only placeholder,
# never used to connect and not kept in the image.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build pnpm build \
 && rm -rf .next/cache

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/scripts/migrate.ts ./scripts/migrate.ts
COPY --from=build --chown=node:node \
     /app/server.ts /app/package.json /app/tsconfig.json /app/next.config.ts ./
USER node
EXPOSE 3000
CMD ["sh", "-c", "node_modules/.bin/tsx scripts/migrate.ts && exec node_modules/.bin/tsx server.ts"]
