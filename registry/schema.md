# Registry format

`registry/repos.yaml` is local to each machine/company and gitignored. Create it with
`bin/init scan PATH...` (only the paths you name), then fill the `?` fields by hand.
`bin/init check` lists what is still open.

```yaml
defaults:                 # optional, per repo group
  company:
    forge: bitbucket
    workspace: <workspace>
    tracker: jira:<KEY>
    branch_name: feature/<KEY>-<n>

repos:
  - name: my-service
    path: org/my-service          # relative to $PROJECTS_ROOT (default ~/projects), or absolute
    owner: personal | company      # picks a `defaults` group
    forge: github | bitbucket | gitlab
    remote: <owner>/<repo>
    tracker: github-project#<n> | jira:<KEY>
    default_branch: main
    long_lived: [main, develop]    # filled by scan, for reference
    protected: [main]              # production branches: agent never pushes/merges, always PR
    integration: develop           # where feature PRs land
    staging: staging               # branch that deploys to staging, if any
    branch_name: feature/<issue#>-<slug>
    source: declared | inferred | user
    ci: github-actions | bitbucket-pipelines | jenkins | none found
    stack: [go, node]
    agent_section: CLAUDE.md (tracked) [Git Workflow]
    check: make check              # one command, non-zero on failure
    up: make up                    # start the app locally
    verify: none | e2e-test/ | e2e-test/ (http) | <driver CLI>
    tier: A | B | C
    vault: Projects/my-service     # the repo's one docs source: a folder relative to $VAULT_ROOT (default Projects/<name>)
                                   # or a Confluence URL, e.g. https://<site>.atlassian.net/wiki/spaces/<KEY>
    tier_target: A
```

Tiers: **A** personal, CI + verification, agent may merge low-risk classes. **B** company,
verification exists, agent stops at a PR with a verdict. **C** no automated verification yet; first
job is to build it.

The repo's own `CLAUDE.md` / `AGENTS.md` agent section is the source of truth; the registry is an
index of it. When they disagree, fix the repo and re-scan.
