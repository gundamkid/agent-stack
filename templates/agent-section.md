<!--
Agent section for a repo's CLAUDE.md / AGENTS.md. Facts only: commands, tracker, branches.
No behavior rules aimed at other people. On a team repo, adding it needs team agreement;
until then keep it in a local untracked file. Keys mirror `registry/schema.md`;
`bin/init scan` reads this section.
-->

## Agent

- **Forge:** <github | bitbucket | gitlab> (`<owner>/<repo>`)
- **Tracker:** <github-project#N (owner `<owner>`) | jira:<KEY> | none>
- **Docs:** <one source: vault folder | Confluence URL | README.md> (registry `vault:` holds the same value)
- **Check:** `<one command, non-zero on failure>`
- **Up:** `<start the app locally>` | n/a
- **Verify:** <none | `e2e-test/` | `e2e-test/ (http)` | driver CLI>
- **Tier:** <A | B | C>

## Git Workflow

- **Protected branches:** <main, ...> (agent never pushes or merges; always a PR)
- **Feature source:** `<branch features are cut from>`
- **Feature target:** `<branch feature PRs land in>`
- **Staging:** <branch that deploys to staging | none>
- **Branch name:** `<feature/<issue#>-<slug>>`, bugs `<bug/...>`
- **Commit:** Conventional Commits, explicit-path staging, no attribution lines
- **Release:** <tag `vX.Y.Z` on main, see `## Release` | none>
