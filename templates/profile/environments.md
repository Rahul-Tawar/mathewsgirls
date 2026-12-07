# Environments

## Your own servers — never touch
The dev servers the user runs from their main checkouts. Check a port with
`lsof -nP -iTCP:<port> -sTCP:LISTEN` before starting anything; never stop their process.
| Server | Port |
|---|---|
| <api> | <3000> |

## Local QA stack (Marya L5/L6)
- **Start / stop / status:** `config.json` → `qa.local_up` / `qa.local_down` / `qa.local_status`.
- **Isolation:** <scratch DB name pattern, cache DB, ports used (+10 offset?), how secrets are overlaid unread>
- **Frontends:** <which app on which QA port; how the tenant is chosen (subdomain?)>
- **Sign-in locally:** <how OTP / magic links work locally — e.g. a dev bypass code in the env, named not valued>

## Test accounts (no passwords here)
| Env | Account (role, not a personal address if you can) | Use for |
|---|---|---|
| local | <admin@example.test> | <…> |
| stage | <the user's own session> | <…> |

## Shared environment ("stage")
- **What it is:** <staging / QA / preview — hosts per app>
- **Deploy workflows:** <per repo: workflow name, branch, where migrations run>
- **Proving a deploy is live:** <per repo: e.g. GET https://api.stage.example.com/health → data.version contains the SHA; frontends: grep the main bundle>
- **Logs:** <how to read them, e.g. `aws logs tail <group> --since 25m --profile <p>` — the profile name, never keys>
- **Writes:** one consent question listing every write; label records `QA-<TICKET>`.

## Traps
- <e.g. the session expires overnight>
- <e.g. a per-session rate limit of 300 req/15 min>

## App facts (for frontend QA)
- <routes, where things live, quirks: tables are divs, editors are in iframes, a disabled route>

## Release flow
- <how merged work reaches production — e.g. weekly stage → main release; hotfix: branch from main, PR to stage first, then the same branch → main>
