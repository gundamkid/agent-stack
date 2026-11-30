# Pull Request Checklist

PR template for a project: copy the block below to `.github/pull_request_template.md` (GitHub) or
`.bitbucket/pull_request_template.md` (Bitbucket) and trim it to the project's needs. On Jira
projects replace `Closes #` with `Jira: <KEY-123>`.

Before opening the PR: `git diff --stat origin/<target>...HEAD` and
`git log --oneline origin/<target>..HEAD` must show only the intended files and commits. If the
source branch is not based on the target (e.g. a diverged staging branch), do not open the PR:
stop and report.

```markdown
## Description

<!-- What changes and why. 1-3 sentences. -->

Closes #

## Type

- [ ] feat  - [ ] fix  - [ ] refactor  - [ ] docs  - [ ] chore / ci

## Acceptance criteria verified

<!-- One line per AC from the issue: how it was checked. -->

-

## Checklist

- [ ] Branch from the right source, PR targets the right base
- [ ] Commits follow Conventional Commits
- [ ] Self-reviewed, no debug leftovers or secrets
- [ ] Tests pass
- [ ] CHANGELOG / README updated if needed (required for release and hotfix)

## Breaking changes

- [ ] None
- [ ] Yes (describe impact and migration):
```

## Per branch type

**Feature / bug (into `develop`)**
- Created from `develop`, targets `develop`.
- Conventional Commits, self-review, tests pass.
- Nice to have: screenshot for UI changes, test steps.

**Release (into `main`)**
- CHANGELOG complete, version bumped, CI green.
- After merge: tag `vX.Y.Z` on `main`, then back-merge `main` into `develop` via PR.

**Hotfix (into `main`)**
- Created from `main`. CHANGELOG updated (Unreleased, Fixed).
- Clear description of bug and fix. May be fast-tracked, but never skip CI/tests.
- After merge: tag a patch version, then back-merge into `develop` (or the open `release/*`) via PR.

## Branch protection

Where the plan supports it, protect `main` and `develop` (Settings, Branches): require a PR,
require status checks and up-to-date branches, no bypass. Review approvals are optional for
solo projects.

On plans without protection rules (e.g. GitHub Free private repos) this is **a convention only**:
the agent and the team must not push to these branches directly (see SKILL.md, non-negotiable rules).
