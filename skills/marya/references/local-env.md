# Local QA environment (L5/L6)

The plugin doesn't know how your apps start. The profile does:
- `config.json` → `qa.local_up`, `qa.local_down`, `qa.local_status` — commands (with `{ticket}` and
  `{worktree:<repo-key>}` placeholders you substitute, run from the workspace folder — `mg-config workspace`)
  that start/stop an **isolated** QA stack;
- `environments.md` → **Your own servers** (never touch), **Local QA stack** (how it's isolated, ports,
  scratch database, traps), **Test accounts**.

No `qa.local_up` → ask the user how to run the changed app against the worktree, then offer to write the
answer into the profile.

## What "isolated" must mean (check the profile's stack does this; say so if it doesn't)
| Piece | Requirement | Why |
|---|---|---|
| Database | a **scratch database** cloned or migrated for this ticket (e.g. `qa_<slug>`), never the dev DB | QA writes must not pollute the user's data |
| Cache/queues | a separate Redis DB / queue prefix, refused if not empty | sessions and jobs stay apart from the user's |
| Secrets | the main `.env` streamed through **unread**, with overrides appended (DB name, ports) | never read or print secrets |
| Migrations | applied to the scratch DB through the real runner, which must print the scratch DB's name before anything runs | tests the migration for real, and can't hit the wrong DB |
| Server | the HTTP app only, on a port offset from the user's — not background workers or schedulers | workers can call paid vendors, email, chat |
| Frontend | the dev server on an offset port, proxying the API to the QA backend | no CORS/backend changes needed |

## Probing the API without a browser
- Print the active database name at the top of every probe script. A probe that silently read the
  dev database is worse than no probe.
- Env-file loaders differ on duplicate keys (dotenv keeps the **last**, `node --env-file` keeps the
  **first**). Use the loader the stack's overrides were written for.
- Mint test sessions the way the repo's own integration tests do; write tokens to a `0600` file in the
  run folder, never to chat.
- Respect rate limits; send a browser User-Agent if the app has bot detection.
- **Shell traps (zsh):** never use `path` as a variable name (it's tied to `PATH`); unquoted `$VAR` doesn't
  word-split, so use arrays; `$VAR:s…` is a modifier, so write `${VAR}:…`.

## Side effects
Anything that costs money (live vendor calls), uploads files, or sends messages when you *read* it goes in
`environments.md` → Traps. Avoid it, or disclose it before doing it.
If a permission classifier refuses a step (e.g. seeding a scratch DB), don't retry around it — report it as not run.

## Pre-existing failures
Baseline every failure on an unmodified base in a separate detached worktree before blaming the branch.
Never `git stash` to baseline: the stash list is shared by every worktree.
