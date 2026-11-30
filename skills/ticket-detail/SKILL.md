---
name: ticket-detail
description: Read a Jira ticket through the official `claude.ai Atlassian MCP` server, summarize it, and make sure Story Points is set. If Story Points is missing, propose a value and ask the user to approve before writing. Use when the user says "read ticket", "ticket detail", "pick up ticket", "what's next", or gives a Jira key (e.g. PROJ-5284) or a *.atlassian.net/browse URL.
---

# ticket-detail

Read a Jira ticket, summarize it, and ensure `Story Points` is set. Uses the `mcp__claude_ai_Atlassian_MCP__*` tools (official server). The old custom `atlassian` server is removed; do not use `mcp__atlassian__*`.

## Hard rules

- **Never write Story Points without explicit user approval.** Always propose first, wait for confirmation.
- Read-only by default. Do not comment, transition, assign, create sub-tasks or edit any other field unless the user asks.
- Do not self-approve anything outside this skill's scope (see global Decision Authority rules).
- For comments, edits and transitions follow the write rules of the `jira` skill.

## Step 0 — Setup

Tools are deferred. Load schemas first with ToolSearch, e.g. `select:mcp__claude_ai_Atlassian_MCP__getJiraIssue,mcp__claude_ai_Atlassian_MCP__searchJiraIssuesUsingJql,mcp__claude_ai_Atlassian_MCP__editJiraIssue,mcp__claude_ai_Atlassian_MCP__discover,mcp__claude_ai_Atlassian_MCP__executeRead`. Operations that are not primary tools (issue type fields, remote links) go through `discover`, then `executeRead` / `executeWrite`, with `cloudId` as a top-level argument.

`cloudId`:
- URL given (`https://<site>.atlassian.net/browse/KEY-1`): use `<site>.atlassian.net`.
- Bare key, or hostname rejected: call `getAccessibleAtlassianResources`, use the `cloudId` of the site. If several sites, ask the user.
- Reuse it for the rest of the session.

## Step 1 — Identify the ticket

Input may be a key (`PROJ-5284`) or a URL. With no input, list candidates and ask which one to read:

```
searchJiraIssuesUsingJql: assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC
```

Keep `maxResults` small (<= 20) and request only `summary,status,issuetype,priority`.

## Step 2 — Fetch

1. `getJiraIssue` with `responseContentFormat: "markdown"` and `fields: ["summary","description","status","issuetype","priority","labels","assignee","reporter","parent","subtasks","issuelinks","comment"]`.
2. Find the Story Points field. Do not guess the id; it differs per site and project.
   - `discover` "get jira issue type fields" and run it with `executeRead` for the project and issue type (or read the issue with `view: "evidence"`, which maps custom fields to labels), pick the field named `Story Points` (or `Story point estimate`), note its `customfield_*` id.
   - Re-read the issue with that id in `fields` to get the current value.
   - If the project has no such field on this issue type, say so and stop at the summary.
3. Linked work: fetch `parent`, `subtasks` and relevant `issuelinks` with another `getJiraIssue`; stop at depth 1 unless the user asks for more. Use `discover` "get jira issue remote links" for external links (PRs, Confluence, Figma).
4. Links found in the description or comments: Jira key or URL, read as above. Confluence, Figma, Bitbucket PR: list them, do not open unless asked.

## Step 3 — Summarize

Keep it short. Sections:

- **Header:** `KEY title` — Type / Status / Priority / Assignee / Story Points (`—` if unset)
- **Goal:** 1-2 sentences.
- **Acceptance criteria:** as written in the ticket. If absent, say so; do not invent.
- **Sub-tasks / linked issues:** key, summary, status. Mark blockers (`is blocked by`) clearly.
- **Blockers / open questions:** unmet dependencies, external prerequisites, ambiguous AC, decisions that need the user.
- **Recent comments:** only if they change scope or decisions.
- **External links:** list only.

Do not restate the whole description.

## Step 4 — Story Points check

Classify the ticket:

| Kind | How to detect | Action |
|---|---|---|
| **Single ticket** | Story / Task / Bug with no sub-tasks | Estimate it directly |
| **Parent / Epic** | Issue type Epic, or has sub-tasks or child issues | Do **not** auto-estimate. Discuss with the user: estimate per sub-task, roll up, or break down first |

If Story Points is already set, report it and skip the proposal. Mention a mismatch only if the scope in the ticket clearly contradicts it.

If Story Points is missing on a single ticket, propose a value based on: number of files/layers touched, new vs. existing code, external dependencies, testing/AC effort, ambiguity.

Use the Fibonacci scale: `1, 2, 3, 5, 8, 13`.

| Points | Rough effort |
|---|---|
| 1 | trivial, <= 1h (copy change, config tweak) |
| 2 | small, ~half a day |
| 3 | ~1 day |
| 5 | ~2-3 days, several files/layers |
| 8 | ~1 week, high uncertainty or cross-team |
| 13 | too big |

If the project's CLAUDE.md or the user defines a different scale or mapping, use that instead.

**13 or more: do not just set it.** Recommend breaking it into sub-tasks; propose a breakdown (title + points per sub-task) and discuss with the user.

Present the proposal as:

```
Proposal for KEY
- Story Points: 3   (reason: 2 files + API integration, AC needs a manual check)
Approve? (yes / adjust: ...)
```

Wait for the user's answer.

## Step 5 — Write (only after approval)

```
editJiraIssue
  issueIdOrKey: <KEY>
  fields: { "<story-points-customfield-id>": <number> }
```

Send a number, not a string. Never touch other fields. Re-read the issue afterwards and confirm the final Story Points in one line. If the edit is rejected (field not on the edit screen, permission), report the exact error and stop.

## Step 6 — Next step hint

End with one short suggestion, no action taken:

- Which sub-task is actionable now (dependencies satisfied) and which is blocked.
- A branch name following the repo convention (e.g. `feature/<KEY>-<slug>`), if the project CLAUDE.md or git history shows one.
