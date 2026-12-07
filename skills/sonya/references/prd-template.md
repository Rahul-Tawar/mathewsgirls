# Y5 — the PRD Natasha builds from

Path: `~/.mathewsgirls/tickets/<TICKET>/prd.md` (one place, outside every repo, never committed).
Companion `.sql` files the user runs sit beside it (`<what>.sql`, one statement each).

```markdown
# <TICKET>: <title, plain language>

<North Star block — the approved ledger version, verbatim>

## What the code does today
<the path, step by step, with file:line on <remote>/<base> for each repo>

## Concepts (from Y2)
<one line each; only the ones the user asked about in depth get a paragraph>

## Decisions (<user>, <date>)
- <decision> — <why> (new patterns approved or declined go here)

## Design
### <repo>
- <file:line> — <change> — mirrors <existing file:line>
### Cross-repo contract and merge order
<payload / endpoint / enum shared between repos; which PR merges first; migration ordering>

## Data
<local counts; shared-env/prod counts the user ran; migration up/down plan; backfill yes/no and why>

## Edge cases
| Case | Handling | Considered-and-rejected because |

## Out of scope (recorded)

## Slices
One slice = one PR per repo it touches, merged in order (branching.md → One PR per slice).
Budget per PR: the profile's size_budget (tests, docs, deletions don't count).
| Slice | Kind | Repos | Branch | ACs | Est. prod LOC / files | Ships dark how | Revert-alone effect |
|---|---|---|---|---|---|---|---|
| 1 | refactor/move · schema/migration · behaviour · wiring/UI | api | `feature/<slug>` (1 slice) or `feature/<slug>-<suffix>` | AC1, AC2 / "enabling" | ~180 / 5 | no caller yet | … |

Over-budget slices (approved at Y5): <slice — why it can't split — or "none">

## Natasha task list
Per repo: QA mode and base → PR target from `mg-config repos`.
| # | Slice | Repo | Task | Files | Proven by (test / probe) | Done when |
|---|---|---|---|---|---|---|
| 1 | 1 | api | <regression test first, for bugs> | … | `<repo test command> <path>` red → green | … |

## Risks and what Marya should look at hardest
```

## Rules
- Every AC from the North Star maps to at least one task's "Proven by".
- Tasks are ordered so each repo builds and its tests pass after every task.
- Every task belongs to exactly one slice; each slice builds, passes its tests and ships dark on its own.
- A slice is one kind: never a refactor/move together with a behaviour change (Google "Small CLs";
  Herzig & Zeller on tangled changes). The behaviour slice is the one Marya reviews hardest.
- Single-slice ticket → plain `<type>/<slug>`. Multi-slice → every slice is `<type>/<slug>-<suffix>`.
- No sensitive data (`domain.md`) or real customer names in examples; mask them.
