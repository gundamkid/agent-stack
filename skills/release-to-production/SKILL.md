---
name: release-to-production
description: Release everything in "Ready to Release" to production for the current project: collect tasks and commits since the last tag, propose the version and CHANGELOG (one approval gate), then autonomously create the release branch, bump version files, open the release PR into main, wait for green CI and the review window, merge, tag and push the tag, watch the deploy workflow, back-merge main into develop, move tasks to Done, and finish with clean-up-post-release. Reads branch strategy and the project's `## Release` section from CLAUDE.md, so it works across projects. Use when the user says "release", "release to production", "ship a release", "cut vX.Y.Z", or "/release-to-production".
---

# release-to-production

develop -> plan (approved) -> `release/X` -> PR into main -> CI + review window -> merge -> tag -> deploy watch -> back-merge -> Done -> `clean-up-post-release`.

One human gate (Step 2). After the user approves the plan, run to the end without asking, and stop only on the failure conditions listed below. Invoking this skill and approving the plan is the explicit user request that `gitflow` rule 5 requires for commit, push, merge and tag.

## Sources of truth (read first, every run)

1. Project `CLAUDE.md`: branch strategy, who runs git writes (for example a `git-ops` agent), check commands, and the `## Release` section. Branch rules there override `gitflow`.
2. `gitflow` skill: Conventional Commits, SemVer, CHANGELOG format, PR checklist.

### The `## Release` section (per project)

It must state:

- **Version files**: every file to bump besides `CHANGELOG.md` and the exact field (for example `api/openapi/openapi.yaml` `info.version`).
- **Tag / branch format**: for example tag `v1.3.0`, branch `release/1.3.0`.
- **Deploy workflow**: the workflow name and its trigger (for example `Deploy` on tag `v*`), or "none".
- **Board**: GitHub Project (owner, number) and the Status option names for "Ready to Release" and "Done", or "none".
- **Pre-release checks**: the local check command (for example `make check`).

If the section is missing or incomplete: infer each item from the repo (latest tags, workflows with `on: push: tags`, files containing the current version string, the board used by `implement-task`), show the inferred values in the Step 2 plan for confirmation, and propose adding the section to `CLAUDE.md` (through a normal chore PR, not inside the release).

## Who does what

Same split as `implement-task` (GitHub profile). The main thread runs reads (`git log`, `gh pr view/checks`, `gh run list/view`, `gh project item-list`), edits files and runs checks. Every git/gh write follows the project's rule (for example the `git-ops` agent with a self-contained brief: repo path, branch, base, explicit file list, message, stop conditions). No `Co-Authored-By` / "Generated with Claude Code" lines when the user's rules forbid them.

Brief hygiene for git-ops:
- Batch consecutive writes into one brief, one round trip each: (a) Step 3-4 commit + push + open PR; (b) Step 6 merge + verify + tag + push tag; (c) Step 7 back-merge branch + PR + wait for checks + merge; (d) Step 8 all board edits. Each brief keeps its own stop conditions.
- Every brief ends with "leave the primary checkout clean on `develop`" (fetch, `pull --ff-only`), unless a later step in the same brief needs another branch. Never leave the checkout on a release or back-merge branch.
- Board ids (project id, Status field id, option ids) come from the `## Release` section when present; do not look them up with `gh` again.

## Stop conditions (any step)

Stop, report the shortest decisive line, and wait for the user. Never work around:

- CI red on any PR in this flow.
- Merge conflict (release or back-merge): abort the merge, report files and hunks.
- Tag already exists, or a version file does not match the version.
- Deploy workflow fails or does not start: no retry, no tag deletion, no rollback. Rollback is the user's call.
- A review comment that is out of scope or unclear (see Step 5).
- Anything on the Decision Authority list in the global `CLAUDE.md`.

No force push, no `reset --hard`, no rebase of pushed branches, no deleting a tag.

## Step 1 — Collect (read-only)

- `git fetch origin --tags`. Last release tag `T` = highest SemVer tag on `main`.
- Commits: `git log --no-merges --format='%h %s' T..origin/develop`.
- Board items with Status "Ready to Release" (if a board is configured): issue number, title, linked/merged PR.
- Cross-check both ways:
  - A commit on develop that maps to no Ready to Release item (docs-only and chore commits may be fine): list it.
  - A Ready to Release item whose PR is not merged into develop: list it.
- Nothing new since `T`: say so and stop.

## Step 2 — Release plan (the only gate)

One message:

- **Version**: proposed `X` from SemVer over the commit types (`!`/`BREAKING CHANGE` = MAJOR, `feat` = MINOR, else PATCH), with the one-line reason. Offer the alternative if the call is close.
- **Included tasks**: `#N title` per Ready to Release item. Flag any mismatches from Step 1.
- **CHANGELOG draft**: the full `## [X] - YYYY-MM-DD` section in Keep a Changelog form (Added / Changed / Fixed / ...), one line per change with issue/PR refs, plus a 1-2 line summary. Leave out noise (review-nit fixes folded into their feature, reverted probe commits, pure CLAUDE.md wording).
- **Version files** to bump (from the Release section).
- **Deploy warnings**: config or infra changes in the release that need the server to match (compose limits, env vars, migrations). Derive them from the diff, not from commit titles: `git diff --stat T..origin/develop -- <migrations dir> 'docker-compose*' deploy .github/workflows '*.env*'`, then read the changed lines of each file listed. Group the result by task (`#N: what changes on the server`), and word each behavior claim (locks, downtime, ordering) only as far as the file shows it. No such file changed: write "none".

Ask `yes` / `adjust: ...`. Iterate until approved. From here on, run to the end.

## Step 3 — Release branch

- Clean tree; `develop` fast-forwarded to `origin/develop`; create `release/X` (format from CLAUDE.md) from it.
- Edit: CHANGELOG (move `[Unreleased]` content into `[X]`, keep an empty `[Unreleased]`, update compare links) and every version file.
- Run the pre-release checks. Failure: stop.
- One commit `chore(release): vX` with exactly those files. Push.

## Step 4 — Release PR into main

`gh pr create --base main --head release/X`, title `chore(release): vX`. Body: summary, included tasks, the CHANGELOG section, deploy warnings, and "merging this PR, then tagging, deploys to production".

## Step 5 — CI and review window

- Watch checks until done. Red: stop.
- Review window: after the PR opens and after every fix push, wait about 5 minutes (reviewers usually comment within 3-4) and read new reviews and comments in full in the main thread (`gh pr view <n> --json reviews,comments`, `gh api repos/<owner>/<repo>/pulls/<n>/comments`).
- Each comment, one line to the user: on scope or out of scope.
  - On scope = a release blocker in what this release ships (wrong CHANGELOG line, wrong version, a broken file in the diff) whose fix is small and stays on `release/X`. Fix, new commit (no amend), push, back to the start of Step 5.
  - A small nit in a file the release diff already touches (a stale version string next to the bumped one, CHANGELOG wording, a wrong line in the PR body) is on scope too: fix it without asking, tell the user in one line. Ask only when the fix touches a file outside the release diff or changes behavior.
  - Anything else (new feature, refactor, unclear intent): stop and ask.
- Merge only when checks are green, the window has passed with nothing open, and the PR is mergeable.

## Step 6 — Merge, tag, deploy

1. `gh pr merge <n> --merge` (merge style from CLAUDE.md if it says otherwise). Do not delete `release/X` here; cleanup does it.
2. Fetch. Verify `origin/main` is the merge commit and every version file on `origin/main` reads `X`. Verify the tag does not exist locally or on the remote.
3. `git tag -a <tag> <merge sha> -m "Release <tag>"`; push only that tag. Do not touch the working tree for this (another job may be using it).
4. Deploy: find the run(s) the tag triggered (`gh run list --branch <tag>`), watch the deploy workflow to completion (`gh run watch <id> --exit-status`, in the background). Also report the other tag-triggered workflows. Fail: stop (see Stop conditions). No deploy workflow configured: say so and continue.
5. Smoke check (main thread, after the deploy run is green): `curl` the public URLs listed under "Smoke" in the `## Release` section, with status and `time_total`. A green workflow does not prove the app or its migrations work. Failing or slow: stop and report, no rollback. If the release touched the migrations dir, also tell the user to confirm the migrate version on the server (the main thread cannot read it); do not claim migrations ran.

## Step 7 — Back-merge

- Branch `chore/backmerge-vX` (or the CLAUDE.md format) from `origin/develop`; `git merge --no-ff origin/main`. Conflict: abort and stop.
- Diff vs `origin/develop` must contain only the release commit's changes; otherwise stop.
- Push, PR into develop (`chore: back-merge vX into develop`), wait for green checks, then `gh pr merge <n> --merge`.

## Step 8 — Board

Deploy green: move every item included in this release from "Ready to Release" to "Done" (option names matched case-insensitively from the Release section). No issue comments, the CHANGELOG is the record. Option missing or ambiguous: stop and list the options.

## Step 8b — Run log

Release is where every merge is seen, so it closes the implement runs nobody closed and logs the `ship` rows. For each included task with an issue number `N`, with `$AGENT_STACK_DIR/bin/runlog add` (actor = `<harness>/<model>` of this session, repo = the repo's `name` in `$AGENT_STACK_DIR/registry/repos.yaml`). `runlog path` fails (no log configured) => skip this step and say so in the report. Main thread, no `git-ops`; it is a local file append.

1. Implement run: `awk -F'\t' '$4 == "<repo>" && $5 == "implement-task" && $2 ~ /-implement-task-<N>$/ {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u | tail -1`. It has no `end` row => `runlog add <run> <actor> <repo> implement-task end ok "PR #<n> merged, closed at release <tag>" "<PR url>"`. No implement run => nothing here.
2. Write-task run: `awk -F'\t' -v k='<issue URL>' '$5 == "write-task" && $6 == "9" && $9 == k {print $2}' "$($AGENT_STACK_DIR/bin/runlog path)" | sort -u` (the post row carries the issue URL alone as evidence). Exactly one run, and no `ship` row with this PR url on it yet => `runlog add <write-task run> <actor> <repo> write-task ship <ok|fail> "shipped in <tag>, PR #<n>" "<PR url>"`: `fail` when the implement run has a `scope: ac-changed` or `scope: ac-deferred` decision row, else `ok`. No run or several => no `ship` row; if there is an implement run, log `runlog add <implement run> <actor> <repo> implement-task decision agent "fact: <0|count> write-task runs for #<N>" "<issue URL>"` on it instead.

## Step 9 — Cleanup

Invoke the `clean-up-post-release` skill with the version. It deletes merged branches and returns the checkout to the latest `develop`.

## Step 10 — Report (CLI)

```
Release <tag>
Tasks: #N title ... (now Done)
Release PR: <url> merged <sha>   Tag: <tag> -> <sha>
Deploy: <workflow> <success | failed: step>   Other tag runs: <name result ...>
Smoke: <url status time ...>   Migrations: <not in release | user to confirm on server>
Back-merge PR: <url> merged
Run log: <n> implement runs closed, <n> ship rows, <n> tasks without a write-task run | skipped: <reason>
Cleanup: <summary from clean-up-post-release>
Warnings / open: <items or "none">
```
