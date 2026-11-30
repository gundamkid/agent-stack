---
name: gitflow
model: haiku
description: >
  Guides and executes the standard GitFlow workflow for any project. Trigger this skill when the
  user mentions: creating a new branch, merging a branch, releasing a version, hotfix, gitflow,
  commit message, CHANGELOG, version tag, PR checklist, or any git operation related to the
  development process. Always use this skill when the user asks "how do I create a branch",
  "I'm fixing an urgent bug", "preparing a release", "how should I write a commit message", or
  "where do I merge into".
---

# GitFlow Global Skill

Standard GitFlow workflow for every project. Read this file in full before any git operation.

## Project overrides (read first)

If the project's `CLAUDE.md` has a **Git Workflow** / **Git flow** / branch strategy section, it
**overrides** this skill for: branch names, source and target branches, merge order, commit scopes,
issue-number conventions, merge style, and protection rules. Where `CLAUDE.md` is silent, use this
skill. If they conflict, follow `CLAUDE.md` and mention the difference to the user. If the project
has no such section and the task does not name the source/target branch for a non-default flow,
stop and ask.

## Forge

Read the `Forge:` line from the repo's agent section in `CLAUDE.md` / `AGENTS.md` (the registry is
generated from that section). If the repo does not declare it, stop and ask; do not guess from the
remote host. Commands in this file are written for GitHub; on Bitbucket use the equivalents below.

| Action | GitHub | Bitbucket |
|---|---|---|
| Find open PR for a branch | `gh pr list --head <branch> --state open` | Atlassian MCP `executeRead` `listBitbucketRepoPullRequests` (filter source branch, state OPEN) |
| Open PR | `gh pr create --base <target> --title ... --body ...` | Atlassian MCP `executeWrite` `createBitbucketRepoPullRequest` (title, description, source, destination) |
| Merge PR | `gh pr merge <n> --merge` | Not by agent: the user merges in Bitbucket |
| PR template file | `.github/pull_request_template.md` | `.bitbucket/pull_request_template.md` |

Bitbucket via the official `claude.ai Atlassian MCP`: get `cloudId` from
`getAccessibleAtlassianResources` and pass it top-level (not inside `inputs`); call `discover` for
the exact inputs; do not pass `responseFields` (it returns `{}`). Only `executeRead` and
`executeWrite`: never merge, decline, approve, request changes, edit or delete a PR unless the
caller explicitly asks. The workspace comes from the project's `CLAUDE.md`.

## Non-negotiable rules

1. **Never push directly to `main` or `develop`** (or the project's protected branches), even if
   branch protection is not enabled (free plans cannot enforce it). Every change reaches them
   through a **Pull Request**.
2. **Never `git merge` into `main`/`develop` locally and push.** Merge the PR on the forge
   (`gh pr merge <n> --merge`), then `git pull` the updated branch.
3. Never force-push, `--no-verify`, or bypass checks. If blocked, stop and tell the user.
4. Never rebase a shared (pushed) branch.
5. Stage by explicit path (`git add <path>...`); never `git add -A` / `git add .`. Check
   `git status --short` before committing.
6. On any conflict (merge, rebase, cherry-pick): abort, stop and report the file and hunk. Never
   resolve silently.
7. Commit, push, open or merge a PR **only when the user asks**. Invoking the `release-to-production`
   skill and approving its plan is that request for the whole release flow (release PR, tag, back-merge).
   A `chore/*` PR into `develop` that the reviewer approved, with CI green, is also covered
   (`implement-task` GitHub profile, Step 5e): the user approved that rule in advance.

## Branch structure

| Branch | Purpose | From | PR into |
|---|---|---|---|
| `main` | Production, always stable, every commit is a release | — | — |
| `develop` | Integration of completed work | — | — |
| `feature/*` | New work, improvements, non-urgent refactors | `develop` | `develop` |
| `bug/*` | Non-urgent bug found in dev/test | `develop` | `develop` |
| `release/*` | Release prep: version bump, CHANGELOG, blocker fixes only | `develop` | `main`, then back-merge to `develop` |
| `hotfix/*` | Urgent production bug | `main` | `main`, then back-merge to `develop` (or open `release/*`) |

> `feature/*` and `bug/*` are always created from `develop`, NEVER from `main`.
> Naming: `<type>/<short-slug>` by default (e.g. `feature/add-login`). A project may add an issue
> number or rename `bug` (see Project overrides).

## Workflows

All workflows share the same shape: **branch, commit, push branch, PR, merge PR on the forge.** Merged branches are cleaned up after the release is live (see Post-release cleanup), not right after each merge.

### Feature / Bugfix

```bash
git checkout develop && git pull origin develop
git checkout -b feature/<slug>            # or bug/<slug>

git commit -m "feat(<scope>): <subject>"  # Conventional Commits
git push -u origin feature/<slug>

gh pr create --base develop --title "feat(<scope>): <subject>" --body "..."
# after approval/merge on GitHub (keep the branch until Post-release cleanup):
gh pr merge <n> --merge
git checkout develop && git pull origin develop
```

`bug` vs `hotfix`: use `bug/*` when the bug is not (yet) in production or not urgent; use
`hotfix/*` when it is live and needs an immediate patch.

### Release

Automated end to end by the `release-to-production` skill (which follows the steps below). This section is the manual reference.

```bash
git checkout develop && git pull origin develop
git checkout -b release/<version>         # e.g. release/1.2.0
# only: version bump, CHANGELOG update, release-blocking fixes. No new features.
git push -u origin release/<version>

gh pr create --base main --title "chore(release): v<version>" --body "..."
gh pr merge <n> --merge                    # into main

git checkout main && git pull origin main
git tag -a v<version> -m "Release v<version>"
git push origin v<version>                 # pushing a tag is allowed; pushing commits to main is not

# back-merge main into develop through a PR as well
git checkout develop && git pull origin develop
git checkout -b chore/backmerge-v<version>
git merge --no-ff origin/main
git push -u origin chore/backmerge-v<version>
gh pr create --base develop --title "chore: back-merge v<version> into develop" --body "..."
gh pr merge <n> --merge --delete-branch
git push origin --delete release/<version>
```

If a project's CI deploys on push to `main`, tell the user the release PR merge is the deploy moment.

#### Post-release cleanup

Run only after the release is live in production (tag pushed, back-merge PR merged), and only when the user asks. Automated by the `clean-up-post-release` skill. Merged `feature/*`, `bug/*` and `chore/*` branches may be kept until this point. List first, get the user's approval, then delete:

- Local and remote branches already merged into `develop`/`main` (`feature/*`, `bug/*`, `chore/*`, `release/*`): `git branch -d`, never `-D`; remote via `git push origin --delete`. Run `git fetch --prune` first.
- Stray worktrees: `git worktree list`, then `git worktree remove`.
- Leftover test containers / compose tools profiles: `docker ps -a`, then `docker compose down`.
- Temporary code and scratch files outside git: check `git status --ignored`.

Never delete an unmerged branch or anything not clearly junk; ask instead.

### Hotfix

```bash
git checkout main && git pull origin main
git checkout -b hotfix/<slug>
git commit -m "fix(<scope>): <subject>"
git push -u origin hotfix/<slug>

gh pr create --base main --title "fix(<scope>): <subject>" --body "..."
gh pr merge <n> --merge --delete-branch

git checkout main && git pull origin main
git tag -a v<patch-version> -m "Hotfix v<patch-version>"
git push origin v<patch-version>
```

Then back-merge into `develop` with a PR (same back-merge steps as Release). If a `release/*`
branch is open, back-merge into that branch instead of `develop`.

## Conventional Commits

```
<type>(<scope>): <subject>

[body - optional]

[footer - optional]
```

| Type | When | SemVer |
|---|---|---|
| `feat` | New feature | MINOR |
| `fix` | Bug fix | PATCH |
| `perf` | Performance | PATCH |
| `docs` | Docs only | - |
| `style` | Formatting, no logic change | - |
| `refactor` | Restructure, no behavior change | - |
| `test` | Tests | - |
| `chore` | Build, deps, housekeeping | - |
| `ci` | CI/CD config | - |
| `revert` | Revert a commit | - |

Breaking change: `!` after the type, or a `BREAKING CHANGE:` footer, bumps MAJOR.
Subject: imperative, no trailing period. Examples: `feat(auth): add Google OAuth2 login`,
`fix(payment): handle null card expiry date`, `chore(deps): upgrade axios to 1.6.0`.

## Versioning (SemVer)

`MAJOR.MINOR.PATCH`: breaking = MAJOR, backward-compatible feature = MINOR, fix = PATCH.
Bumping MAJOR resets MINOR and PATCH to 0; bumping MINOR resets PATCH to 0.

## CHANGELOG

`CHANGELOG.md` at project root, updated before every release. Template: [`references/changelog-template.md`](references/changelog-template.md)

## Pull Request checklist

Details and the PR template: [`references/pr-checklist.md`](references/pr-checklist.md). Before merging:

- [ ] Branch created from the right source and PR targets the right base (table above)
- [ ] `git diff --stat origin/<base>...HEAD` shows only the intended files/commits (else stop and report)
- [ ] Commits follow Conventional Commits
- [ ] Self-review done, tests pass, no secrets or debug leftovers
- [ ] CHANGELOG updated (release/hotfix)

Team notes: pull before branching, keep merged branches until the release is live, then run Post-release cleanup, tag every release on `main`.
