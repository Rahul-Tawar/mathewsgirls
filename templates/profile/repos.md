# Repos — per-repo rules the pipeline follows

`config.json` holds the machine-readable part (dir, base, PR target, setup, QA mode). This file holds
what an engineer would tell a new teammate about each repo. One section per repo key.

## `api` (my-api)
- **What it is:** <one line — e.g. the public REST API and background workers>
- **House patterns:** `my-api/CLAUDE.md` → <sections worth reading at design time>. Example module to copy: <path>.
- **Check commands (Natasha N3, on the branch and on the base):**
  - typecheck: `<e.g. npx tsc --noEmit>`
  - lint (touched files): `<e.g. npx eslint <files>>`
  - build: `<…>`
  - migrations both ways on a scratch DB: `<…>` (if the PRD has a migration)
- **Tests:**
  - targeted: `<e.g. npm test -- <paths>>`
  - integration: `<e.g. npm run test:integration -- <file>>` (needs Docker?)
  - CI's exact command: `<from .github/workflows/…>` — Marya runs it last
  - **never run:** `<e.g. bare npm test (runs 40 min of e2e) / the server entrypoint that starts workers>`
- **Review skills it ships:** `<e.g. /code-review, /security-review in .claude/skills>` and how their labels map to Critical/Warning/Nit.
- **Local-only files (never commit):** `<e.g. *.local.test.ts>`
- **Migrations:** folder `<…>`, format `<…>`, never edit an applied one.
- **Quirks:** <anything that has bitten someone: shared ports, a generated client to rebuild, a monorepo package to build first>

## `web` (my-web)
…
