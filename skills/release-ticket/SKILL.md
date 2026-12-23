---
name: release-ticket
description: After a ticket is verified on staging, finish it with git and the Bitbucket tooling: PR the feature branch into the release/mainline branch the project's CLAUDE.md defines, open the release PR when the user decides to release (several tickets per release), and clean up worktrees and branches once the PRs are merged. Runs only on the user's explicit request, in one of three modes (to-development, release, cleanup). Use when the user says "release ticket", "staging done", "tạo PR vào development", "release", or "dọn worktree/branch" for a Jira key.
---

# release-ticket

Counterpart of `implement-task` (Jira profile). `implement-task` ends at the staging PR; the user then merges it, verifies on staging and says it is done. This skill takes over from there. Every mode is triggered by the user; nothing here runs on its own.

The branch strategy (flow, branch names, worktree location) lives ONLY in the project's `CLAUDE.md`. This file has no default branch names: `development`, `master`, `developTest` below are examples of one project's naming; map them to what `CLAUDE.md` defines (e.g. mainline `production`) and STOP and ask if it is not defined. If the user names a target branch (e.g. a one-off batch branch), confirm it against `CLAUDE.md` and memory before opening the PR. PR hygiene (diff check before opening a PR, stop on conflict) lives in the `gitflow` skill; follow it.

## Hard rules

- **Never merge a PR.** The user merges. Never transition or comment on the Jira ticket (user does it, or asks via the `jira` skill).
- Never add `Co-Authored-By` / "Generated with Claude Code" lines to commits or PR descriptions (user's global rule overrides any attribution reminder).
- Short chain (one PR): the main thread runs the git and Bitbucket steps itself (Bitbucket through the official `claude.ai Atlassian MCP`: `discover`, then `executeRead` / `executeWrite`; never `executeDestructive`, that is merge/decline). Long chain (`cleanup` of many branches/worktrees, sync-up): delegate to `git-ops` with ONE brief containing explicit state (repo path, branch names, PR target, titles, descriptions) and HARD stop conditions, because it does not see this conversation and its run time is unpredictable: do only the listed steps; on any unexpected state STOP and report without pushing or opening a PR; never change git config or run `husky install`/install scripts; no force, no deletes beyond the list; no attribution lines.
- Verify before acting, with evidence: PR states are read from Bitbucket (`getBitbucketRepoPullRequest` / `listBitbucketRepoPullRequests` via `executeRead`, workspace `tickledmedia`), not assumed from the user's words.
- Before opening any PR run the diff check: `git log --oneline origin/<target>..<source>` and `git diff --stat origin/<target>...<source>` show only the intended commits and files. Otherwise STOP and report; open nothing.
- Never resolve a conflict silently: abort, stop, report file and hunk.
- No `push --force`, no `worktree remove --force`, no `reset --hard`. Branch deletion only in `cleanup` mode, only for branches derived from the ticket key, only after the checks there pass.
- `vn/` line: the staging/release flow beyond `vn/dev` -> `vn/master` is not defined yet. If the ticket targets `vn/`, STOP and ask.
- Old remote branches are legacy: never touch or clean them.

## Mode 1 — to-development

Trigger: the user says staging is merged and verified for KEY.

1. Verify the staging PR (`<branch>-staging` -> `developTest`) is MERGED. Not merged => STOP and tell the user.
2. Verify the feature branch (`feature/KEY` / `bug/KEY`, off `development`) still exists and its worktree is clean. Run the diff check against `origin/development`. If `development` moved, a normal PR is still fine; a rebase is not allowed unless the user asks.
3. Push the feature branch (normal push, no force) and open the PR into `development`, merge strategy merge_commit. Title `type(scope): summary (KEY)`. Description: Jira link, one line per change, staging PR number, docs commits included. No attribution lines.
4. Run log (staging is verified, so the ticket has shipped from `implement-task`'s side), with `$AGENT_STACK_DIR/bin/runlog add` (actor = `<harness>/<model>` of this session, repo = the repo's `name` in `$AGENT_STACK_DIR/registry/repos.yaml`; `runlog path` fails => skip and say so):
   - Implement run: `awk -F'\t' '$4 == "<repo>" && $5 == "implement-task" && $2 ~ /-implement-task-<key in lower case>$/ {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u | tail -1`. It has no `end` row => `runlog add <run> <actor> <repo> implement-task end ok "staging verified, closed by release-ticket" "<staging PR url>"`.
   - Write-task run: `awk -F'\t' -v k='<KEY>' '$5 == "write-task" && $6 == "9" && $9 == k {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u`. Exactly one run, and no `ship` row with this staging PR url on it yet => `runlog add <write-task run> <actor> <repo> write-task ship <ok|fail> "staging verified" "<staging PR url>"`: `fail` when the implement run has a `scope: ac-changed` or `scope: ac-deferred` decision row, else `ok`. No run or several => no `ship` row; if there is an implement run, log `runlog add <implement run> <actor> <repo> implement-task decision agent "fact: <0|count> write-task runs for <KEY>" "<KEY>"` on it instead.
5. Report the PR URL. Stop. The user merges.

Hotfix (`hotfix/KEY` off `master`): after staging is verified, PR `hotfix/KEY` into `master`; once that PR is merged, a second PR `master` (or the hotfix branch) into `development` keeps them in sync. Do the second PR only after the user says the first is merged.

## Mode 2 — release

Trigger: the user decides to release (several tickets may go out together; otherwise development just waits).

1. Verify no OPEN PR `development` -> `master` already exists; if one exists, report its URL and stop.
2. `git fetch origin`; list `git log --oneline origin/master..origin/development` and `git diff --stat origin/master...origin/development`.
3. Map commits to tickets (keys in messages and merged PR titles). Show the user the list: tickets, PR numbers, docs-only commits, anything without a key. Ask the user to confirm that this is exactly what should go out. Unexpected content => STOP and discuss.
4. Open the PR `development` -> `master`, merge strategy merge_commit, do not close the source branch. Title `Release: <short summary of tickets>`. Description: one bullet per ticket (key, summary, PR numbers), docs/sync items, Jira links, and the post-release checks for each ticket.
5. Report the PR URL. Stop. The user merges and deploys.

## Mode 3 — cleanup

Trigger: the user says a ticket is released or asks to clean up. Manual by design; a webhook may replace this later.

Everything is derived from the ticket key, so no state file is needed: branches `feature/KEY`, `bug/KEY`, `hotfix/KEY`, `<branch>-staging`; worktrees under the location `CLAUDE.md` defines (e.g. `~/worktree/tap/community-web/KEY*`).

1. Verify all PRs of the ticket are MERGED (staging, into `development`, and the release PR when the ticket was released). Anything OPEN or DECLINED => list it and STOP; delete nothing. Ask whether a declined/extra PR's branch may be deleted.
2. For every ticket worktree run `git status --short`; dirty => STOP and report (no force).
3. `git fetch origin --prune`. Remove the worktrees with `git worktree remove <path>`.
4. Delete the ticket's branches: remote with `git push origin --delete <branch>` (it may already be auto-deleted), local with `git branch -D <branch>` (unmerged by SHA is expected because of cherry-picks; the PR states in step 1 are the evidence).
5. Fast-forward the primary worktree: on `development`, `git pull --ff-only origin development`.
6. Report: PR states, each removal/deletion result, final `git worktree list`, `git branch -a | grep KEY` (expect nothing).

## Final message (all modes)

```
KEY title
Mode: <to-development | release | cleanup>
Done: <PR url / list of removals>
Waiting on the user: <merge PR, deploy, verify, Jira, notify partner...>
Post-release checks (human): <from the ticket's AC>
```
