<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
    <img alt="mathewsgirls" src="assets/logo-light.svg" width="480">
  </picture>
</h1>

**A ticket-to-PR pipeline for Claude Code, with you at every decision that matters.**

Three agents take a ticket from your tracker to merged, QA'd code:

| | Agent | Does | Stops for you at |
|---|---|---|---|
| 🧭 | **Sonya** — planner | fetches the ticket, finds every real call-site, explains unfamiliar concepts, writes a testable **North Star**, designs with your repo's own patterns, splits the work into **small PRs** | concepts, North Star, any new pattern, the plan |
| 🛠 | **Natasha** — coder | cuts strict branches into **git worktrees** across repos, implements task by task with tests, self-checks against a clean baseline | any change to the North Star, an over-budget PR |
| 🔍 | **Marya** — QA | parallel code review + validators, fixes only what you pick, functional + real-UI QA, opens PRs with a "where to look" map; after deploy, proves it's live and probes it | which findings to fix, which bugs to fix |

It works with **any ticket system** — Linear, Jira, GitHub Issues, GitLab Issues, or plain Markdown files —
and **any set of git repos**. Everything specific to your project lives in a small **profile** you own.

```
mathewsgirls · INV-212 · Marya · local (pre-stage)  ▶ running
Sonya ◉ ─ Natasha ◉ ─ Marya·local ▶ ─ Marya·stage ○
███████████████░░░░░░░░░ 5/8  12m 40s  ·  Credit notes on the invoice page
  ◉  L0  Ticket & branches
  ◉  L1  North Star
  ◉  L2  Code review            2 critical · 3 warnings · 1 nit
  ◉  L3  Triage (your call)     fix C1 C2 W1
  ▶  L4  Fix loop
```

## The ticket remembers, so your chat doesn't have to

**Engineer A** (two monitors, forty open tabs) picks up **INV-212** on a Monday: *credit notes on the
invoice page*. They type `/mathewsgirls INV-212`, and Sonya reads the ticket, walks the code, and asks three
questions. Twenty minutes later the North Star is on the ticket, approved: the objective, six acceptance
criteria and what is out of scope.

On Tuesday yesterday's chat is closed, along with thirty-nine of the tabs. Engineer A doesn't scroll back
through anything or paste a summary into a new chat. They type the same command, and Natasha picks up the
approved plan and starts building where Sonya stopped.

On Wednesday Marya finds two critical bugs. Engineer A picks which to fix, and the decision goes on the
ticket. The PRs are linked there too.

On Friday Engineer A is on leave, and someone asks **Engineer B** (one monitor, zero patience for status
meetings) where INV-212 stands. Engineer B doesn't need A's chats, and doesn't need to message A on a beach.
B opens the ticket and finds the North Star, every decision and why it was made, the PRs and the QA notes,
in the place the team already looks.

Nobody kept a Claude conversation alive. **The ticket is the memory:** the agents write what was decided onto
the ticket as they go, and a fresh session picks up where the last one stopped.

## Fewer comments, more of them right

Marya's review isn't one prompt. Two reviewers with different jobs read the diff: one looks for bugs
visible in the diff alone, the other reads the surrounding code and asks "who calls this?". A validator
then re-checks every finding against the code and drops anything it can't prove. You get a short list,
and every item has a file and line, a failure scenario and a proposed fix.

We measured that review step on its own, with no project tuning, on
[Martian's open Code Review Bench](https://github.com/withmartian/code-review-benchmark): 50 real PRs
from Sentry, Grafana, Cal.com, Keycloak and Discourse. Each PR has a human-written answer key, and an AI
judge scores every review against it. With Claude Opus 5.5 as the judge:

| | Precision | Recall | F1 | Rank (of 28) |
|---|---|---|---|---|
| cubic (top of the board) | 63.3% | 63.3% | 63.3 | 1 |
| **Marya's review** | **45.9%** | **67.1%** | **54.5** | **5** |
| Claude Code, plain review | 44.2% | 45.6% | 44.9 | 15 |
| CodeRabbit | 27.0% | 60.8% | 37.4 | 23 |

<sub>Every row except Marya's is Martian's published result for the same 50 PRs and judge, on the
benchmark's default ("core") profile.</sub>

**What it shows.** Marya found 106 of the 158 known issues the default profile counts. Only one tool
found more (108), and it raised 261 false alarms to Marya's 125. CodeRabbit raised 259 false alarms and
found 96. Against Claude Code's plain review, Marya finds about half as many issues again, at slightly
better precision.

**What it doesn't.** Precision is the weak side. All four tools above Marya find fewer of the known
issues; they rank higher because they raise fewer false alarms (58 to 97, against her 125). The
comparison isn't perfectly level either. Marya's findings were judged with Martian's exact judge prompt,
but run by Claude Code agents, while the published rows come from Martian's own judging pipeline. We
haven't yet checked that the two give the same verdicts. Review is also only the start of Marya's job. She then fixes only what you pick, test first. She runs the API,
migrations and the real UI, and after deploy she proves the change is live.

## The product-story salon

Before there's a ticket, there's an idea. Four more girls help you work out whether it's worth building
and how to tell its story, and a running record of the story keeps every decision, open question,
assumption and rejected hypothesis between sessions:

| | Skill | Mode | Gives you |
|---|---|---|---|
| 🕯 | **Lise** — discovery | a vague idea, an industry, a frustration | an ecosystem and opportunity map, evidence-tagged problem statements, who to interview |
| 💍 | **Julie** — invention | a chosen problem | insights, several genuinely different product concepts, an evidence-based evaluation, a recommendation |
| 💎 | **Hélène** — story design | a product | the thesis, the product story (before → problem → insight → intervention → transformation → why now → why us), stakeholder narratives |
| 🗡 | **Vera** — adversarial review | a story, pitch or deck | ranked findings as a skeptical customer, founder and investor, the killer question, a verdict |

```
/mathewsgirls:product-story <idea>     # picks the right girl, keeps the story's record
/mathewsgirls:lise | julie | helene | vera <idea or story>
```
Every claim is tagged evidence, inference, hypothesis or speculation; no market size, statistic or
testimonial is ever invented; every critical unknown becomes an experiment. Stories live in
`~/.mathewsgirls/stories/<name>/`.

## Install

```bash
claude plugin marketplace add rahul-tawar/mathewsgirls
claude plugin install mathewsgirls@mathewsgirls
```
(or `/plugin marketplace add …` and `/plugin install …` inside Claude Code)

**Requires:** [Bun](https://bun.sh) (the state and progress scripts), `git`, `jq`, and for PRs the
[`gh`](https://cli.github.com) CLI (or `glab` for GitLab). Tracker tools: the Linear or Atlassian MCP
server for Linear/Jira; `gh`/`glab` for GitHub/GitLab issues; nothing for Markdown tickets.
Optional: any browser-automation tool (Playwright MCP, Claude in Chrome, gstack browse) for UI QA.

## Set up a project (once)

In the folder that holds your repo checkouts:
```
/mathewsgirls:mg-setup
```
It inspects your repos, asks about your tracker, branches and environments, and writes a profile:

```
my-workspace/
├── .mathewsgirls/           ← your profile (commit it somewhere private; it holds no secrets)
│   ├── config.json          tracker, branch types, repos (base, PR target, setup), size budget
│   ├── repos.md             check/test commands, what never to run, house-pattern docs
│   ├── domain.md            sensitive data, money, tenancy, migrations, glossary, edge cases
│   ├── environments.md      your dev ports, the local QA stack, staging, release flow
│   ├── lessons.md           review checks learned from your own past defects
│   └── tracker.md           team/project names, issue types, custom fields
├── api/                     ← your repos
└── web/
```
See [`examples/acme-profile/`](examples/acme-profile) for a filled-in (fictional) one, and
[`templates/profile/`](templates/profile) for the blanks.

## Use

```
/mathewsgirls:mathewsgirls ENG-123      # the whole pipeline; re-run it to resume
/mathewsgirls:sonya ENG-123             # just plan
/mathewsgirls:natasha ENG-123           # just build the approved plan
/mathewsgirls:marya local ENG-123       # review + QA before the PR
/mathewsgirls:marya stage ENG-123       # QA after it deploys
```
Ticket keys are whatever your tracker uses: `ENG-123`, `PROJ-7`, `#4821`, `T-3`.

Watch a fake run without touching anything: `mathewsgirls-demo` (in a terminal where the plugin's `bin/`
is on PATH, or `bash <plugin>/shared/scripts/mg-demo.sh`).

## How it works

- **The North Star.** Every ticket gets one approved block: objective, observable acceptance criteria,
  out-of-scope, call-sites, edge cases. It's versioned in a local ledger, mirrored on the ticket, and
  changes only with your approval. Natasha builds to it; Marya judges against it.
- **Small PRs, by design.** Work is planned as slices: one PR per repo, ≤ ~400 production LOC, one kind
  of change (refactor, schema, behaviour, UI), each shipping dark or complete.
  [Why](docs/why-small-prs.md). `mg-state stats` measures your own follow-up-fix rate by PR size.
- **A ledger per ticket** (`~/.mathewsgirls/tickets/<KEY>/`) holds the North Star versions, PRD,
  branches, PRs, runs and decisions, so any phase resumes in a fresh session.
- **Tracker-agnostic.** The agents ask for six operations (fetch, create, north-star, comment, link-pr,
  upload-image); [an adapter per tracker](shared/trackers) says how. Ticket status is always yours to move.
- **House patterns first.** Designs cite the existing file they copy; anything new needs your OK.
- **Real-UI QA only.** No injected scripts or cookies; you sign in yourself. Writes on shared
  environments need one explicit consent list.
- **Quota-aware.** On a Claude subscription, an optional statusline lets the budget gate run lean or ask
  before a phase would exhaust your 5-hour window. On API billing it simply stays out of the way.

## Command-line tools (on the Bash PATH while the plugin is enabled)

| Command | What |
|---|---|
| `mg-config` | show/validate the active profile; `slug`, `repo`, `get` helpers |
| `mg-state` | the only writer of run state and the ticket ledger |
| `mg-branch` | strict branch names; worktrees from a fresh base with your setup steps |
| `mg-size` | production LOC / files / modules of a diff, against the budget |
| `mathewsgirls-progress` | the live milestone rail (`--md` for a paste-able snapshot) |
| `mathewsgirls-budget` | the quota gate and measured cost per phase |
| `mathewsgirls-demo` | a fake run to watch |

State lives in `~/.mathewsgirls/` (override with `MG_ROOT`). The profile is found via `MG_PROFILE`, else
the nearest `.mathewsgirls/` above the current directory, else `~/.mathewsgirls/profile/`.

## Safety rails

The agents never read `.env`/secrets files (they're linked into worktrees by path), never `git add -A`,
never move ticket status unasked, never write to a shared environment without consent, never approve a
gate on your behalf, and never put the sensitive data you list in `domain.md` into logs, tickets, PRs or chat.

## License

MIT

## P.S. Who are these girls?

Sonya, Natasha and Marya are three of the girls of Leo Tolstoy's *War and Peace*, a book I adore. Tolstoy gave
them over a thousand pages; I gave them a ticket queue.

- **Sonya** (Sonya Rostova) grows up in the Rostov household as the poor cousin: the steady one, endlessly
  loyal, always thinking about everyone else before herself. Exactly who you want writing the plan.
- **Natasha** (Natasha Rostova) is pure energy. She can't hear music without moving: one night at "Uncle's"
  hunting lodge she breaks into a Russian folk dance nobody ever taught her, and gets every step right. Of
  course she's the one shipping code.
- **Marya** (Princess Marya Bolkonskaya) survived geometry lessons from the strictest father in Russian
  literature, and she examines her own conscience more thoroughly than any linter. Nothing gets past her.
  Naturally, she does QA.

In the salon: **Lise** Bolkonskaya, the little princess who chats with every guest at the soirée that opens the novel;
**Julie** Karagina, the heiress who weighs every suitor; **Hélène** Kuragina, who can hold any room (here, with
the rule she never had: only true things); and **Vera** Rostova, who says the correct, unwelcome thing at
the table.

And **mathewsgirls**? Do check it out yourself.

No spoilers, I promise. Go read the book; the PRs can wait.
