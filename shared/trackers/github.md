# Tracker adapter — GitHub Issues

Tool: the `gh` CLI (signed in with `gh auth status`). The issues live in the repo named in the
profile's `tracker.md` (`tracker_repo: owner/name`), or in each code repo's own issues if it says so.
Keys are issue numbers: `4821` or `#4821` (branch slug `issue-4821`). If issues span several repos,
use `owner-repo-4821`-style keys and say so in the profile's `tracker.md`.

| Op | How |
|---|---|
| fetch | `gh issue view <n> -R <repo> --json number,title,body,labels,state,author,assignees,comments,url` · sub-issues and parent via `gh api repos/<repo>/issues/<n>/sub_issues` and `…/parent` where enabled · linked PRs: `gh pr list -R <repo> --search "<n> in:body" --state all` plus the issue's timeline (`gh api repos/<repo>/issues/<n>/timeline`) · images: download the `https://github.com/user-attachments/…` URLs in the body/comments with `gh api` or `curl -L` (authenticated) into the run folder, then read them |
| create | `gh issue list -R <repo> --search "<words>"` to avoid a duplicate, then `gh issue create -R <repo> --title … --body-file … --label bug|enhancement` |
| north-star | `gh issue view <n> --json body -q .body > before.md`, replace or append the `## North Star` section only, `gh issue edit <n> --body-file after.md`; then `gh issue comment <n> --body "North Star v<k>: …"` |
| comment | `gh issue comment <n> -R <repo> --body-file comment.md`. Collapsible: `<details><summary>Agent notes</summary>` … `</details>` (leave a blank line after `<summary>…</summary>`) |
| link-pr | put `Refs #<n>` (or `Fixes #<n>` only if the user wants it closed on merge) in the PR body |
| upload-image | not supported by `gh`. Push screenshots nowhere; list their local paths in Agent notes and tell the user they can drag them into the comment |

## Gotchas
- `Fixes #n` closes the issue when the PR merges into the default branch — that's a status move. Use `Refs` unless asked.
- The GitHub API rate limit (5,000/h) is shared with every tool on the account. When it's hit, fall back
  to local `git fetch` + `git merge-base --is-ancestor` for "is it merged/deployed" questions.
