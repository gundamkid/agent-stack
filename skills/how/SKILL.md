---
name: how
description: "Explain how part of a codebase works: subsystem architecture, runtime flow, onboarding mental model, and placement / ownership / layering (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Use for \"how does X work\", a walkthrough before changing unfamiliar code, or getting oriented in a repo. Read-only. For why it was built that way, use why."
disable-model-invocation: true
---

# How

Explore the codebase to answer "how does X work?" questions, so the user ends up with a mental model
good enough to start working in that area.

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

## 1. Explain

Delegate the exploration so the raw file reads stay out of the main conversation:

- **Harness with subagents (Claude Code):** spawn one `general-purpose` subagent. Give it the brief
  below, the user's question, the repo path, and anything from the conversation that sets the
  purpose (about to change it, reviewing it, debugging it).
- **Harness without subagents (Hermes, ...):** do the exploration yourself with the same brief.

Brief:

> You are writing an architectural explanation for a senior engineer. Explore the codebase and write
> an explanation that a senior engineer unfamiliar with this area could read and walk away with a
> solid mental model. They should understand the architecture well enough to start working in it
> confidently. You have read-only access to the codebase: do not edit, create or delete files, and
> do not run commands that change state.
>
> - If the repo root has a `.codegraph/` directory, start with CodeGraph (`codegraph_explore` MCP
>   tool, or `codegraph explore "<symbols or question>"` in the shell) before grep or reading files.
> - Ground every claim in code: cite `file_path:line_number` for the entry points, the key types and
>   the hops of the flow.
> - Cover what the parts are, how a request or event moves through them, where state lives, and the
>   boundaries (what owns what, what may call what). For a placement question, name the layer or
>   package and the existing code it would sit next to.
> - Write in the user's language (personal rules). Keep identifiers, paths, commands and quotes in their original form.

## 2. Present

Present the subagent's output. Light edits for clarity or context from the conversation are fine.
Do not substantially rewrite it. Point to `why` for questions about motivation that the code cannot
answer.
