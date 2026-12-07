# Y4 — house patterns (the default) and the new-pattern gate

**Each repo's own docs are the catalogue** — usually its `CLAUDE.md` (and any nested ones), plus
what the profile's `repos.md` points to for that repo (architecture docs, scaffolding skills,
example modules to copy). Read the relevant ones at Y4. Don't restate them; they change.

## What plans get wrong most (check each against the repo's docs)
- the controller/handler shape (how errors propagate, how responses are sent);
- the order of the route/middleware chain (authenticate → authorize → validate → handler, or the repo's own);
- service structure: how data access is injected, transactions around multi-step writes, audit logging;
- error classes and codes: caller mistake = 4xx, our failure = 5xx, a specific machine-readable code;
- list endpoints: the repo's pagination helpers and caps;
- tenancy or data scoping, which is not the same as role-based access;
- migrations: the repo's tool and folder, both directions, never editing an applied one;
- alerts, logging and metrics helpers instead of ad-hoc calls;
- service-to-service calls through the existing client;
- extending an existing endpoint before adding a new one.

## Citing
For every design choice, cite the existing file:line it mirrors. If you can't find one, it's
probably a new pattern → gate.

## What counts as a NEW pattern (needs the user's approval)
- a new layer or abstraction (repository class, base class, decorator, event bus, DI container);
- a new dependency or vendor;
- a new storage shape (new cache, new queue, a table used as a queue, a JSON column where columns exist);
- a new cross-service contract style (new auth mechanism, webhook, polling loop);
- a frontend state or data-fetching approach the app doesn't already use.

**Ask with:** what it is (plain words + analogy); if it names a library or tool, a short table of
the candidates (already-installed ones, system binaries, licence-encumbered ones) and what each
can/can't do for THIS job, before asking how to adopt it; the problem the house pattern can't solve
here; the cost (new code to own, review load, migration); and the house-pattern alternative with its
downside. Options: approve new pattern / use house pattern. No answer → house pattern.
Record the decision with `mg-state ledger <TICKET> note "<decision>"` and in the PRD's Decisions section.
