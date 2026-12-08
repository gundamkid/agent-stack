# implement-task — GitHub profile

Read by `SKILL.md` when the input is a GitHub issue. Flow: issue -> branch in the primary checkout -> plan -> implementation -> AC verified -> commits -> PR into `develop` (automatic) -> CI + review watch -> (user merges) -> Status Ready to Release.

## Who does what

Main thread (needs full context, never second-hand):
- Read the issue, Project item, PR checks, PR reviews and comments. Read-only `gh` calls (`gh issue view`, `gh project item-list`, `gh pr view`, `gh pr checks`, `gh api` GET) run directly in the main thread. This is an exception to the project rule "never run gh directly", granted by the user for reading only, so nothing is lost in a hand-off.
- Read and edit code, run lint/tests, decide, talk to the user.

`git-ops` agent (light, independent jobs; it does not see this conversation):
- Every write: create branch, commit, push, `gh pr create`, Project item edits, any other git/gh state change.
- Watching a PR for the *existence* of new comments (Step 5c). It does not read or interpret them for the main thread.
- Invoke the `/gitflow` skill before the first git operation. One explicit brief per job: repo path, branch, base, files to stage, commit message, PR title/body, stop conditions. Batch independent steps into one brief when it saves a round trip.

Extra out of scope here: set Size / Estimate without approval (see `read-task`); any Status change other than In Progress (3b) and Ready to Release (Step 6), unless the user names it; create sub-issues or close the issue by hand. No worktrees: use a normal branch in the primary checkout.

## Step 1 — Read the issue

Fetch the issue body and every comment **verbatim**, plus the Project item (Status, Priority, Size, Estimate, sub-issues). Follow `read-task` Steps 0-2 for resolving the repo/project, but run the calls yourself.

Do NOT run `read-task` Step 3 and do NOT show the user a separate issue summary. The summary is folded into the plan in Step 3a. Only speak up here if a gate trips.

Extra gates:
- Run `$AGENT_STACK_DIR/bin/check-task <N> --repo <owner/repo>`. FAIL => show the listed violations and ask the user to fix the issue (or rewrite it from `$AGENT_STACK_DIR/templates/issue.md`) before coding. PASS => no question. An issue written before the template (no `## AC` / `## Verify` headings) => say so in one line and fall back to the generic AC gate.
- Size/Estimate: only if the Project has both fields and they are empty, follow `read-task` Step 4 (propose, wait for approval). If the fields do not exist, skip silently.

## Step 2 — Branch

Base `develop`. Name: `<type>/task-<spec-id>-<title-slug>`.

- `<type>`: `feature` for new work, `bug` for bug fixes, `chore` for tooling/build/docs/housekeeping (issue title prefix `chore(...)`, e.g. `chore/task-43-fe-build-single-source`). Hotfix off `main` => check the `gitflow` skill. Unclear => ask.
- `<spec-id>`: task id from the issue title/body (e.g. `09b`), not the issue number. No spec id => use the issue number (e.g. `feature/task-38-openapi-spec-11-routes`); do not ask.
- `<title-slug>`: the issue title, so the branch is readable without looking up the id. Drop the leading `type(scope):` / `task 09b` prefix, lowercase, ASCII only (strip Vietnamese diacritics), words joined by `-`, at most ~40 chars cut at a word boundary. Example: issue "feat(fe): task 09b home V2 (hero + GameCard 4:5)" => `feature/task-09b-home-v2-hero-gamecard`.

Do not stop to confirm the name. Create the branch (one `git-ops` brief, see the checks in `SKILL.md` Step 2), then show the name in the Step 3a plan header. Ask first only if the type is unclear.

## Step 3 — profile parts

- 3a header: `#N title`, Status / Priority / Size / Estimate (`—` if unset), branch name.
- 3b: right after plan approval, before editing files, if the Project item Status is not already In Progress, set it via `git-ops` (`gh project item-edit`, ids from `gh project field-list` / `item-list`). The user pre-approved this transition for this skill. Report it in one line.
- 3c: frontend uses Node 22 (`nvm use 22`), `npm test`. Toolchain commands come from the project `CLAUDE.md`.

## Step 5 — Push and open the PR (automatic)

When every AC is verified (or `needs human`) and the commits are made, push and open the PR without asking. Local manual testing is not a gate. Via `git-ops`:

1. Run the PR checklist from `SKILL.md` Step 5 with target `develop`.
2. Push the feature branch (normal, no force).
3. `gh pr create --base develop`. Title `type(scope): summary`. Body: fill `$AGENT_STACK_DIR/templates/pull_request.md` (or the repo's `.github/pull_request_template.md` when present; same headings). `Refs #N` (use `Closes #N` only if the user says merging should close the issue). `## Why` quotes the epic goal from the issue's `## Epic` verbatim (no epic => the issue's goal). `## AC` is the 4a checklist with `needs human` items listed. `## Decisions` lists every decide-and-log choice made during the work, one line each, or `none`.
4. Do not merge, do not delete the branch, do not change Status.

### 5b. Watch CI (main thread)

Check the PR's checks yourself (`gh pr checks <n>`, or `--watch` in the background). Report green or the first failing check with its decisive line. A CI failure caused by this change: fix it (Step 5d). A failure unrelated to the change: report it and stop.

### 5c. Watch for review comments

Right after the PR opens, and again after every fix push, brief `git-ops` to poll for new reviews or comments on the PR (about every 30 s for up to 5 minutes; reviewers usually comment within 3-4 minutes) and report only: whether anything new appeared, and the comment ids and authors. It must not summarize or interpret them.

If something new appeared, the main thread reads it itself, in full, with `gh pr view <n> --json reviews,comments` and `gh api repos/<owner>/<repo>/pulls/<n>/comments`. If nothing appeared within the window, say so and stop watching.

A review round is one reviewer verdict on one head. At most **three rounds** per PR: if the third round still has a blocking finding, stop fixing and hand the PR to the user with the open findings.

Log one `5c` row per round: `$AGENT_STACK_DIR/bin/runlog add <run> <actor> <repo> implement-task 5c <ok|fail> "round <n>: verdict=approved|needs-fix error=<x> warning=<y> nit=<z>" "PR #<n>"`: `ok` for `approved`, `fail` for `needs-fix`. The counts are the findings newly filed in that round, by severity, so the sum over rounds is the total raised. Take them from the machine line on the reviewer's verdict comment, `<!-- review round=<n> head=<sha7> verdict=... error=<x> warning=<y> nit=<z> -->`. A verdict comment without that line: read the comment, count the findings yourself, and add a `decision` row `fact: no machine review line on PR #<n> round <r>`. No reviewer on the PR => no row.

### 5d. Handle comments

For every comment, tell the user in one line whether it is **on scope** or **out of scope**, with the reason, then act:

- **On scope** = concerns code, spec or config this PR adds or changes, or an AC of the issue, and the fix stays inside the approved plan. Fix it, re-run the affected checks, make a new commit (never amend a pushed commit), push via `git-ops`, then go back to 5b and 5c.
- **Out of scope** = concerns code or behavior this PR does not touch, new work beyond the AC, or anything on the Decision Authority list. Do not fix it. Leave it for the user (they may open a follow-up issue); do not open one yourself.
- Intent unclear or scope borderline: say so and ask before touching anything.
- Do not reply to comments unless the user asks.

### 5e. Merge on approval (chore PRs)

The reviewer's approval is the trigger. The user pre-approved merging a `chore/*` PR without asking once the reviewer approves it. Read the reviewer's latest verdict and act on its kind:

| Verdict | Do |
|---|---|
| A blocking finding | Fix it (Step 5d), push, next round (Step 5c). After the third round, stop and hand the PR to the user |
| Approved, no nits | Merge |
| Approved, with non-blocking nits | Handle each nit (below), then merge. No further review round |

Each nit, by the Step 5d scope test:

- **On scope:** fix it. All nit fixes go in one commit that touches only what the nits point at. A nit that is wrong is dropped, with the reason in one line. A fix that needs more than the nit names is not a nit: treat it as a blocking finding and take a new round.
- **Out of scope:** do not fix it and do not let it hold the merge. Tell the user in one line; a follow-up is the user's call.

Before merging, all three must hold. One fails => do not merge; say which and leave the PR to the user.

1. **CI is green** on the head being merged (re-run after a nit commit), or `gh pr checks <n>` reports no checks for the branch. Mandatory.
2. The PR base is **`develop`**. Never `main`.
3. The branch is `chore/*` and no AC is `needs human`. A `feature/*`, `bug/*`, `hotfix/*` or `release/*` PR is never merged here: the user merges it.

Merge with one `git-ops` brief: confirm lines 1 and 2 itself and stop if either fails, then `gh pr merge <n> --merge` (no squash, no branch delete). Continue with Step 6 and tell the user in one line that the PR was merged on the reviewer's approval.

Log with `$AGENT_STACK_DIR/bin/runlog add <run> <actor> <repo> implement-task decision agent "<what>" "<evidence>"` (run = this implement run): one row per nit (`scope: fixed nit <summary>` or `scope: dropped nit <summary>, <reason>`) and one for the merge (`scope: merged PR #<n> on approval`, evidence = head sha). A merge the user later reverts gets a `reversed` row.

No reviewer verdict within the Step 5c window => do not merge; report and stop.

## Step 6 — After the merge

When the PR is merged (by the user, or under Step 5e, or you see it merged when checking): confirm with `gh pr view <n> --json state`, then via `git-ops` set the Project Status to Ready to Release (match the option name case-insensitively; if none or ambiguous, stop and show the option list). Report it in one line. Leave the issue open unless the user says otherwise.

Log the `ship` row on the issue's write-task run: find its run id with `awk -F'\t' -v k='<issue URL>' '$5 == "write-task" && $6 == "9" && $9 == k {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u` (the write-task post row, step 9, carries the issue URL as its whole evidence; a run that only mentions the issue does not match). No match, or more than one run => no `ship` row: log `$AGENT_STACK_DIR/bin/runlog add <run> <actor> <repo> implement-task decision agent "fact: <0|count> write-task runs for #<n>" "<issue URL>"` on this implement run instead. One run => `$AGENT_STACK_DIR/bin/runlog add <write-task run> <actor> <repo> write-task ship <ok|fail> "PR #<n> merged" "<PR url>"`. `fail` if this implement run logged any `ac-changed` or `ac-deferred` row, else `ok`. The `ship` row goes on the write-task run only, never on this implement run.

In the same `git-ops` brief, return the primary checkout to `develop` so the user can inspect it for quick checks: working tree must be clean (if dirty, stop and report; never stash or discard), `git checkout develop`, `git fetch origin` then `git pull --ff-only origin develop`. Then prove local equals remote: `git rev-parse develop origin/develop` must print the same sha, and `git rev-list --left-right --count develop...origin/develop` must print `0	0` (no ahead, no behind). If not equal, stop and report; never reset or force. Do not delete the merged feature branch (kept until the gitflow Post-release cleanup). Report the current branch, the shared sha and the `0 0` result in one line.

## Step 7 — notify lines

```
PR: <url>   CI: <green | failing: check>
Review: <no comments in window | n comments, fixed / waiting on user>
Status: <In Progress | Ready to Release>
Next (not done yet): user merges the PR  (or: merged on approval, Step 5e)
```
