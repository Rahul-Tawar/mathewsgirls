# Environments — Acme Invoicing (fictional example)

## Your own servers — never touch
| Server | Port |
|---|---|
| api | 4000 |
| web | 5173 |

## Local QA stack
- `make qa-up` creates `qa_<slug>` from the dev DB template, runs pending migrations (prints the DB name first), starts the API on :4010 (HTTP only, no workers) and the web app on :5183 proxying `/api` to :4010.
- Sign-in locally: magic link is printed to the API log (`qa-status` shows the last one).

## Test accounts
| Env | Account | Use for |
|---|---|---|
| local | admin@acme.test (admin, org "Demo") | most flows |
| stage | Sam's own session | read-only probes |

## Shared environment ("stage")
- Hosts: `app.stage.acme.example`, `api.stage.acme.example`.
- Deploy: GitHub Actions "Deploy stage" on `develop`; migrations are its first job.
- Live proof: `curl https://api.stage.acme.example/version` → `sha` must contain the merge commit; web: grep `/assets/index-*.js` for a new string.
- Logs: `aws logs tail /acme/stage/api --since 25m --profile acme-stage`.

## Traps
- Stage sessions expire after 8 h.
- 300 requests / 15 min per session; park the browser on about:blank between batches.

## App facts
- Invoice list: `/invoices` (filters in the URL). Detail: `/invoices/:id`. The line-item table is a div grid; read cells by text.

## Release flow
- `develop` → `main` weekly release. Hotfix: `hotfix/inv-N` from `main`, PR to `develop` first, then the same branch → `main`.
