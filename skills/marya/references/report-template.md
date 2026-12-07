# Report, PR body and the ticket's QA comment

## `$RUN/report.md` (both flavours)
```
# QA — <TICKET> <title> — <local|stage> — <date>
<North Star block>

## Environment
local: worktrees <paths>; QA stack <db / ports / urls>; branch <name> @ <sha>
stage: PR merges <sha…>; deploy runs <ids, green>; live proof <version/bundle>; migration log line

## Review (L2) — <c> critical · <w> warnings · <n> nits
| ID | Bucket | Where | Finding | Decision (fix/defer) | Commit |

## Results — <pass>/<total> pass, <not run> not run
| AC | Check | Result | Evidence |

## Not run (and why)
## Side effects caused by QA (writes, uploads) — with ids
## Deferred / follow-ups
```

## PR body (one per repo per slice, to its `pr_target`)
The merge read is often the only human review, and it's fast — give it a map. "Where to look" comes first.
```
## Where to look
Slice <k>/<n> · <kind> · size: prod <n> LOC / <n> files / test <n> LOC   (mg-size)
- `<file:line>` — <the riskiest hunk and why, one sentence>   (3–5 of these)
- Read in this order: <file> → <file> → <file>
- Mechanical, safe to skim: <renames, moved code, generated types — or "none">

## Why
<TICKET link> — <the objective, one paragraph, from the North Star>

## What
- <change> — <why>

## QA
- Review: <c/w/n>; fixed <ids>; deferred <ids> (reason)
- Verified: <AC list with how: tests (red→green), API probes, UI screenshots>
- Pre-existing failures (baseline on unmodified base): <list or none>

## Merge order
<backend before frontend / migration notes / "independent">

<the tracker's link-pr reference if it needs one, e.g. "Refs #4821">
<attribution line>
```

## QA comment on the ticket (S5, or after local QA if the user asks)
Plain for people, short bullets, detail in the adapter's collapsible section:
```
## QA — passed|failed on <envs> (<date>)

<one line: deployed? 0/N defects>

**What shipped** — <2–3 bullets in product language>

**<App/surface> (<env>, signed in as <role, not a personal email>)**
- <AC result in plain words>

**Not tested on <env>** — <item: why; where else it is covered>

**Things to know** — <observations not caused by this ticket; QA records left behind with ids>

<collapsible "Agent notes": PRs, deploy SHAs, migration log lines, probe tables, ids used, evidence paths, pre-existing failures>
```
@-mention only people the user asked you to.
