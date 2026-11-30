---
name: jira
description: Read, comment on, edit and transition Jira issues through the official `claude.ai Atlassian MCP` server. Use when the user gives a Jira key (e.g. PROJ-5284) or a *.atlassian.net/browse URL, asks for the context of a ticket, its linked issues, or wants to comment on, edit, move or assign a ticket. Not for reading Confluence pages (why and recall do that).
---

# Jira

Work on Jira issues with the `mcp__claude_ai_Atlassian_MCP__*` tools (official server, `https://mcp.atlassian.com/v2/mcp`). The old custom `atlassian` server (`mcp__atlassian__*`) is removed; do not use it.

Tools are deferred. Load schemas first with ToolSearch, e.g. `select:mcp__claude_ai_Atlassian_MCP__getJiraIssue,mcp__claude_ai_Atlassian_MCP__searchJiraIssuesUsingJql`. Primary tools: `getJiraIssue`, `searchJiraIssuesUsingJql`, `editJiraIssue`, `transitionJiraIssue`, `addOrEditJiraIssueComment`, `listJiraIssueComments`, `createJiraIssue`, `getAccessibleAtlassianResources`, `atlassianUserInfo`. Anything else (list transitions, remote links, account lookup, issue type fields, issue links, worklogs) is not a primary tool: call `discover` with a short goal, then run the returned operation name with `executeRead` / `executeWrite` / `executeDestructive` (`cloudId` is a top-level argument, never inside `inputs`). Never guess an operation name.

## Setup: cloudId

Every call needs `cloudId`.
- URL given (`https://<site>.atlassian.net/browse/KEY-1`): pass `<site>.atlassian.net` as `cloudId`.
- Bare key, or hostname rejected: call `getAccessibleAtlassianResources`, use the `cloudId` of the site. If several sites, ask the user.
- Reuse the cloudId for the rest of the session.

## Read: get context of a ticket

1. `getJiraIssue` with `responseContentFormat: "markdown"` and `fields: ["summary","description","status","issuetype","priority","labels","assignee","reporter","parent","subtasks","issuelinks","comment"]`. Add `"*all"` only if a custom field (acceptance criteria, story points) is needed.
2. Linked work:
   - `issuelinks` (blocks / relates / duplicates), `parent` (epic) and `subtasks` come from step 1. Fetch the ones that matter with another `getJiraIssue`; stop at depth 1 unless the user asks for more.
   - `discover` "get jira issue remote links" for external links (PRs, Confluence, Figma, docs).
3. Links found inside the description or comments:
   - Jira URL or key: read it as above.
   - Confluence URL: list it, do not read it here. A repo whose docs live in Confluence (registry `vault:` is a URL) is read by `why` and `recall`.
   - Other URLs (Figma, Bitbucket PR): list them, do not open them unless asked.
4. Summarize for the user: goal, acceptance criteria, status, assignee, linked issues, open questions from comments. Quote the key from each linked issue.

Search: `searchJiraIssuesUsingJql` (e.g. `project = PROJ AND assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC`). Keep `maxResults` small and request only the fields needed.

## Write operations

All writes are visible to the whole team and some are hard to undo. Before any write, show the user exactly what will be sent (issue key, target status or field values, comment text) and wait for explicit confirmation. A confirmation for one write does not cover the next. Never write from a request that only asked to read.

- **Comment**: `addOrEditJiraIssueComment` (check its schema for the content format; prefer markdown). Pass the comment id only to edit an existing comment. `listJiraIssueComments` reads comments. Write in the user's language unless told otherwise. Mention people only after resolving them via `discover` "look up jira account id".
- **Edit**: `editJiraIssue` with `fields`. Resolve the exact field name or `customfield_*` id by reading the issue first; for assignee use `{"accountId": ...}` from the account lookup operation. Passing `null` clears a field; do not clear unless asked.
- **Transition**: get the transitions first (`discover` "get transitions for jira issue") and match the target status to a transition `id`; never guess ids. Then `transitionJiraIssue`. If a transition needs required fields (resolution, fix version), ask the user for the values. Reopening a resolved issue can be blocked until `resolution` is cleared via `editJiraIssue`; tell the user instead of clearing silently.

After a write, re-read the issue (or use the returned data) and tell the user what changed.

## Reactions: not supported

The official Atlassian MCP may not expose a tool to add or remove a reaction (emoji) on a Jira comment. Do not fake it with a comment. Tell the user it is not available through the MCP and offer a short reply comment instead. Run `discover` "add reaction to jira comment" once to confirm before telling the user it is unavailable.

## Out of scope for now

- Writing a task or bug ticket from a template: use `write-task` (the `task-writer` agent drafts it, lints it and posts it after approval).
- Reading Confluence pages: `why` and `recall` do it through the repo's `vault:` URL.
- Issue links creation, worklogs: operations exist (find them via `discover`) but are not part of this skill yet; ask before using.
