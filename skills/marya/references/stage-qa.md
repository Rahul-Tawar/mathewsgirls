# Stage QA (post-deploy) — your shared pre-production environment

"Stage" means whatever shared environment your merged PRs deploy to before production (staging, QA,
preview, dev). The profile's `environments.md` → Shared environment says what it is for you: hosts,
deploy workflows, how to read logs, traps.

## S0 Deploy check — evidence, not assumptions
```bash
gh pr view <n> -R <owner/repo> --json state,mergedAt,mergeCommit                           # merged? merge SHA
gh run list -R <owner/repo> --branch <pr_target> --limit 8 --json name,status,conclusion,headSha   # deploy runs on that SHA
```
- **A green deploy run is not "live".** Prove the running service has the commit: a health/version endpoint
  that reports the build SHA (`git merge-base --is-ancestor <merge-sha> <live-sha>`), sampled a few times;
  for a frontend, fetch the HTML, find the main bundle, and grep it for a string the change adds.
  `environments.md` → Proving a deploy is live says how for each repo.
- **Migrations:** find the deploy's migration step in its log and confirm it names the new file.

## S2 Probes
1. **Read-only first:** pages, lists, search, exports and detail views through the UI; API calls by
   navigating the page that makes them and reading the browser's network log.
2. **Writes need one consent question** (AskUserQuestion) listing every intended write: what it is, which
   tenant/account, and a QA label (e.g. `QA-<TICKET>`) on everything created.
   - Clicks that open a dialog count as writes until proven otherwise.
   - Never use logout, delete, cancel or unsubscribe actions.
   - Record the ids of everything created; they go in the QA comment.
3. **Traps:** reads that write, paid vendor calls, empty lists that look like bugs — `environments.md` → Traps.
4. **No data to probe:** mark it NOT RUN and offer the write that would create the data. Don't fabricate.

## Server-to-server endpoints (no UI)
1. **Unsigned probes** (free, no writes): no credentials, another client id, stale timestamp, bad
   signature, wrong path, wrong method → expect 401/403 before the body is read.
2. **Signed refusals** (needs consent — it reads a shared-environment secret): pipe the secret straight from
   the secret store into the signer's environment, never echo it, delete the signer after. Probe a body altered
   after signing (→ 401), an unknown enum (→ 400), an unknown id (→ 404). Only a correct signature reaches the
   400/404s, so they also prove the secret is wired.
3. **Paid or writing checks:** one consent list, minimum calls, non-personal data only.

## Practical traps (generic — add yours to `environments.md`)
- **Sessions expire.** If a probe starts returning 401, re-handoff, or design the probe so it doesn't need the session.
- **The forge API limit is shared** with every tool on the account. Once hit, use local `git fetch` +
  `git merge-base --is-ancestor` / `git show <remote>/<branch>:<path>`.
- **Per-session rate limits** on the app itself: park the browser on `about:blank` between batches.
- **Browser cookie dumps are often redacted** — a curl can't borrow the browser's session. For a signed-in
  API probe, write a script the user runs with `!` that logs in to a temp cookie jar, prints status codes only, and logs out.
- **Log queries can lag** by 10–20 minutes on some platforms; tail recent logs instead of filtering.
- **Production releases:** say how changes reach production the way `environments.md` → Release flow
  does (e.g. "after the next stage → main release"), not by guessing per PR.

## S3 Bug report format (before the gate)
```
B1 · <Critical|Warning|Nit> · <app/page or endpoint>
Seen: <what happened> (screenshot: <path>; request/response excerpt; ids)
Expected: <AC from the North Star>
Likely cause: <file:line hypothesis, verified by reading code>
Ticket: this ticket | <other ticket> (not ours — flag, don't fix)
```

## S5 Record
Post the QA comment (tracker op **comment**, `report-template.md`). Leave the status to the user unless they ask.
Crop sensitive data (`domain.md`) out of screenshots before uploading (macOS: `sips -c H W --cropOffset Y X in --out out`).
