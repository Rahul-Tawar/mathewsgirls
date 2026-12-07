# The profile — where your project's knowledge lives

The plugin is generic. Everything about *your* repos, tracker, domain and environments lives in a
**profile**: a `.mathewsgirls/` folder, usually at the root of the workspace that holds your repo
checkouts. `mg-config path` prints the active one. `/mathewsgirls:mg-setup` creates it.

| File | Read by | Holds |
|---|---|---|
| `config.json` | the scripts, every phase | tracker kind and ticket pattern, branch types, repos (dir, base, hotfix base, PR target, setup, linked files, QA mode, stage yes/no), size budget, local QA commands |
| `repos.md` | every phase | per repo: the check commands (typecheck, lint, build), the test command and what never to run, where its house patterns are documented (usually its `CLAUDE.md`), review skills it ships, files that are local-only, its quirks |
| `domain.md` | Sonya Y1–Y3, Marya L2 | sensitive data that must never appear in logs/tickets/chat, money and precision rules, tenancy/scoping, migration rules, the domain glossary, edge cases worth probing, things that cost money or write when you read them |
| `environments.md` | Natasha N0, Marya L5–L6, S0–S5 | the user's own running servers and ports (never touch), how to start an isolated local QA stack, test accounts (no passwords), the shared pre-production environment: hosts, how to prove a deploy is live, how to read its logs, write-consent rules, traps; the release flow (how a hotfix reaches production) |
| `lessons.md` | Marya L2 (standing checks), Sonya Y1 | review checks learned from past defects in *this* codebase ("a new entity field must be added to mappers X and Y") |
| `tracker.md` (optional) | every tracker op | team/project names, custom fields, anything the adapter needs about your tracker |
| `tickets/` (markdown tracker only) | — | the tickets themselves |

**Templates:** `${CLAUDE_PLUGIN_ROOT}/templates/profile/`. **A filled example:**
`${CLAUDE_PLUGIN_ROOT}/examples/acme-profile/`.

## Rules
- **Keep secrets out.** The profile names env vars and secret *locations*, never values. It's safe to commit
  to a private repo; the plugin never writes secrets into it.
- **Learn into the profile, not the plugin.** After a user correction that's about this project, add it to
  `lessons.md`, `domain.md`, `repos.md` or `environments.md` (whichever fits) and tell the user which line
  you added. Corrections about the pipeline itself belong in memory.
- **The profile wins** over the plugin's defaults wherever they disagree (e.g. a repo with no linter).
