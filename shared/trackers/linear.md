# Tracker adapter — Linear

Tools: the Linear MCP server (the official `linear` plugin exposes `mcp__plugin_linear_linear__*`;
a self-hosted server may be named differently — use whichever Linear tools this session has).
Keys look like `ENG-123`. Suggested `ticket_pattern`: `^[A-Z][A-Z0-9]+-[0-9]+$`.

| Op | How |
|---|---|
| fetch | `get_issue` (with relations) · parent and sub-issues · `list_comments` (description inline comments included) · `extract_images` on Markdown images in the description and comments · `get_attachment` for attachments |
| create | `list_issues` first to avoid a duplicate · `save_issue` with `team` (from the profile's `tracker.md`), title, description, and a label or type for feature vs bug |
| north-star | `get_issue` → `save_issue` with `id` and a **`patch`** that appends or replaces the `## North Star` section only. Human-readable part (objective, ACs, out of scope) in the open; call-sites and edge cases in a collapsed `+++ Agent notes` … `+++` block. Then `save_comment` with the `North Star v<k>` line |
| comment | `save_comment`. Collapsible: a line `+++ Agent notes`, the content, then `+++` on its own line |
| link-pr | automatic when the branch name contains the key (Linear's GitHub integration). Otherwise `create_attachment` with the PR URL |
| upload-image | `prepare_file_upload` (or `prepare_attachment_upload`) → upload → use the Markdown it returns in the comment |

## Gotchas
- Linear's "copy git branch name" suggests `<user>/eng-123-title` or `feature/eng-123`. Name branches
  by `mg-branch check`, not by Linear's suggestion.
- `@displayName` in a comment notifies that person; in a description it doesn't. Mention only on request.
- Upload URLs are signed and expire after a few minutes: upload right before posting.
