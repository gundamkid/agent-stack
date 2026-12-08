# implement-task — Jira profile

Read by `SKILL.md` when the input is a Jira ticket. Flow: ticket -> worktree + branch -> plan -> implementation -> AC verified -> commit -> (user's local test) -> staging PR on Bitbucket.

The branch strategy (base branch, branch names, staging flow, worktree location, whether the staging PR is the feature branch itself or a cherry-picked branch) lives ONLY in the project's `CLAUDE.md`. This file has no default branch names. If `CLAUDE.md` does not define them, STOP and ask (and offer to record the answer there). PR hygiene lives in the `gitflow` skill.

## Who runs git

- Short chain (one commit, one push, one PR): the main thread runs it itself.
- Long chain (many branches/worktrees, cleanup, sync-up, many commits): delegate to the `git-ops` agent with ONE brief containing explicit state (paths, branch names, PR target, titles, descriptions) and HARD stop conditions, because it does not see this conversation and its run time is unpredictable. Every brief must say: do only the listed steps; if any check differs from the expected state (unexpected files, extra commits, conflict), STOP and report without pushing or opening a PR; never change git config, never run `husky install` or other install/prepare scripts; no force, no deletes beyond the list; no attribution lines.

Extra out of scope: PR into the release/mainline branch, release PR, post-merge cleanup (`release-ticket`, only when the user asks); transition the Jira ticket or comment on it (the user does it, or asks via the `jira` skill).

Extra hard rule: `vn/` line (BeYeu): the staging flow is not defined yet. If the ticket targets `vn/`, STOP and ask. The only push is the staging PR's source branch in Step 5.

## Step 1 — Read the ticket

Invoke the `ticket-detail` skill for the key/URL.

Extra gates:
- Story Points missing => `ticket-detail` proposes a value and waits for approval; follow its rules.
- Identify the target deployment line from the ticket and the project's `CLAUDE.md`; ask if unclear.

## Step 2 — Worktree + branch

Read `CLAUDE.md` for: base branch, branch name pattern, commit message convention, **worktree location**.

- Branch type, name pattern and base branch: exactly as `CLAUDE.md` defines. Unsure => ask.
- The primary worktree is never used for ticket work. Create the ticket worktree at the location `CLAUDE.md` defines. If the ticket or the user already gives a branch/worktree, use that and skip this derivation. No location defined => STOP and ask.
- Check the target path before creating: the parent exists or may be created, the path is empty or absent. A path that looks like a typo (e.g. a username that does not exist) => ask.
- Strategy not defined in `CLAUDE.md` => STOP and ask (also offer to record the answer; do not write it without approval).

Run in the main thread, from the primary worktree, after the clean-status and fast-forward checks in `SKILL.md` Step 2:
- `git worktree add -b <branch> <path> <base>` with the exact branch name and worktree path
- verify with `git worktree list` and `git status --short`; do not push, no force

All following steps run inside that worktree.

## Step 3 — profile parts

- 3a header: `KEY title`, Story Points (`—` if unset), branch, worktree path.
- 3b: nothing to transition (Jira is the user's).
- 3c worktree bootstrap (a new worktree has no `node_modules`, `.env*`, build output). The long-lived staging worktree is kept as the test environment; use it as the source:
  - `.env*`: symlink from the primary checkout (`ln -s <primary>/.env .env`). Never copy or print secrets. Only create a link that does not exist yet; never move, replace or delete an existing file or link. Remove only links you created, when you are done.
  - `node_modules`: if the ticket does NOT touch `package.json`/lockfile/Node version, symlink it from the staging worktree, but first check staging is at the same dependency state: `git -C <staging> rev-parse HEAD` and `git diff <staging-HEAD> HEAD -- package.json <lockfile>` must be empty, otherwise install fresh. If the ticket DOES touch dependencies, do a fresh install from the lockfile in the worktree (`npm ci` when a lock exists); never symlink then.
  - A symlinked `node_modules` must never be written to by an install.
- 4a extra: for a dependency or build-config ticket, run a clean install from the lockfile and the project's build command (e.g. `npm ci` then `npm run build:dev`) in the worktree. A passing e2e or build on a stale or symlinked `node_modules` does not verify a dependency change. State in the summary what the checks ran against (commit SHA, how `node_modules` was produced).
- 4a "Why": use the ticket's goal; there is no `## Epic` section to quote.

## Step 5 — Staging PR, after the user's local test

Gate: ask the user whether local testing is done and the staging PR should be opened. Do not open it before the answer. If the user is not ready, stop after Step 4; nothing is pushed.

If there are no code commits (docs-only), skip staging, say so, and hand off to `release-ticket`.

The staging flow comes from `CLAUDE.md`. Two shapes exist; follow the one the project defines, and STOP and ask if it is not defined:
- **Direct:** the feature branch is PR'd straight into the staging branch (no extra branch).
- **Cherry-pick:** the staging branch is not in sync with the base branch, so the feature branch must not be PR'd into it (it would drag in unrelated commits). Create `<branch>-staging` from the remote staging tip, cherry-pick the code commits only, in order; on conflict `git cherry-pick --abort`, STOP, report file and hunk.

Steps:
1. `git fetch origin`; prepare the source branch as above.
2. PR checklist from `SKILL.md` Step 5 with target = the staging branch. Otherwise STOP before pushing.
3. Push (normal, no force).
4. Create the Bitbucket PR into the staging branch, merge strategy merge_commit. Title `type(scope): summary (KEY)`. Description: Jira link, one line per change, how to verify on staging. No attribution lines.
5. Do not merge, do not transition Jira, do not delete anything. The feature worktree stays for `release-ticket`.

## Step 6 — After the user merges the staging PR

When the user says it is merged, verify on the staging worktree: pull it, refresh `node_modules` per the bootstrap rules (fresh `npm ci` when dependencies changed), run the build and the e2e there. Staging verification beyond that, and any Jira step, is the user's.

When the staging verification above is done, log the `ship` row on the ticket's write-task run: find its run id with `awk -F'\t' -v k='<KEY>' '$5 == "write-task" && $6 == "9" && $9 == k {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u` (the write-task post row, step 9, carries the key as its whole evidence; a run that only mentions the key, such as a dependency line, does not match). No match, or more than one run => no `ship` row: log `$AGENT_STACK_DIR/bin/runlog add <run> <actor> <repo> implement-task decision agent "fact: <0|count> write-task runs for <KEY>" "<KEY>"` on this implement run instead. One run => `$AGENT_STACK_DIR/bin/runlog add <write-task run> <actor> <repo> write-task ship <ok|fail> "staging verified" "<staging PR url>"`. `fail` if this implement run logged any `ac-changed` or `ac-deferred` row, else `ok`. The `ship` row goes on the write-task run only, never on this implement run. This profile has no review-watch step, so no `5c` rows.

## Step 7 — notify lines

```
Staging PR: <url or "not opened">
To verify on staging: <what to check; human step>
Next (not done yet): user merges the staging PR and verifies on staging, then tells me -> release-ticket
```
