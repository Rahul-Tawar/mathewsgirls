# Repos — Acme Invoicing (fictional example)

## `api` (acme-api)
- **What it is:** Express + Postgres REST API and BullMQ workers.
- **House patterns:** `acme-api/CLAUDE.md` → Architecture, Errors, Migrations. Copy `src/modules/customers/` for a new module.
- **Checks:** `npx tsc --noEmit` · `npx eslint <touched files>` · migrations: `npm run migrate:up && npm run migrate:down && npm run migrate:up` against `DATABASE_NAME=qa_<slug>`.
- **Tests:** `npm test -- <paths>` (add `--forceExit` for suites that import the app) · integration: `npm run test:integration -- <file>` (Docker) · CI: `npm run test:ci`.
  **Never run:** bare `npm test` (it includes e2e against stage) · `npm run start:worker` (sends real emails).
- **Review skills:** `/code-review` (CRITICAL/WARNING/NIT = ours).
- **Migrations:** `src/migrations/*.ts`, one file with `up` and `down`.

## `web` (acme-web)
- **What it is:** React + Vite single-page app.
- **Checks:** `npx tsc --noEmit -p .` · `npm run build`.
- **Tests:** `npm test -- <paths>`. Never commit `*.local.test.tsx` (gitignored scratch tests).

## `cli` (acme-cli)
- QA mode `skip`: Natasha opens the PR herself. No stage. `npm run verify` is the whole check.
