# agent-stack

Canonical skills, agents, rules, hooks and templates for every agent harness. See `README.md`.

## Agent

- **Forge:** GitHub (`gundamkid/agent-stack`, public)
- **Tracker:** none
- **Check:** none yet
- **Up:** n/a (no app)
- **Docs:** `README.md`

## Git Workflow

GitHub flow, single maintainer. Overrides the `gitflow` skill defaults for this repo.

- **Protected branches:** none. `main` is public: forks install from it.
- **Work branch:** one branch per change off `main` (`feat/`, `fix/`, `docs/`, `chore/`); no `develop`.
- **Local test:** check the branch out in the primary checkout (the one `bin/init link` points at),
  never a worktree, and run the changed skill on real work before the PR is merged.
- **Merge:** PR into `main`, merged on the user's go. Explicit-path staging, Conventional Commits,
  no force-push, no attribution lines.
- **Releases / tags:** none.

## Rules

- Any change under `skills/`, `agents/` or `rules/` changes behavior of every future session:
  the user approves the content before it is committed.
