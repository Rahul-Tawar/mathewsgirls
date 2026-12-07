# Subscription budget — running the pipeline on a Claude plan, not the API

If Claude Code runs on a Claude subscription (Pro/Max/Team), not pay-per-token API billing, a ticket isn't
billed per token. It spends a **quota** that resets on a clock, and running out mid-phase
means the run stops until the reset. The goal is to never stall a phase halfway, and never burn
quota that buys no quality.

## How the quota works (Claude Code docs, checked 2026-12-02 — re-check, it changes)
- **Two meters run at once.** A rolling **5-hour window** and a **weekly** limit. Either can block
  you. A heavy burst can use up the week before the 5-hour window resets. Fable has its own,
  separate weekly limit. Opus and Sonnet can each hit a per-family limit; `/model` to the other
  family keeps you working.
- **Shared with claude.ai chat** and with every other Claude Code session on the account.
- **Cost of a request ≈ the whole conversation, resent.** Every turn and every tool call resends
  the full history. On a subscription the cache keeps that cheap for **1 hour** (5 min once extra
  usage is in play). A `/model` switch starts a cold cache. `/compact` is itself one big request.
  `/clear` is free.
- **Subagents count against the same quota.** Thinking tokens count as output. Forks run on the
  parent model.
- **Not published:** message counts, per-model weights, when the 5h window starts. That's why we
  **measure**: `mg-budget history`.
- **At the limit:** requests stop until the reset. Interactive sessions wait, then continue on their
  own (at most 3 times). **Extra usage** bills at API rates. It is the user's money: **never** steer
  into it. Mention it only as one of their options at an ASK.

## The instrument
- `mathewsgirls-statusline` is an optional `statusLine` command (set up by `/mathewsgirls:mg-setup`; plugins can't set it for you). Each refresh snapshots
  `rate_limits.{five_hour,seven_day}` and `context_window` to `~/.mathewsgirls/usage.json`,
  and shows `Opus 5.5 · 5h 42% ↻1h23m · 7d 61% · ctx 18%` under the prompt.
- `mathewsgirls-budget` (= `shared/scripts/mg-budget.ts`):
  - `gate <phase>`: prints `GO`, `LEAN`, `ASK` or `UNKNOWN`, with the reasons.
  - `mark <runDir> start|end`: records quota at the phase's start and end.
  - `history`: shows the measured cost of each phase.

## The protocol (every phase, under `/mathewsgirls` or standalone)
1. **Before `init`**, run `mathewsgirls-budget gate <phase>` and act on the first line:

   | Verdict | Means | Do |
   |---|---|---|
   | `GO` | room for this phase at its usual cost | normal mode |
   | `LEAN` | 5h ≥ 70% or weekly ≥ 75% | lean mode (table below), and say so in one line |
   | `ASK` | the phase would likely run out the 5h window, or weekly ≥ 90% | stop, then AskUserQuestion with the reset times. Options: **wait for the reset** (state is saved; resume with `/mathewsgirls <TICKET>`), **run lean now**, **run normal now** (may stall; may hit extra usage) |
   | `UNKNOWN` | no fresh snapshot | normal mode, and tell the user the quota couldn't be read |

2. Right after `init`: `mathewsgirls-budget mark "$RUN" start`. Before `finish`:
   `mathewsgirls-budget mark "$RUN" end`. Always mark, even in a failed or aborted run; each mark
   is one row.
3. **Mid-phase**, re-check only before the expensive steps (Natasha N1 for each repo, Marya L2 and
   L6). A verdict that turns ASK mid-phase means: finish the current milestone, write the state,
   then ask.
4. **Phase boundary** (a phase just finished under `/mathewsgirls`):
   - if `context` is over 150K tokens, **or** the user was away from a gate for more than an hour
     (the cache has expired, so the next turn resends everything at full cost): stop, and tell them
     `/clear` then `/mathewsgirls <TICKET>`. The ledger carries everything; nothing is lost.
   - otherwise hand straight on, as before.
5. Put the gate verdict in the phase's first status line, e.g. "Sonya passed, Natasha next — budget GO (5h 31%, weekly 12%)".

## Where the quota goes, and the lever for each

| Spend | Normal | Lean |
|---|---|---|
| Main session model | the session's model. Never `/model` mid-phase: it starts a cold cache | same |
| Sonya Y1 sweeps | `Explore` agents for broad greps (cheap model, only the conclusion comes back) | fewer sweeps; `git grep` inline |
| Natasha N1 | the coder agent (`model: "sonnet"`), one at a time | same; brief carries only that repo's tasks |
| Natasha N3 review | the reviewer agent (`model: "sonnet"`) | skip it; Marya L2 reviews anyway |
| Marya L2 reviewers | CLAUDE.md ×2 (sonnet), diff-only bugs (sonnet), logic/security (opus), the repo's own review skill if it has one; a security review only for auth, sensitive data or money | CLAUDE.md ×1; diff-only and the repo's review skill at `effort: "low"`; logic/security unchanged |
| Marya L2 by slice kind | `refactor/move`, `schema/migration`: one CLAUDE.md reviewer + diff-only + logic/security. `behaviour`, `wiring/UI`: full set. Over-budget diff: reviewers split by file group (review-rubric.md) | over-budget diff: one reviewer per file group |
| Slices | a ticket now runs Natasha → Marya local once per slice: more, smaller runs. Each run reviews ≤ ~400 prod LOC, so it costs less | same; gate before each slice's Natasha |
| Marya L2 validation | **batched**: one opus validator for all logic/security findings, one sonnet validator for all compliance findings | same |
| Marya L6 screenshots | Read one back only to verify it or before upload (the crop rule still applies) | same |
| Tool output | pipe long output: `npm test -- <p> 2>&1 \| tail -60`, `tsc … \| head -40`, `git diff --stat` before the full diff | same |
| Never | `fork` subagents for bulk work (forks inherit the parent model); parallel coder agents; `/compact` (`/clear` + resume instead) | same |

**What lean never cuts:** human gates, the North Star, the regression test seen red, the
logic/security reviewer, the opus validator, the security review on auth/sensitive-data/money changes, or the baseline
before blame. Lean trims repeated work, not evidence.

## On API billing instead
With pay-per-token billing there's no quota to read: the statusline writes no `rate_limits`, the gate
prints `UNKNOWN`, and the pipeline runs in normal mode. The lean column still saves money if you choose it.

## Tuning
The thresholds and the placeholder phase costs live at the top of `shared/scripts/mg-budget.ts`. After 3 measured
runs of a phase, the gate uses their median. Run `mathewsgirls-budget history` after a few tickets.
If a threshold keeps firing too early or too late, change it there and update this file to match.
