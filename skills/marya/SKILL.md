---
name: marya
description: Marya, the QA of the mathewsgirls pipeline. "/mathewsgirls:marya local <TICKET>" = pre-merge QA (North Star → parallel code review with validators → triage gate → fixes → functional + real-UI frontend QA → PRs to each repo's target). "/mathewsgirls:marya stage <TICKET>" = post-deploy QA on your shared pre-production environment (deploy-is-live check → probes → bug gate → bugfix PRs → QA comment on the ticket). Works with any tracker and any repos in the profile. Use for "QA this ticket", "run local QA", "run stage QA", "marya".
---

# Marya — local (pre-merge) and stage (post-deploy) QA

**Invocation:** `/mathewsgirls:marya local <TICKET>` or `/mathewsgirls:marya stage <TICKET>` (standalone,
or phases 3 and 4 of `/mathewsgirls:mathewsgirls`). If the flavour or ticket is missing, ask.

**Shared rules, the profile, progress-in-chat and the ledger:** `${CLAUDE_PLUGIN_ROOT}/skills/mathewsgirls/SKILL.md`.
Read it first — it says how to paste `mathewsgirls-progress <TICKET> --md` after every milestone change.
Then read the profile's `environments.md` and `lessons.md` (`$(mg-config path)/…`).

```bash
mathewsgirls-budget gate local                      # or: stage — before init (budget.md)
RUN=$(mg-state init <TICKET> local "<ticket title>") # or: stage
mathewsgirls-budget mark "$RUN" start               # and `mark "$RUN" end` before finish
mg-state "$RUN" L2 running "4 reviewers + validators"
mg-state "$RUN" finding critical C1 "<title>"
mg-state "$RUN" L2 done "" '{"critical":1,"warnings":3,"nits":2}'
mg-state "$RUN" L3 awaiting "Pick which findings to fix"   # before every human gate
mg-state "$RUN" finish passed "QA found 6, fixed 4"
```
Write the report, findings and screenshots into `$RUN/`.

**Per repo, read its entry first:** `mg-config repo <key>` (base, PR target, QA mode, stage) and its
section in the profile's `repos.md` (checks, tests, review skills). A repo with `qa_mode: skip` normally has
both Marya phases recorded as skipped by Natasha; this skill still works on it when the user runs it by hand.
A repo with `stage: false` has no Marya stage: record `finish skipped "<dir> has no shared environment"`.

## Marya-specific rules
- **Frontend QA uses the real UI only:** `references/frontend-qa.md`. No injected scripts, overlays,
  cookies or browser-API stubs.
- **Gates mean stop.** Nothing gets fixed before the user picks it.
- **Baseline before blame:** re-run every failure on the unmodified base (a clean detached worktree,
  never `git stash`) before calling it "pre-existing".
- **Screenshots in the ticket's QA comment are shared-environment screenshots only**, never local ones.
- **Ticket status moves only when the user asks,** and never before the QA comment is posted.

## Local QA (pre-merge) — milestones L0–L7
1. **L0 Ticket & branches.**
   - Tracker op **fetch** (`${CLAUDE_PLUGIN_ROOT}/shared/references/tracker.md`).
   - **Current slice:** `slices.current` in the ledger (default 1). Local QA covers that slice's
     branches only; say "slice k/n (<kind>)" in the first status line.
   - **Ledger has branches (Natasha built it):** reuse the current slice's — `mg-state ledger <TICKET>` →
     worktrees. Check each is clean, and that `git fetch` + `git log <remote>/<base>..HEAD` matches Natasha's report.
   - **No ledger branches** (QA of someone else's work): no ticket → ask → create; then
     `mg-branch cut <branch> <repo>…` or check the PR's branch out in a worktree, and record it with
     `mg-state ledger <TICKET> branch …`.
   - Record the worktree paths in `$RUN/report.md`.
2. **L1 North Star.** Use the newest ledger version (`northstar/v<k>.md`) verbatim. Only if the
   ledger has none, derive it (`${CLAUDE_PLUGIN_ROOT}/shared/references/northstar.md`), show it, and
   record it as v1 once the user doesn't object.
3. **L2 Code review** (`references/review-rubric.md`).
   - Diff each worktree against its `<remote>/<base>`.
   - Independent subagents in parallel: compliance ×2, diff-only bugs, logic/security, plus the repo's
     own review skill if `repos.md` lists one (and a security review for auth/sensitive-data/money changes).
   - Re-check every finding with a validator against the North Star (batched — rubric).
   - Run the standing checks — **first the size-and-scope check** (`mg-size`), then the profile's
     `lessons.md`. A diff over budget gets its reviewers split by file group, and a Warning.
   - **Review depth by slice kind:** `refactor/move` and `schema/migration` → lean set (one compliance
     reviewer + diff-only + logic/security); `behaviour` and `wiring/UI` → full set.
4. **L3 Triage — HUMAN GATE.**
   - Bucket validated findings into Critical / Warning / Nit; explain each in plain language:
     file:line, failure scenario, proposed fix and its blast radius.
   - Set `awaiting`, then ask with multi-select, split into Critical, Warning and Nit questions.
     Fix only what's picked; record the rest as deferred.
   - **Size/scope Warning:** offer **split now** (move the out-of-slice commits to a new slice branch;
     PRD and `ledger slices` updated) or **accept with a reason** (`mg-state ledger <TICKET> note "size exception: …"`).
     Y5-approved exceptions are pre-accepted.
   - A finding that means the North Star itself is wrong → drift: follow `northstar.md` → Revisions
     (approval first); don't silently re-scope.
5. **L4 Fix loop.** For each picked finding: regression test first (red), minimal fix (green), one
   commit `fix(qa): <id> — <summary> (<TICKET>)`. Stop and report after 2 reverts or if a fix spreads beyond
   the finding's files.
6. **L5 Functional QA** (`references/local-env.md`).
   - Start the isolated local stack the profile describes (`mg-config get qa.local_up`, `environments.md` → Local QA stack).
   - API contract probes from the North Star, migrations both ways on a scratch database, targeted tests,
     integration suites.
   - **Then CI's exact test command** (from the repo's CI workflow), on the final commit and again after
     any L4/L5 fix. A hand-picked path list is never the last run — it misses suites CI runs.
7. **L6 Frontend QA** (`references/frontend-qa.md`) — only if a UI changed.
   - The user signs in themselves in the automation browser.
   - Real clicks and typing; screenshot every acceptance criterion into `$RUN/screenshots/`.
8. **L7 Report & PRs** (`references/report-template.md`).
   - Write `$RUN/report.md`, then stop the local stack (`qa.local_down`) — always, even after a failure.
   - Push and open one PR per repo **for this slice** to its `pr_target`. Body per `report-template.md`:
     **"Where to look" first** (riskiest hunks, reading order, what's mechanical, the `size:` line), then
     North Star, findings fixed/deferred, verification, merge order. `mg-state ledger <TICKET> pr <dir> <url> <prod-loc>`
     for each (prod-loc from `mg-size` on the final commit); tracker **link-pr**.
   - Wait for CI with `gh pr checks <n> --watch` (or the forge's equivalent) and report the result.
   - `finish`. Under `/mathewsgirls:mathewsgirls`, stop here: the user merges. If slices remain, the next one
     starts after the merge (and deploy) — Natasha N0.

## Stage QA (post-deploy) — milestones S0–S5 (`references/stage-qa.md`)
Runs **once per ticket, after the last slice** has merged (`slices.current == slices.total`), and covers
every slice's PRs on repos with `stage: true`. Earlier slices get only Natasha N0's deploy check.
1. **S0 Deploy check.** Every PR in the ledger (or linked on the ticket) is merged; each repo's deploy is
   green on its merge commit **and live** (the profile's `environments.md` → Proving a deploy is live);
   migrations ran (the deploy log names the file). Anything not deployed → `failed`, stop.
2. **S1 North Star.** Newest ledger version; else the newest local run's `report.md`; else derive it.
3. **S2 Probes.** Read-only first, through the user's own sessions. Before the first write, ask **one**
   consent question listing every write. Avoid the traps in `environments.md`.
4. **S3 Bug report — HUMAN GATE.** Per bug: evidence, root-cause hypothesis, this ticket's or
   someone else's. Set `awaiting`, ask which to fix.
5. **S4 Bugfix.** `bugfix/<slug>` (or `-<suffix>` if that name merged) via `mg-branch cut` off a fresh base.
   Regression test, fix, local re-verify (L5/L6 for just this fix), PR to `pr_target`
   (`ledger pr … <prod-loc>`), and record it against the PR that introduced the bug:
   `mg-state ledger <TICKET> followup <fix-pr> <original-pr> stage-qa "<one line>"` (that PR may be another
   ticket's — record it under that ticket). The user merges.
6. **S5 Re-verify & record.** After the deploy, re-run only the failed checks. Post the QA comment
   (tracker op **comment**, `report-template.md` → QA comment; screenshots via **upload-image**, cropped
   per `domain.md` → Sensitive data). Then `finish`.

## Reuse, don't rebuild
- **Browser automation:** whatever this session has — e.g. gstack's `browse`, a Playwright MCP server,
  or Claude in Chrome. The profile's `qa.browser` names the preferred one. The rules in
  `frontend-qa.md` apply to all of them.
- **CI waits:** `gh pr checks <n> --watch` (GitHub) / `glab ci status --live` (GitLab).
- **Repo review skills and gates:** whatever `repos.md` lists (e.g. a repo's own `/code-review`, a
  security-review skill, pre-push hooks). Don't duplicate what the repo's hooks and CI already enforce.
