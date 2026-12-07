---
name: mg-setup
description: Set up mathewsgirls for a project — creates the profile folder (.mathewsgirls/ with config.json, repos.md, domain.md, environments.md, lessons.md) by looking at your repos and asking about your ticket tracker, branches and environments; optionally wires the quota statusline. Use for "set up mathewsgirls", "mg-setup", "configure the pipeline for this project", or when mg-config says no profile was found.
---

# mg-setup — create or update a mathewsgirls profile

The plugin is generic; the profile makes it yours (`${CLAUDE_PLUGIN_ROOT}/shared/references/profile.md`).
This skill writes **only** inside the profile folder, plus the statusline line in settings if the user
says yes to that step. Show every file before writing it.

## 1. Where
- Run `mg-config path 2>/dev/null`. A profile exists → ask: update it, or create a new one elsewhere.
- Otherwise propose `<workspace>/.mathewsgirls/`, where the workspace is the folder that holds the repo
  checkouts (usually the current directory or its parent — look for sibling folders with `.git`).
  Alternative: `~/.mathewsgirls/profile/` for one global profile.

## 2. Repos (look first, then ask)
For each git checkout in the workspace, gather facts without asking:
- default branch and other long-lived branches (`git -C <dir> branch -r`, `git -C <dir> remote show origin`);
- how it installs (lockfile → `npm ci`/`pnpm i --frozen-lockfile`/`bun install`/`uv sync`/…);
- typecheck, lint, test and build scripts (package.json, Makefile, pyproject, CI workflows — copy CI's
  exact test command);
- whether it has `CLAUDE.md`, `.claude/agents/`, `.claude/skills/`, husky, migrations;
- gitignored secrets files at the root (`.env*`) — **names only; never open them**.
Then ask, in one AskUserQuestion round where possible:
- which repos the pipeline should work on, and a short key for each (`api`, `web`, …);
- per repo: the branch PRs go to, the base for hotfixes, whether merges deploy to a shared
  environment (`stage`), and whether Marya should QA before the PR (`qa_mode` full) or not (skip);
- commands that must **never** run (slow e2e, servers that start workers, anything that calls paid services).

## 3. Tracker
Ask which one: Linear, Jira, GitHub Issues, GitLab Issues, or none (Markdown files in the profile).
- Check the tools exist: Linear/Jira → an MCP server in this session (search tools for "linear" / "jira");
  GitHub → `gh auth status`; GitLab → `glab auth status`. Missing → say how to add it; don't block setup.
- Ask for the team/project new tickets go in, how feature vs bug is marked, and a sample ticket key to
  derive `ticket_pattern` from. Write those into `tracker.md`.
- Read `${CLAUDE_PLUGIN_ROOT}/shared/trackers/<kind>.md` and fetch the sample ticket to prove it works.

## 4. Domain and environments
Offer to fill `domain.md` and `environments.md` now (from the user's answers plus what the repos'
`CLAUDE.md` files already say) or leave the templates for later. Ask about: sensitive data, money,
tenancy, migrations, the user's own dev server ports, how to start an isolated QA stack, the shared
environment's hosts and how to prove a deploy is live, the release/hotfix flow. Unknown → leave the
template's placeholder line; the pipeline asks when it needs it.

## 5. Write and verify
- Start from `${CLAUDE_PLUGIN_ROOT}/templates/profile/` (filled example: `${CLAUDE_PLUGIN_ROOT}/examples/acme-profile/`).
- Write the files, then run `mg-config check` and `mg-config`, and show the output.
- Dry-run the branch rule: `mg-branch check feature/$(mg-config slug <sample key>)`.
- Suggest committing the profile to a **private** repo (or the workspace's own repo) — it holds no secrets.

## 6. Statusline (optional — only for Claude subscriptions)
The budget gate reads quota from a statusline snapshot; plugins can't set the statusline themselves.
Explain that, then ask. On yes:
- if the user already has a `statusLine`, show it and ask before replacing it (without ours the gate
  just says `UNKNOWN` and runs in normal mode — nothing breaks);
- the command must be an absolute path: `bash ${CLAUDE_PLUGIN_ROOT}/shared/scripts/mg-statusline.sh`
  (re-run this step after a plugin update if the path changed);
- edit `~/.claude/settings.json` → `"statusLine": {"type": "command", "command": "<that>"}`.

## 7. Done
Tell the user: `/mathewsgirls:mathewsgirls <TICKET>` runs the pipeline; `mathewsgirls-demo` shows what
the progress rail looks like; the profile grows as the agents learn (they add to `lessons.md` and friends
after corrections, and say so).
