# Branching and tickets — strict

## Ticket first
- **No branch without a ticket.** If the ticket doesn't exist: stop and ask the user. Give the proposed
  title, the type (feature or bug, which decides the branch prefix), the project/team if the tracker
  has one, and a two-line description. Create it (tracker op **create**) only after they answer.
- **Tracker writes the pipeline makes** (`tracker.md`): create (after asking), north-star (after
  approval), comment, link-pr, upload-image. Status moves are the user's unless they ask.

## Names (`mg-branch check <branch> [ticket]` enforces this)
`<type>/<ticket-slug>[-<suffix>]` — types from the profile's `branch.types` (default `feature`, `bugfix`,
`hotfix`), slug from `mg-config slug <ticket>` (`ENG-12` → `eng-12`, `#4821` → `issue-4821`).

| Type | When | Base | PR target |
|---|---|---|---|
| `feature/…` | feature / improvement | fresh `<remote>/<base>` | the repo's `pr_target` |
| `bugfix/…` | fix | fresh `<remote>/<base>` | the repo's `pr_target` |
| `hotfix/…` | **only when the user asks** for a production fix | fresh `<remote>/<hotfix_base>` | per the profile's `environments.md` → Release flow |

Base, hotfix base and PR target are per repo in the profile's `config.json` (`mg-config repo <key>`).

- **Suffix:** a lowercase kebab `-<slug>` names each slice of a multi-slice ticket, per the PRD's Slices
  table (`feature/eng-596-schema`, then `feature/eng-596-detail-header`). A single-slice ticket uses
  the plain name. The suffix also names a follow-up PR on a ticket whose branch already merged.
- **Same name everywhere:** the identical branch name in every repo the ticket touches (trackers link
  branches by the key in the name).
- **Never** cut from the currently checked-out branch, and never name a branch by the tracker's
  suggestion if it breaks the rule.
- **Hotfixes:** follow the profile's `environments.md` → Release flow exactly. If it says nothing,
  ask the user how hotfixes reach production before cutting one.

## One PR per slice (per repo)
Why: lines added and files touched predict defect-inducing changes, and reviewers catch less in
bigger diffs (`${CLAUDE_PLUGIN_ROOT}/docs/why-small-prs.md`).
- **Each slice in the PRD is its own PR in each repo it touches.** Budget per PR: the profile's
  `size_budget` (default ≤ ~400 prod LOC / ≤ ~10 prod files / ≤ 2 modules), measured by `mg-size`.
  Over budget only as a Y5 exception the user approved.
- **Sequential:** slice k+1 is cut from a fresh base only after slice k's PRs have **merged** (and, for
  repos with `stage: true`, **deployed green**) — Natasha N0 checks. No stacked branches unless the user
  asks for that ticket.
- **Ledger:** `mg-state ledger <T> slice <k>` before cutting slice k; branches, PRs and runs are tagged with it.
- **Every merged slice ships dark or complete:** the shared environment never shows a half-built
  feature (PRD "Ships dark how").
- **Fix on an open slice PR:** commit to that slice's branch and update its PR body. Don't open a new PR.
- **Fix after a slice merged** (any slice or ticket): a `-<suffix>` follow-up branch (or Marya S4's
  `bugfix/`) and **always** `mg-state ledger <T> followup <fix-pr> <original-pr> <stage-qa|ci|prod|self|other-engineer> "<one line>"`
  so `mg-state stats` can track the follow-up rate by size.
- **Hotfixes are never sliced.**
- **Put the merge order in the PR body** when PRs of one slice depend on each other.

## Worktrees (what `mg-branch cut` does — Natasha N0, Marya L0/S4)
- **Location:** `<workspace>/<worktrees_dir>/<branch-leaf>/<repo-dir>` (default `worktrees_dir`: `.worktrees`).
- **Setup:** the repo's `setup` commands from `config.json`, run inside the worktree (`$MAIN` = main
  checkout, `$WT` = worktree) — e.g. `npm ci` when branches change dependencies.
- **`link` paths** (e.g. `.env`, or `node_modules` to skip an install): symlinked to the main checkout by
  path, **never read or copied**, and kept out of `git status` via `info/exclude`.
- **husky:** if the repo uses it, its hooks are installed in the worktree (otherwise git silently runs no hooks there).
- **Refuses** to reuse a name that already exists locally or on the remote.
- **Cleanup after merge:** `git -C <main> worktree remove <wt>` and `git branch -D <branch>`. Offer it; don't do it unasked.

## Commits
- **Stage explicit paths** built from `git diff --name-only` of files you touched. Never `git add <dir>`, `-A` or `.`.
- **Conventional message** with the ticket key: `<type>(<scope>): <summary> (<TICKET>)`.
- **Pre-commit lint errors already in a touched file:** show them to the user with a baseline from a
  clean base worktree; use `--no-verify` only if they say so, and put the reason in the commit body.
- **Files the profile marks local-only** (`repos.md`) are never committed.
- **End every commit and PR** with the attribution lines the session specifies.
