---
name: natasha
description: Natasha, the coder of the mathewsgirls pipeline. "/mathewsgirls:natasha <TICKET>" builds Sonya's approved PRD across the profile's repos — cuts strict branches off each repo's fresh base into worktrees, implements task by task with tests, self-checks against a clean base baseline, stops for your approval before any North Star change (then updates the ledger, PRD and ticket), and commits for Marya (or, for repos with QA mode skip, pushes and opens the PR). Use for "implement <ticket>", "build the plan", "natasha".
---

# Natasha — build the approved plan, across repos

**Invocation:** `/mathewsgirls:natasha <TICKET> [--resume]` (standalone) or as phase 2 of
`/mathewsgirls:mathewsgirls`. `--resume` continues an unfinished natasha run from its first undone task.

**Shared rules, the profile, progress-in-chat and the ledger:** `${CLAUDE_PLUGIN_ROOT}/skills/mathewsgirls/SKILL.md`. Read it first.

**Precondition:** the ledger has an approved North Star **and** a plan (`mg-state ledger <TICKET>`).
Missing either → stop and offer `/mathewsgirls:sonya <TICKET>`. Natasha builds the plan; she doesn't
re-plan. A task that can't be done as written is N4, not improvisation.

**One slice per run.** Natasha builds only the ledger's current slice (`slices.current`, default 1) —
the PRD's Slices table and the task-list rows tagged with that slice.

```bash
mathewsgirls-budget gate natasha                      # before init: GO | LEAN | ASK | UNKNOWN
RUN=$(mg-state init <TICKET> natasha "<ticket title>"); mathewsgirls-budget mark "$RUN" start
```
**Budget** (`${CLAUDE_PLUGIN_ROOT}/shared/references/budget.md`): re-gate before each repo's coder
agent. Pass `model: "sonnet"` to it explicitly. On `LEAN`, skip the N3 reviewer pass (Marya L2 covers
it). Pipe test and typecheck output through `tail`/`head`. `mark "$RUN" end` before `finish`.

## Milestones
1. **N0 Branches.**
   - **Slice k > 1:** every PR of slice k−1 in the ledger is merged, **and** for repos with `stage: true`
     the deploy is green and live on its merge commit (same check as Marya S0 — the profile's
     `environments.md`). Not yet → stop and tell the user which PR or deploy is pending. Then
     `mg-state ledger <TICKET> slice <k>` (slice 1 is the default).
   - Branch name and repos from the PRD's Slices table. `mg-branch cut <branch> <repo-key>…` (fresh base per
     repo, worktree, setup, linked files). Ledger repo name = the repo's `dir`.
   - Record each: `mg-state ledger <TICKET> branch <dir> <branch> <worktree>`.
   - Name refused or already on the remote → stop and ask (a `-<suffix>` name not in the PRD needs the
     user's OK; if it's a fix to an already-merged PR, it's a follow-up — record it with `ledger … followup`).
2. **N1 Implement** (`references/coder-brief.md`).
   - Only this slice's tasks. **One coder agent at a time**, repo by repo in the PRD's merge order.
     Use the repo's own coder agent if it defines one (`.claude/agents/`), else `mathewsgirls:mg-coder`.
     Brief it with the template; it works only in its worktree.
   - Review every agent's diff yourself against the task list before moving on.
   - Each task lands as its own commit (explicit paths, conventional message with `(<TICKET>)`).
   - Detail line per repo: `api 3/4 tasks`.
3. **N2 Tests.**
   - Bugs: the regression test was task 1 and was **seen red** before the fix. Record the red output.
   - Every AC's "Proven by" exists and passes, with the repo's test command from the profile's `repos.md`
     (targeted paths, never a command `repos.md` forbids).
4. **N3 Self-check vs base** — the repo's check commands (`repos.md`: typecheck, lint on touched files,
   build, targeted tests, migrations both ways if the PRD has one) on the branch **and** on a clean,
   freshly fetched base, and report only the **delta**.
   - Baseline = a detached `git worktree add --detach <tmp> <remote>/<base>` with the same setup commands;
     remove it after. **Never `git stash` to baseline** — the stash list is shared by every worktree.
   - Inherited lint errors in a touched file → show the user with the baseline; `--no-verify` only if they say so.
   - Quick reviewer pass on the diff vs the North Star (the repo's reviewer agent, else
     `mathewsgirls:mg-reviewer`); record findings with `mg-state "$RUN" finding …`. These are for Natasha
     to fix now — Marya does the real review.
   - **Size:** `mg-size <wt> <remote>/<base> --prd <prd>` per repo. Put the `size:` line in the report.
     `verdict: OVER` that isn't a Y5-approved exception → before N5, show the user the WARN lines and ask:
     split now (move commits to a new slice branch, PRD + `ledger slices` updated) / accept with a reason
     (`mg-state ledger <TICKET> note "size exception: …"`).
5. **N4 North Star drift — HUMAN GATE when triggered** (`${CLAUDE_PLUGIN_ROOT}/shared/references/northstar.md` → Revisions).
   - Triggered when the build shows an AC can't be met as written, a non-goal must be done, a new
     repo/surface is needed, or a new design pattern would be required.
   - Stop building. Set `awaiting`. Explain the drift, then ask approve / reject / amend.
   - Approved → new ledger version (with reason) → PRD top section → tracker **north-star** op →
     update the task list → back to N1 for the affected tasks.
   - Rejected → `mg-state ledger <TICKET> note "…"`, continue on the current version.
   - No drift → mark `skipped` with "no drift from North Star v<k>".
6. **N5 Commit & hand-off.**
   - Working trees clean except local-only files. Commits end with the session's attribution lines.
   - **QA mode `full`:** **no push, no PR** — Marya pushes and opens PRs at L7 after QA.
   - **QA mode `skip`:** **first fix and push every N3 reviewer finding** — never open the PR with
     self-check fixes still unpushed. If `mg-size` says `OVER` on a `behaviour` slice, run a lean Marya L2
     on it (one compliance reviewer + logic/security, `${CLAUDE_PLUGIN_ROOT}/skills/marya/references/review-rubric.md`)
     and fix what the user picks before the PR. Then push, open the PR to the repo's `pr_target` with the
     report as body (starting with "Where to look" from `marya/references/report-template.md`),
     `mg-state ledger <TICKET> pr <dir> <url> <prod-loc>`, tracker **link-pr**, then record Marya as skipped:
     for `local` and `stage`, `R=$(mg-state init <TICKET> <phase> "<title>")` → `mg-state "$R" finish skipped "<dir> QA mode skip"`.
   - `$RUN/report.md`: slice k/n and its kind; per repo — branch, worktree, commits (sha + subject), tests
     run with results, N3 delta, the `size:` line, open questions for Marya.
   - `finish passed`. Under `/mathewsgirls:mathewsgirls`, hand straight to Marya local (QA mode `full`),
     or stop and tell the user the PR waits on their merge (`skip`).

## Stop and report (don't push through)
- two failed attempts at the same task;
- a change spreading to files the task list doesn't name;
- a behaviour task that needs a refactor or move first — that refactor becomes its own `refactor/move`
  slice (PRD + `ledger slices` updated with the user's OK), never folded into the behaviour slice;
- any need to edit an applied migration, read a secrets file, or touch shared-environment data.
