# agent-stack

Canonical skills, agents, rules, hooks and templates for every agent harness. See `README.md`.

## Agent

- **Forge:** GitHub (`gundamkid/agent-stack`, public)
- **Tracker:** none
- **Check:** none yet
- **Up:** n/a (no app)
- **Docs:** `README.md`

## Git Workflow

Trunk-based, single maintainer. Overrides the `gitflow` skill defaults for this repo.

- **Protected branches:** none
- **Work branch:** `main` (no `develop`, no feature branches required)
- **Commit and push:** directly to `main` is allowed. Still: explicit-path staging, Conventional
  Commits, no force-push, no attribution lines.
- **Releases / tags:** none

## Rules

- Any change under `skills/`, `agents/` or `rules/` changes behavior of every future session:
  the user approves the content before it is committed.
