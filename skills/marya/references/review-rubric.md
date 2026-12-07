# Code review — one scale for every repo

## How to run it (L2)
1. **Diff:** `git -C <wt> diff <remote>/<base>...HEAD` per worktree. For an existing PR: `gh pr diff <n> -R <owner/repo>`.
2. **Reviewers:** independent subagents in parallel (`mathewsgirls:mg-reviewer`, or the repo's own
   reviewer agent), each given the PR title/description, the North Star and its focus:
   - **Compliance A and B:** only rules from the CLAUDE.md files on the changed files' paths; quote the rule.
   - **Diff-only bugs:** compile errors, wrong logic regardless of input.
   - **Logic/security in the changed code:** may read surrounding code. Covers transactions, tenancy,
     sensitive data and money (`domain.md`).
   - **The repo's own review skill(s)** listed in `repos.md`, if any.
   Pass `model` on each Agent call: `sonnet` for compliance and diff-only, the strongest model you have
   for logic/security. Never `fork`. On a `LEAN` budget verdict, run one compliance reviewer (not two),
   and run diff-only and the repo skill at `effort: "low"` (`budget.md`).
3. **Validate, batched:** one strong-model validator gets *all* logic/security findings; one sonnet
   validator gets *all* compliance findings. Each returns a verdict per finding. Not one agent per finding:
   the cost grows with every agent. Drop anything not confirmed with evidence.
4. **Ask "who calls this?"** with `git grep`. A change can be correct in its own file and still break a caller elsewhere.

## Buckets

| Bucket | Means | Examples |
|---|---|---|
| **Critical** | Wrong data or money, sensitive-data exposure, auth/tenant leak, crash or 5xx on a normal path, broken API contract, a lost write, editing an applied migration | a stored reference built with the wrong prefix length; a search that returns another tenant's rows |
| **Warning** | Real defect on a narrower path, a missing guard, a test that hides a defect (recomputes the expected value with the bug), drift between twin implementations, a missing rollback | an error-code check that can never match; a mapper allowlist missing the new field |
| **Nit** | Naming, comments, dead code, style, docs | a stale docblock reference |

**Mapping other scales onto this one:** CRITICAL/HIGH/P0/P1/Must → Critical · WARNING/MEDIUM/P2/Should
→ Warning · NIT/INFO/LOW/P3/Consider → Nit. If a repo's review skill uses its own labels, `repos.md` says how they map.

## Standing checks (run every time)
- **Size and scope (run first):** `mg-size <wt> <remote>/<base> --prd <prd>` per worktree. Any `WARN` line
  (over the size budget, refactor mixed with feat/fix, files the PRD doesn't name) → a **Warning** finding
  `S1 · size/scope`, unless the PRD lists it as a Y5-approved exception. For an over-budget diff,
  **split the reviewers by file group** (≤ the LOC budget each, grouped by module) instead of giving each
  reviewer the whole diff: reviewers miss more defects in big patches (Kononenko 2015) and useful-comment
  density falls as files grow (Bosu 2015). In lean mode, one reviewer per group.
  Evidence: `${CLAUDE_PLUGIN_ROOT}/docs/why-small-prs.md`.
- **Prefix or length changes:** grep for positional strips (`slice(N)`, `substring(…)`, `split('-')[i]`,
  length checks), plus tests that recompute the expected value with the same arithmetic.
- **New field on a model/entity:** is it in every allowlist mapper, serializer, export and list view? In
  the client types for every endpoint that should carry it?
- **Reads that write:** a GET that lazily generates, uploads or caches something.
- **Twins:** two implementations of the same rule (legacy and new module, backend and frontend, two
  services) must change together.
- **Transactions:** a unique-violation aborts the enclosing transaction in Postgres, so a retry needs a
  SAVEPOINT. A pre-check is only fine as a race backstop.
- **Migrations:** the repo's format, both directions, never editing an applied one; a backfill records
  what it wrote so `down` can be exact; a migration must not import code that can throw at module load.
- **Lint:** accessibility rules on clickable non-buttons, pre-existing lint errors in touched files,
  unused imports after removals.
- **Then every check in the profile's `lessons.md`** — those are this codebase's own past defects.

## How to present findings at the L3 gate
```
C1 · Critical · <repo> src/billing/invoiceNumber.ts:125
What breaks: imported invoices store number "INV--2026…" (customer-visible, permanent)
Why: SQL strips 4 chars; the new prefix is 5. The test hid it by recomputing with slice(4).
Fix: derive with invoiceNumberFor (one rule); assert the shape in the test. ~3 files, no migration.
```
Then ask with AskUserQuestion (multiSelect), one question per bucket. Never fix before the answer.
