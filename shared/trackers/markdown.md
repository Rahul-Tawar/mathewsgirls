# Tracker adapter — Markdown files (no ticket system)

For solo projects, open source without an issue tracker, or trying the pipeline out. Tickets are plain
files in the profile: `$(mg-config path)/tickets/<KEY>.md`. Keys are whatever you choose (`T-1`,
`T-2` …; suggested `ticket_pattern`: `^T-[0-9]+$`).

File shape:
```markdown
# T-7: <title>
type: feature | bug
status: <free text — yours to change>

<description>

## Comments
### <date> — <author>
<text>
```

| Op | How |
|---|---|
| fetch | read the file, plus any images or files it links to (relative paths from the profile folder) |
| create | ask with the full draft, then write `tickets/<next key>.md` (next free number) |
| north-star | replace or append the `## North Star` section, which sits **above** `## Comments`; then append a comment `North Star v<k>: …` |
| comment | append under `## Comments` with the date and `mathewsgirls` as author. Collapsible: `<details><summary>Agent notes</summary>` … `</details>` |
| link-pr | append `PR: <url>` to the comment for that phase |
| upload-image | copy the screenshot to `tickets/<KEY>/` and link it relatively |

The `status:` line is the user's. Never change it.
