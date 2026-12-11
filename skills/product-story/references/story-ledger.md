# The story ledger — how a product story survives between sessions

Each product story gets one folder: `${MG_ROOT:-$HOME/.mathewsgirls}/stories/<slug>/`, where `<slug>` is a
short kebab-case working name (`freight-invoice-audit`). Ask for the name if it isn't obvious; it can be
renamed later (move the folder, note it in `ledger.md`).

| File | Written by | Holds |
|---|---|---|
| `ledger.md` | everyone | the iterative state (below) — the single source of truth |
| `discovery.md` | Lise | opportunity map + problem statements |
| `concepts.md` | Julie | insights, concepts, evaluation, recommendation |
| `story.md` | Hélène | the current product story (+ stakeholder narratives, artifacts) |
| `review-<n>.md` | Vera | each adversarial review, numbered |

## `ledger.md` format
```markdown
# <Working name>
_Updated: <YYYY-MM-DD> by <Lise|Julie|Hélène|Vera>_

## Thesis (current)
<one sentence, or "not yet">

## Confirmed decisions
- <YYYY-MM-DD> <decision> — why

## Open questions
- <question> — who can answer it

## Assumptions
| # | Claim | Tag [E/I/H/S] | Status (open / validated / rejected) | Evidence or source |

## Rejected hypotheses
- <claim> — what disproved it, and what changed in the story

## Next experiments
- <experiment card title> — owner, by when

## History
- <YYYY-MM-DD> <skill>: <one line of what happened>
```

## Rules
- Read `ledger.md` first in any session; resume from it rather than asking the user to re-explain.
- Write to it at the end of each skill run, and whenever the user confirms a decision or rejects a hypothesis.
- **Never delete** a rejected hypothesis or an old decision; move or strike it, and say what replaced it.
- The user's work-specific or confidential material stays in this folder (outside any repo) unless they
  ask to put it somewhere else.
