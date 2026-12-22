# Quizz — development commands. Run `make help` for the list.
SHELL := /bin/sh
.DEFAULT_GOAL := help

# pnpm (version pinned by "packageManager" in package.json). Falls back to
# Corepack, bundled with Node 22, when pnpm is not installed globally.
PNPM := $(shell command -v pnpm >/dev/null 2>&1 && echo pnpm || echo corepack pnpm)
IMAGE ?= quizz

.PHONY: help setup env install db-up db-down db-logs db-reset wait-db migrate migrate-dev seed dev build start test test-watch e2e e2e-install docker-build docker-up docker-down lint lint-fix format format-check fix typecheck verify check clean

help: ## Show this help
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: env install db-up wait-db migrate seed ## First-time setup: .env, deps, database, migrations, seed
	@echo "\n✅ Setup done. Run 'make dev' then open http://localhost:3000"

env: ## Create .env from .env.example
	@./scripts/init-env.sh

install: ## Install dependencies (pnpm, frozen lockfile)
	$(PNPM) install --frozen-lockfile

db-up: ## Start PostgreSQL (docker compose)
	docker compose up -d db

wait-db:
	@./scripts/wait-db.sh

db-down: ## Stop PostgreSQL
	docker compose down

db-logs: ## Stream database logs
	docker compose logs -f db

db-reset: ## Drop the database volume, re-apply migrations and seed (destructive)
	docker compose down -v
	$(MAKE) db-up wait-db migrate seed

migrate: ## Apply migrations (production-safe)
	$(PNPM) db:migrate

migrate-dev: ## Generate a migration from schema changes (name=<migration_name>), then apply it
	$(PNPM) exec drizzle-kit generate $(if $(name),--name $(name),)
	$(PNPM) db:migrate

seed: ## Seed the demo account and two public quizzes
	$(PNPM) db:seed

dev: db-up wait-db ## Start the database and the dev server (Next.js + Socket.IO)
	$(PNPM) dev

build: ## Production build
	$(PNPM) build

start: ## Start the production server (after build)
	$(PNPM) start

test: ## Unit tests (Vitest)
	$(PNPM) test

test-watch: ## Unit tests in watch mode
	$(PNPM) test:watch

e2e-install: ## Download the Playwright browser (once)
	$(PNPM) exec playwright install chromium

e2e: db-up wait-db ## End-to-end tests (Playwright; starts its own server on :3100, or E2E_PORT)
	$(PNPM) e2e

docker-build: ## Build the production image (linux/amd64, as deployed on Kimsufi)
	docker build --platform linux/amd64 -t $(IMAGE) .

docker-up: env ## Run the production image locally (db + app on :3000)
	docker compose --profile app up --build -d

docker-down: ## Stop the Docker app and database
	docker compose --profile app down

lint: ## ESLint
	$(PNPM) lint

lint-fix: ## ESLint with auto-fix
	$(PNPM) lint:fix

format: ## Prettier (write)
	$(PNPM) format

format-check: ## Prettier (check only)
	$(PNPM) format:check

fix: ## Auto-fix: Prettier + ESLint --fix
	$(PNPM) format && $(PNPM) lint:fix

typecheck: ## TypeScript
	$(PNPM) typecheck

verify: ## Typecheck + format check + lint + unit tests (same as the agent Stop hook)
	$(PNPM) verify

check: verify ## Alias for verify (pre-push / CI)

clean: ## Remove build artefacts
	rm -rf .next coverage test-results playwright-report tsconfig.tsbuildinfo
