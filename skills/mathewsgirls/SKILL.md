---
name: mathewsgirls
description: End-to-end ticket pipeline for any ticket tracker (Linear, Jira, GitHub, GitLab, or plain Markdown) and any set of git repos. "/mathewsgirls:mathewsgirls <TICKET>" runs Sonya (fetch ticket → plan with you in the loop → North Star → sliced PRD) → Natasha (implement across repos in worktrees, North Star drift gate) → Marya local (review, triage, fixes, functional + real-UI QA → PRs) → you merge → Marya stage (post-deploy QA → QA comment on the ticket). Resumes from a per-ticket ledger. Use for "take <ticket> end to end", "mathewsgirls", "plan build and QA this ticket".
---

# mathewsgirls — Sonya plans, Natasha builds, Marya QAs

**Invocation:** `/mathewsgirls:mathewsgirls <TICKET>`. Each part is also its own skill:
`/mathewsgirls:sonya <TICKET>`, `/mathewsgirls:natasha <TICKET>`, `/mathewsgirls:marya local|stage <TICKET>`.
If the ticket is missing, ask. `<TICKET>` is your tracker's key: `ENG-123`, `PROJ-7`, `#4821`, `T-3`.

## Before anything: the profile
Run `mg-config`. No profile → stop and offer `/mathewsgirls:mg-setup` (it takes a few minutes and
writes nothing outside the profile folder). Then read, once per conversation:
- `${CLAUDE_PLUGIN_ROOT}/shared/references/profile.md` — what each profile file holds;
- the profile's `repos.md`, `domain.md` and `environments.md` (`$(mg-config path)/…`);
- `${CLAUDE_PLUGIN_ROOT}/shared/references/tracker.md` and the adapter for `mg-config get tracker.kind`.

The profile's `user` field (`mg-config get user`) is how to address the user; otherwise "you".

| Part | Skill | Milestones | Ends with | Human gates |
|---|---|---|---|---|
| **Sonya** — planner | `sonya` | Y0–Y5 | approved North Star (ledger + ticket) and PRD | Y2 concepts, Y3 North Star, Y4 new pattern (only if proposed), Y5 plan |
| **Natasha** — coder | `natasha` | N0–N5 | the current slice's committed branches (no PR, unless the repo's QA mode is `skip`) | N4 North Star drift (only if drifted), size over budget (only if over) |
| **Marya** — QA | `marya` | local L0–L7, stage S0–S5 | the slice's PRs / the QA comment on the ticket | L3 triage, S3 bugs |

**Slices** (`${CLAUDE_PLUGIN_ROOT}/shared/references/branching.md` → One PR per slice): Sonya splits the
plan into slices within the size budget, one kind each; Natasha → Marya local → user merges **loops once
per slice**; Marya stage runs once, after the last slice. Why: `${CLAUDE_PLUGIN_ROOT}/docs/why-small-prs.md`.

After each Marya local, **the user merges** (and the shared environment deploys, for repos with
`stage: true`). Stop there and tell them; resume with `/mathewsgirls:mathewsgirls <TICKET>` when they say it's merged.

**Repos with QA mode `skip`** (`mg-config repos`): Natasha pushes and opens the PR at N5 and records Marya
local + stage as `finish skipped`; the pipeline then waits only on the user's merge. **Repos with
`stage: false`** have no Marya stage: record it `skipped` once all their slices merged.

## Resume rule (what `/mathewsgirls:mathewsgirls <TICKET>` does)
Read the ledger: `mg-state ledger <TICKET>`. Then start at the first phase that has no **passed or
skipped** run (a `skipped` run counts as done — `finish skipped`, rail `⊘`):
1. no passed `sonya` run → Sonya;
2. let k = `slices.current` (default 1), n = `slices.total` (default 1). Runs and PRs below mean the
   ones tagged with slice k (untagged = slice 1);
3. no passed `natasha` run for slice k → Natasha (with `--resume` if one exists unfinished);
4. no passed `local` run for slice k → Marya local;
5. slice k's PRs not all merged → stop, tell the user which PRs wait on them;
6. k < n → Natasha for slice k+1 (its N0 checks the merge/deploy, then sets `slice k+1`);
7. no passed `stage` run → Marya stage (covers every slice);
8. everything passed → report the ledger summary; ticket status moves stay the user's.

Before each phase, run the budget gate (below) and say in one line which phase starts, why, and the
verdict (e.g. "Slice 1/3 merged, Natasha slice 2 next — budget GO, 5h 31%, weekly 12%"). Don't re-run a
passed phase unless the user asks.

## Subscription budget (every phase — `${CLAUDE_PLUGIN_ROOT}/shared/references/budget.md`)
On a Claude subscription, usage is a quota: a rolling 5-hour window plus a weekly limit, shared with
claude.ai. Running out mid-phase stalls the run until the reset.
- **Before `init`:** `mathewsgirls-budget gate <phase>`. `GO` → normal. `LEAN` → the lean column of
  budget.md, and say so. `ASK` → stop and AskUserQuestion with the reset times (wait / lean now / normal
  now). `UNKNOWN` → normal, and say the quota wasn't readable (normal on API billing, or no statusline set up).
- **After `init`:** `mathewsgirls-budget mark "$RUN" start`. **Before `finish`:** `mark "$RUN" end`.
- **Re-gate** before Natasha N1 for each repo, and before Marya L2 and L6.
- **Phase boundary:** context over 150K tokens, or a gate idle for more than an hour (cold cache) →
  tell the user `/clear` then `/mathewsgirls:mathewsgirls <TICKET>`. Never `/compact`; never steer into extra usage.

## Shared pieces (all on PATH while the plugin is enabled)
```bash
mg-config                                   # the active profile: workspace, tracker, repos
RUN=$(mg-state init <TICKET> <sonya|natasha|local|stage> "<ticket title>")
mg-state "$RUN" Y3 awaiting "Approve North Star v1"
mg-state "$RUN" finding critical C1 "<title>"
mg-state "$RUN" finish passed "<one line>"  # passed|failed|aborted|skipped
mg-state ledger <TICKET> [plan|northstar|branch|pr|note|slices|slice|followup ...]   # `mg-state` with no args for usage
mg-state stats                              # follow-up rate by PR size, across every ticket
mg-branch check|cut|where|base ...          # strict names + worktrees from the profile's repos
mg-size <worktree> <remote>/<base> [--prd <prd>]   # prod LOC / files / modules, WARNs
```
- **Fresh shells:** the Bash tool keeps no variables between calls. Re-set `RUN` in every call that needs
  it, and recover it from the ledger's `runs` list if you lose it.
- **Run state:** `~/.mathewsgirls/runs/<TICKET>-<phase>-<stamp>/` (`state.json`, `events.jsonl`,
  `report.md`, `screenshots/`). Only `mg-state` writes it. `MG_ROOT` overrides `~/.mathewsgirls`.
- **Ticket ledger:** `~/.mathewsgirls/tickets/<TICKET>/ledger.json`: plan path, North Star versions
  (`northstar/v<k>.md`), branches + worktrees, PRs, runs, decision notes. It's how one phase hands
  off to the next, including across sessions. **The PRD lives beside it** (`…/tickets/<TICKET>/prd.md`) —
  never inside a repo, so it can't be committed by accident.
- **References** (`${CLAUDE_PLUGIN_ROOT}/shared/references/`): `northstar.md` (the block, versions,
  drift), `branching.md` (ticket-first, strict names, worktrees, commits), `tracker.md` (the tracker
  ops), `budget.md` (quota gate, lean mode, model routing), `profile.md`.

## Show progress in this chat
Bash output isn't reliably shown to the user, so paste the rail into your own message:
1. After `init` and after **every** milestone status change, run `mathewsgirls-progress <TICKET> --md`
   (plain text, already in a ```text fence).
2. Paste it **verbatim as the first thing** in your next message, then your update. Don't retype or trim.
3. **Always** paste at a human gate (`awaiting`, before AskUserQuestion) and at `finish`. Not once per
   `finding`; never the same snapshot twice in a row.
4. `--phase <p>` shows the newest run of one phase; `--run <dir>` a specific run.

The second line of the snapshot is the whole pipeline: `Sonya ◉ ─ Natasha ▶ ─ Marya·local ○ ─ Marya·stage ○`.
Legend: `◉` done · `▶` running · `◆` waiting for the user · `✕` failed · `⊘` skipped · `○` pending.

**Optional live view:** `mathewsgirls-progress <TICKET>` in any terminal follows the ticket;
`mathewsgirls-demo [all|sonya|natasha|local|stage]` plays a fake run.

## Hard rules (every part)
- **Gates mean stop.** At `awaiting`, use AskUserQuestion and wait. Never approve on the user's behalf.
- **North Star changes need the user's approval first,** then ledger → PRD → ticket, in that order.
- **House patterns by default.** A design pattern the repo doesn't already use needs the user's explicit
  approval (Sonya Y4); Natasha never introduces one on her own.
- **Explain before asking.** Problem in plain words first, jargon defined at first use, an analogy or
  a concrete timeline for trade-offs. Then the question.
- **Small PRs:** one PR per slice per repo, within the profile's size budget, one kind of change;
  over budget only with the user's approval (Y5, or the N3/L3 size gate). Tests never count against it.
- **Every fix to an already-merged PR** gets `mg-state ledger <T> followup …`, whoever finds it.
  Re-check the numbers now and then with `mg-state stats`.
- **Ticket first, strict branch names, PRs to the repo's `pr_target`.**
- **Never:** read `.env` or any secrets file (link it by path, never open it); `git add <dir>`/`-A`; write to a
  shared environment without one consent list; move ticket status unless asked; anything the profile's
  `repos.md` lists under "never".
- **Sensitive data** (the profile's `domain.md`) never in logs, responses, errors, PRDs, tickets, PRs or this chat.
- **Claims need evidence:** command + output, file:line, screenshot path, or request/response.
- **After every user correction,** save the pattern: project facts → the profile (`profile.md` → Rules);
  pipeline behaviour → memory.
