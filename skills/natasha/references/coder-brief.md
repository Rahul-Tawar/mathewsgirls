# N1 — briefing a coder agent

One agent per repo, sequentially. It knows only what's in the brief, so the brief carries the plan,
not a pointer to "the plan". `subagent_type`: the repo's own coder agent if `.claude/agents/` in the
repo defines one, else `mathewsgirls:mg-coder`. Pass `model: "sonnet"`.

```
You are implementing <TICKET> in <repo dir> only. Work ONLY inside this worktree: <worktree path>.
Branch <branch> is already checked out there; don't switch, create or push branches.

North Star (approved v<k>):
<objective + the ACs this repo owns>

Slice <k>/<n> — kind: <refactor/move | schema/migration | behaviour | wiring/UI>. Size budget for this
repo's PR: ~<est> prod LOC (hard warning at <size_budget.prod_loc> prod LOC / <prod_files> prod files; tests don't count).

Your tasks, in order (from the approved PRD, <prd path>) — this slice only:
<rows of the Natasha task list for this repo and slice: task, files, proven by, done when>

House patterns to mirror (cite them back): <file:line list from the PRD's Design section>

Repo rules (from the profile's repos.md — copy the repo's section here verbatim):
<test command and what never to run, check commands, local-only files, migration folder, quirks>

Domain rules (from the profile's domain.md — the Sensitive data and Migrations sections):
<…>

Rules:
- Read <repo>/CLAUDE.md (and nested ones on the paths you touch) first and follow them. No new design
  patterns, dependencies or abstractions.
- Tests: only the repo's test command above, on targeted paths. Bugs: write the regression test first,
  run it, and paste the RED output before fixing.
- One commit per task: stage explicit paths only (never `git add <dir>`, `-A` or `.`); message
  `<type>(<scope>): <summary> (<TICKET>)`, ending with:
  <attribution lines from the session>
- Never read .env or any secrets file. Never edit an applied migration. Sensitive data never in logs,
  errors, audit payloads, fixtures or test names.
- If a task can't be done as written, or needs files the task doesn't name, STOP and report why —
  don't redesign.
- Stay inside this slice's kind. A refactor/move slice changes no behaviour (no test edits other than
  imports). A behaviour slice does no opportunistic refactors, renames or moves — if one is needed
  first, STOP and report it; it becomes its own slice.
- No reformatting of lines you didn't otherwise change.

Report back: per task — commit sha, files changed, test command + result (red then green for bugs),
anything you couldn't do and why.
```

## After it returns
- `git -C <wt> log --oneline <remote>/<base>..HEAD` and `git -C <wt> diff <remote>/<base>...HEAD --stat` — matches the task list?
- Read the diff. Anything off-plan → fix it or send it back with `SendMessage`, not a new agent.
- Run the "proven by" commands yourself before marking N1 done for that repo.
