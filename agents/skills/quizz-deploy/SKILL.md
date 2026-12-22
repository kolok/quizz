---
name: quizz-deploy
description: >-
  Quizz production delivery: multi-stage Dockerfile (custom server run with tsx, migrations at start),
  local image test, GHCR release workflow, Kamal deployment on the Kimsufi server through kolok/kimsufi-infra.
  Use when changing the Dockerfile, env variables, health check, release workflow or deployment.
---

# Quizz — Docker image & deployment

## Image (`Dockerfile`)

- `node:22-alpine`, pnpm via Corepack. Stages: `deps` (all deps) → `build` (`pnpm build`, placeholder
  `DATABASE_URL`, `.next/cache` removed) ; `prod-deps` (`--prod --ignore-scripts`) ; `runtime` (user `node`).
- Runtime copies: `node_modules` (prod), `.next`, `public`, `src`, `drizzle`, `scripts/migrate.ts`,
  `server.ts`, `package.json`, `tsconfig.json` (tsx needs the `@/` alias), `next.config.ts`.
  No `output: "standalone"`: it does not trace a custom server.
- `CMD`: `tsx scripts/migrate.ts && exec tsx server.ts`; listens on **3000**. Only env var:
  `DATABASE_URL`. Health check: `GET /up` (200 when the database answers).
- New runtime file or folder (read at runtime) ⇒ add a `COPY` in `runtime`.

```bash
make docker-build                 # linux/amd64, as on the server
make docker-up / make docker-down # image + Postgres via docker compose (profile "app")
```

## Release (`.github/workflows/release.yml`)

After a green CI on `main`: builds `ghcr.io/<owner>/quizz:<sha>` and `:latest` (linux/amd64, label
`service=quizz`, required by Kamal), then dispatches `deploy-quizz` with the sha to `kolok/kimsufi-infra`
if `INFRA_DISPATCH_TOKEN` is set (fine-grained token, Contents read/write on kimsufi-infra).

## Kimsufi (`kolok/kimsufi-infra`, Kamal)

Same pattern as mydoc there: `quizz/config/deploy.yml` + `quizz/.kamal/secrets` + a deploy workflow
running `kamal deploy --skip-push --version <sha>`.

- One `web` role, `proxy.app_port: 3000`, `healthcheck.path: /up`, `ssl: true` on the quizz domain;
  `buffering.responses: false` (Next.js streaming; WebSockets go through kamal-proxy).
- Accessory `db` (`postgres:17-alpine`, no published port, volume for the data); secret
  `DATABASE_URL=postgres://quizz:$QUIZZ_DB_PASSWORD@quizz-db:5432/quizz`.
- Running games are in memory: a deploy ends them. Deploy between sessions.
