# The tracker contract — how the pipeline talks to any ticket system

Sonya, Natasha and Marya never call a tracker's tools directly. They ask for one of the
**operations** below. The adapter for the profile's `tracker.kind` (`mg-config get tracker.kind`)
says how to do each one:

| `tracker.kind` | Adapter |
|---|---|
| `linear` | `${CLAUDE_PLUGIN_ROOT}/shared/trackers/linear.md` |
| `jira` | `${CLAUDE_PLUGIN_ROOT}/shared/trackers/jira.md` |
| `github` | `${CLAUDE_PLUGIN_ROOT}/shared/trackers/github.md` |
| `gitlab` | `${CLAUDE_PLUGIN_ROOT}/shared/trackers/gitlab.md` |
| `markdown` | `${CLAUDE_PLUGIN_ROOT}/shared/trackers/markdown.md` (no tracker — tickets are local files) |
| anything else | the profile's `tracker.md` must define every operation below |

**Read the adapter once per phase, then the profile's `tracker.md` if it exists** (`$(mg-config path)/tracker.md`).
The profile file wins where they disagree: it holds team names, custom fields, the project to file
tickets in, and anything else about *your* tracker.

## Ticket keys
- The **ticket key** is whatever the tracker calls the ticket: `ENG-123` (Linear, Jira), `4821` or
  `#4821` (GitHub, GitLab issues). `mg-state` stores it upper-cased without `#`.
- Branch slugs come from the key (`mg-config slug <key>`): `ENG-123` → `eng-123`, `4821` → `issue-4821`.
- If the profile sets `tracker.ticket_pattern`, keys that don't match it are refused.

## Operations

| Op | Who | What it must return or do |
|---|---|---|
| **fetch** | Sonya Y0, Marya L0 | title, description, type (feature/bug), state, reporter/assignee, labels, parent and child tickets, related tickets, every comment, embedded images (read them), attachments, linked PRs/branches |
| **create** | any, **only after asking** | a new ticket from a drafted title, type, description and (if the tracker has one) project/team. Ask first with the full draft |
| **north-star** | Sonya Y3, Natasha N4 | write or replace a `## North Star` section at the **end** of the description, without touching text above it; then post a short comment `North Star v<k>: <what changed> — <why>, approved by <user>`. If the description can't be edited safely, post the block as a comment instead and say so |
| **comment** | Marya S5 (QA comment), any | post Markdown. Use the adapter's collapsible-section syntax for the "Agent notes" detail |
| **link-pr** | Marya L7, Natasha N5 (skip-mode) | attach the PR URL to the ticket (many trackers do this automatically from the branch name — the adapter says) |
| **upload-image** | Marya S5 | attach a screenshot so it renders in the comment. Not supported → list the screenshot paths in the comment's Agent notes |

## Rules for every adapter
- **Status moves are the user's.** Never move a ticket's state unless they ask in this conversation.
- **Never create, edit or delete** anything outside the ops above (no reassigning, relabelling or closing).
- **Read before you write:** fetch the current description right before a north-star write; never
  resend a whole description you read earlier.
- **No sensitive data** (the profile's `domain.md` → Sensitive data) in anything written to the tracker.
- **Mentions notify people.** Only @-mention someone the user asked you to.
- **Tool missing or not signed in** → say which op failed, give the user the text to paste themselves,
  and continue. Don't stall the pipeline on a tracker write.
