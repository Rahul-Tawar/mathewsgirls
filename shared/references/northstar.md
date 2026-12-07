# North Star — what the ticket must achieve

**Sonya writes it (Y3), the user approves it, Natasha builds to it, Marya judges against it.** It is
versioned in the ticket ledger and mirrored on the ticket.

## Inputs, gathered in this order
1. **The ticket:** tracker op **fetch** — description, comments, images, attachments, parent/children, related.
2. **Linked PRs:** titles, bodies and diffs, in every repo the ticket touches.
3. **Product docs:** any spec the ticket links, or the profile's `domain.md` points to.
4. **Memory:** entries for the ticket key, related tickets, and decisions recorded there. A recorded
   ruling outranks the ticket wording.
5. **The code:** the real call-sites of everything the change touches, with file:line. A plan built
   without them isn't a plan.

## The block
```
## North Star — <TICKET> <title>   (v<k>, approved by <user> <date>)
Objective: <one sentence: who can now do what, or what is now true>
Binding acceptance criteria:
  AC1 <observable, testable statement>  → verified by: <probe / test / screen>
  AC2 …
Out of scope (ruled out): <items + who ruled them out + where recorded>
Surfaces touched: <repos, apps/screens, endpoints, tables, jobs>
Call-sites: <file:line list>
Domain edge cases to probe: <from the profile's domain.md → Edge cases, plus this ticket's own>
Merge/deploy constraints: <migration order, backend before frontend, feature flags>
```

## Where it lives (three copies, one source of truth)
1. **Ledger (source of truth):** write the block to a file, then
   `mg-state ledger <T> northstar <file> <approver> ["<reason>"]` snapshots it as
   `~/.mathewsgirls/tickets/<T>/northstar/v<k>.md`. A v2+ needs a reason.
2. **PRD:** the top section of the PRD (`mg-state ledger <T>` → `plan`).
3. **Ticket:** tracker op **north-star** — human-readable part (objective, ACs, out of scope) in the
   open; call-sites and edge cases in the adapter's collapsible "Agent notes".

Marya L1 and S1 read the **newest ledger version**. They do not re-derive it unless the ledger is empty
(a ticket that never went through Sonya).

## Revisions (drift) — Natasha N4, or anyone later
The North Star changes only when the user approves a change. In order:
1. **Stop.** Don't keep building toward the new target.
2. **Explain the drift** in plain language: what the code taught us, which AC/non-goal moves and how
   (old line → new line), what it costs (scope, repos, risk), and the alternative of not changing it.
3. **Ask** (AskUserQuestion: approve / reject / amend).
4. **Only after approval:** new ledger version with the reason → PRD top section → tracker north-star
   op. Rejected → `mg-state ledger <T> note "…"` and continue on the old version.

## Rules
- **Every criterion must be observable** on a screen, in an API response, a log line or a DB row, so Marya can prove it.
- **When the ticket text and a later ruling disagree,** follow the ruling and quote where it was made.
- **Ask, don't guess,** when a criterion is ambiguous.
- **Domain musts** come from the profile's `domain.md` (sensitive data, money/precision, tenancy,
  migrations). Every North Star respects them even when the ticket doesn't mention them.
