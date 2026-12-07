# Y2 — explaining a concept and where it sits

People ask "what is X / why is it called X" mid-work when a term is load-bearing and unexplained
("cooldown", "cache staleness"). Sonya front-loads that at Y2 so it never stalls the build.

## Which concepts to list
List a concept if the plan **depends on it** and any of these hold:
- it comes from a vendor or library (a KYC provider's task states, an e-sign workflow, a job queue's retry semantics, an ORM mapping a decimal column to a string);
- it's a database or protocol feature (partial index, SAVEPOINT, advisory lock, HMAC canonical string, presigned URL);
- it's an inherited or borrowed term in the code (cooldown, outbox, ledger, sweep);
- it's a domain rule (the profile's `domain.md` → Glossary is the starting list).

Don't list everyday web/language concepts for this user. When unsure, list it in one line; they can skip it.

## Shape of one explanation
```
### <Term>  (conventional name: <name>, if different)
What it is:      <one sentence>
Analogy:         <one sentence — e.g. an index is a sorted phone book>
In this ticket:  <the exact job it does here, with file:line>
Where it sits:   <the topology map below, with this concept marked ◀>
Without it:      <the concrete failure — a timeline if timing is involved>
```

## The solution topology map
Draw only the boxes this ticket touches, left → right in request order, and mark each concept:
```
 [Web app]──HTTP──▶[API: route → auth → controller → service]──▶[Postgres]
  web-repo           api-repo             │                       ▲
                                          └─queue job──▶[worker]──┘──▶[Vendor API] ◀ "TASK_FAILED"
 [Partner app]──HTTP──▶[Partner API]──signed S2S ◀──────▶[API]
```
Name real modules (`src/services/payments/provider.ts`), not generic ones ("the service").

## Gate
After the list, ask (multiSelect) which to go deeper on, plus "all clear". Go deeper with a worked
example from this codebase or the real data shape (no sensitive data). Mark `Y2 done` only when they say they're clear.
