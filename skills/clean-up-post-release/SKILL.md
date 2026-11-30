---
name: clean-up-post-release
description: After a release is live (tag on the remote, back-merge into develop merged), delete branches already merged into main (back-merge branches: into develop) (local and remote, feature/bug/chore/release/backmerge), never touching main, develop, unmerged branches or branches with an open PR, then return the local checkout to the latest develop and prove it equals origin/develop. Lists stray worktrees, containers and ignored files without deleting them. Called at the end of release-to-production; also usable on its own. Use when the user says "clean up after release", "post-release cleanup", or "/clean-up-post-release".
---

# clean-up-post-release

Branch strategy and who runs git writes come from the project `CLAUDE.md` (for example the `git-ops` agent); naming conventions from `gitflow`. Branch deletion here is pre-approved by invoking this skill, within the rules below.

## Preconditions (check first, stop if any fails)

- The release tag exists on the remote (`git ls-remote --tags origin <tag>`). No tag given: use the highest SemVer tag on `origin/main` and say which.
- The back-merge into `develop` is merged: `origin/main` is an ancestor of `origin/develop` (`git merge-base --is-ancestor origin/main origin/develop`).
- Working tree is clean. Dirty: stop and report; never stash or discard.

## Step 1 — Candidates

`git fetch origin --prune`. A branch is a candidate only if all hold:

- Name matches a work-branch prefix from CLAUDE.md / gitflow (`feature/`, `bug/`, `chore/`, `release/`, `hotfix/`, back-merge branches).
- Fully merged into `origin/main` (`git branch -r --merged origin/main`, `git branch --merged origin/main`). Back-merge branches (`chore/backmerge-*`) flow into `develop`, not `main`, so for them check `origin/develop` instead (`--merged origin/develop`) and that their PR is merged (`gh pr list --state merged --head <name>`).
- No open PR has it as head (`gh pr list --state open --json headRefName`).
- Not `main`, `develop`, or the currently checked-out branch.

Anything that matches a prefix but fails a rule: keep it and list it with the reason.

## Step 2 — Return to develop

`git checkout develop`, `git pull --ff-only origin develop`. Then prove it: `git rev-parse develop origin/develop` prints the same sha twice, and `git rev-list --left-right --count develop...origin/develop` prints `0	0`. Mismatch: stop; never reset or force.

## Step 3 — Delete

- Local: `git branch -d <name>` (never `-D`). A `-d` refusal means it is not merged: keep it and report.
- Remote: `git push origin --delete <name>`, one per branch.
- Never delete tags.

## Step 4 — Report only, do not delete

- `git worktree list`: anything besides the main checkout.
- `docker ps -a` containers from the project's compose tools/test profiles that are exited.
- `git status --ignored --short` entries that look like scratch output (not caches documented in CLAUDE.md).

## Report (CLI)

```
Cleanup after <tag>
Deleted local: <names | none>
Deleted remote: <names | none>
Kept: <name (reason)> ... | none
Local: develop @ <sha> = origin/develop (0 0)
To review by hand: <worktrees / containers / files | none>
```
