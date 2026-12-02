# agent-stack

Canonical skills, agents, rules, hooks and templates for every agent harness. See `README.md`.

## Agent

- **Forge:** GitHub (`gundamkid/agent-stack`, public)
- **Tracker:** none
- **Check:** none yet
- **Up:** n/a (no app)
- **Docs:** `README.md`

## Git Workflow

Gitflow as in the `gitflow` skill (branch table, PR rules). Single maintainer. Notes for this repo:

- **Protected branches:** `main`, `develop`. `main` is public: forks install from it, and it moves
  only through a release.
- **Primary checkout stays on `develop`:** `bin/init link` symlinks skills and agents to it, so
  `develop` is what every local session runs.
- **Work branch:** `<type>/<slug>` from `develop` (`feature/`, `bug/`, `chore/`, `docs/`), PR into
  `develop`, merged on the user's go. Test a skill change before its PR merges: check the branch out
  in the primary checkout (never a worktree) and run the skill on real work.
- **Commits, pushes, PRs:** through `git-ops`. Explicit-path staging, Conventional Commits, PR text
  in English, no force-push, no attribution lines.

## Release

Read by `release-to-production` / `clean-up-post-release`. Released on the user's call, once
`develop` has run locally for a while.

- **Version files:** `CHANGELOG.md`
- **Tag / branch:** tag `vX.Y.Z` on `main`, branch `release/X.Y.Z`, back-merge `chore/backmerge-vX.Y.Z`
- **Deploy workflow:** none (forks pull `main`)
- **Board:** the `Issue con` tables of the epics in this repo's vault folder (`epics/`), column
  `Trạng thái`: a unit merged into `develop` is `Ready to Release`, a released one is `Done`. A unit
  that needs more detail gets its own vault file, linked from its row.
- **Pre-release checks:** none

## Rules

- Any change under `skills/`, `agents/` or `rules/` changes behavior of every future session:
  the user approves the content before it is committed.
