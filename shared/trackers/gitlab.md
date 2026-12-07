# Tracker adapter — GitLab Issues

Tool: the `glab` CLI (signed in with `glab auth status`). The project is named in the profile's
`tracker.md` (`tracker_project: group/name`). Keys are issue IIDs: `312` or `#312` (slug `issue-312`).

| Op | How |
|---|---|
| fetch | `glab issue view <n> -R <project> --comments` · `glab api projects/:id/issues/<n>/links` for related issues · linked MRs: `glab api projects/:id/issues/<n>/related_merge_requests` · download uploaded images (`/uploads/…`) with `glab api` into the run folder and read them |
| create | `glab issue list -R <project> --search "<words>"` first, then `glab issue create -R <project> -t … -d … -l bug|feature` |
| north-star | read the description, replace/append the `## North Star` section only, `glab issue update <n> -d "$(cat after.md)"`; then `glab issue note <n> -m "North Star v<k>: …"` |
| comment | `glab issue note <n> -R <project> -m "$(cat comment.md)"`. Collapsible: `<details><summary>Agent notes</summary>` … `</details>` |
| link-pr | `Related to #<n>` in the MR description (`Closes #<n>` only if the user wants it closed on merge) |
| upload-image | `glab api --method POST projects/:id/uploads -F file=@shot.png` → use the returned `markdown` in the comment |

## Gotchas
- The pipeline says "PR"; on GitLab read it as merge request (`glab mr create`, `glab mr view`).
- `Closes #n` is a status move. Use `Related to` unless asked.
