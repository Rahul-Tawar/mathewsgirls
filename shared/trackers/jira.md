# Tracker adapter — Jira

Tools, in order of preference: the Atlassian MCP server (Jira tools such as `getJiraIssue`,
`editJiraIssue`, `addCommentToJiraIssue`, `createJiraIssue`); otherwise the Atlassian CLI (`acli jira …`);
otherwise the REST API with a token the user exports themselves (never ask them to paste it in chat).
Keys look like `PROJ-123`. Suggested `ticket_pattern`: `^[A-Z][A-Z0-9_]+-[0-9]+$`.

| Op | How |
|---|---|
| fetch | get the issue with `fields=*all` and `expand=renderedFields`: summary, description, issuetype, status, parent/epic, subtasks, issuelinks, comments, attachments. Download image attachments into the run folder and read them. Linked PRs: the development panel (if the tool exposes it) or search the forge for the key |
| create | search (JQL `summary ~ "<words>" AND project = <KEY>`) to avoid a duplicate, then create with project, issuetype (Story/Task vs Bug — names from the profile's `tracker.md`), summary, description |
| north-star | read the description, then write it back with only the `North Star` section appended or replaced (a heading `h2. North Star` in wiki markup, or `## North Star` on Markdown/ADF-converting tools). Then add the `North Star v<k>` comment |
| comment | add a comment. Collapsible: `{expand:Agent notes}` … `{expand}` in wiki markup; on tools that take Markdown, use a `<details>` block or a plain `Agent notes` heading |
| link-pr | automatic with the GitHub/GitLab/Bitbucket for Jira app when the branch or PR title contains the key. Otherwise add a remote link with the PR URL |
| upload-image | add an attachment, then reference it in the comment (`!screenshot.png!` in wiki markup) |

## Gotchas
- Jira Cloud's REST v3 uses ADF (JSON) for descriptions; v2 takes wiki markup. Use whichever your tool
  expects, and never round-trip a description through a format that drops content (tables, mentions).
- Transitions (status moves) are the user's. Don't call transition endpoints.
