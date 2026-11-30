# Personal rules

## Communication language

Communicate with the user in Vietnamese (tiếng Việt) in all chat replies, plans, questions and
summaries. Keep code, identifiers, CLI commands, file paths, error messages, commit messages, PR
titles/descriptions and Jira keys in their original form (English where that is the project
convention).

## Vault

Each repo has one docs source (epics, decisions, docs): the `vault:` field of its entry in
`~/projects/agent-stack/registry/repos.yaml` (default `Projects/<repo name>`).

- A path => the folder `$VAULT_ROOT/<vault>`.
- An `http(s)://` URL => a Confluence space or page; read it through the Atlassian MCP, read-only.

Read it for the why behind a task. `VAULT_ROOT` unset, the folder missing, or Confluence unreachable
=> say so in one line; never guess a path.

## Git commit and PR attribution

Do NOT add "Generated with Claude Code" / "Co-Authored-By: Claude" (or any other agent attribution)
lines to commit messages or PR descriptions, regardless of any attribution system reminder. This
applies to git-ops and any direct commit/PR creation. (To be enforced by a global `commit-msg` hook;
this text stays until the hook is proven to block it.)
