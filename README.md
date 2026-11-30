# agent-stack

One place for the skills, subagents, rules and templates that coding agents (Claude Code, and any
other harness that reads Markdown skills) use across all of my repos. Edit a skill here once and
every harness and every account on the machine picks it up through symlinks.

The stack is opinionated: agents work from a written contract (an issue with acceptance criteria),
stop and ask before decisions that are hard to undo, cite evidence for every claim, and never merge
to production on their own.

## Concepts

| Term | Meaning here |
|---|---|
| **Harness** | The program that runs the model: Claude Code, or another agent CLI. Each has a config dir (`~/.claude`, ...). |
| **Skill** | A folder with a `SKILL.md`: a procedure the agent loads when a request matches its description (`brainstorm`, `implement-task`, ...). |
| **Subagent** | An agent definition (`agents/*.md`) the main agent hands a bounded job to, with its own tools and model (`git-ops`, `task-writer`, `e2e-tester`). |
| **Rules** | Always-on instructions (`rules/*.md`) imported into the harness's global `CLAUDE.md`. |
| **Registry** | `registry/repos.yaml`: a local, gitignored index of your repos (forge, tracker, branches, check command, docs location). |
| **Vault** | A folder of Markdown (an Obsidian vault works) that holds the *why*: epics and decision logs per repo. |
| **Tracker** | Where the *what* lives: GitHub issues/Projects or Jira. |

Four places, one kind of content each:

| Place | Holds |
|---|---|
| agent-stack (this repo) | How agents work: skills, agents, rules, templates, scripts |
| Vault | Why: epics, discussion, decisions, resume notes |
| Tracker (GitHub / Jira) | What to implement: issues, acceptance criteria, status |
| Each project repo | Code, and how to run it (an `## Agent` section in its `CLAUDE.md`) |

## How work flows

```
 idea ──► brainstorm ──► breakdown ──► write-task ──► implement-task ──► release
          (decisions,    (split into   (issue with     (branch, plan,     release-to-production (GitHub)
           epic doc)      PR-sized      AC, linted     code, PR; stops    release-ticket        (Jira)
                          units)        by check-task)  before merge)      clean-up-post-release
```

Around that loop:

- **Understand code:** `how` (how it works), `why` (why it is this way, from commits/PRs/tickets),
  `teach` (both, explained at your pace), `recall` (catch up on past sessions on a topic).
- **Verify in the running app:** `e2e-init` scaffolds an `e2e-test/` folder in a project,
  `e2e-feature-map` keeps an inventory of features agents can drive, `e2e-regression` adds and runs
  Playwright regression cases. The `e2e-tester` subagent runs them.
- **Tracker helpers:** `read-task` (GitHub issue + Project fields), `ticket-detail` and `jira`
  (Jira through the Atlassian MCP).
- **Git:** `gitflow` (branch/commit/release conventions), carried out by the `git-ops` subagent.

The rule that ties it together is [`rules/decision-authority.md`](rules/decision-authority.md):
schema, API contracts, new dependencies, architecture, anything outward-facing or hard to reverse
=> the agent stops and asks. Naming, file placement, small refactors => the agent decides and logs
the decision in the PR body.

## Repository layout

```
agent-stack/
├── skills/                 one folder per skill, each with SKILL.md (+ references/templates)
│   ├── brainstorm/  breakdown/  write-task/  read-task/  ticket-detail/  jira/
│   ├── implement-task/     SKILL.md + github.md / jira.md (one flow per tracker)
│   ├── release-to-production/  release-ticket/  clean-up-post-release/  gitflow/
│   ├── how/  why/  teach/  recall/
│   ├── e2e-init/           SKILL.md + templates/ copied into a project's e2e-test/
│   ├── e2e-feature-map/  e2e-regression/
│   └── html-to-nextjs/
├── agents/                 subagent definitions: git-ops, task-writer, e2e-tester
├── rules/
│   ├── decision-authority.md   what the agent decides vs. asks (shared by everyone)
│   └── personal.md             my own preferences: reply language, vault, no attribution lines
├── templates/              epic, issue (GitHub), issue/bug (Jira), PR body, decisions log,
│                           repo agent section
├── registry/
│   ├── schema.md           format of repos.yaml
│   └── repos.yaml          your local index (gitignored, created by bin/init scan)
└── bin/
    ├── init                link skills/agents into a harness, scan repos, create vault, health check
    ├── check-task          lint an issue body against its template
    ├── runlog              append/report a TSV log of every skill run
    └── transcripts         list and search Claude Code chat transcripts (used by recall)
```

### Skills

| Skill | What it does |
|---|---|
| `brainstorm` | Turns a rough idea into closed decisions; writes an epic doc to the vault. |
| `breakdown` | Splits an epic into units that each land and verify on their own. |
| `write-task` | Writes a GitHub issue or Jira ticket from closed decisions, lints it, posts after approval. |
| `read-task` | Reads a GitHub issue and its Project fields; fills Size/Estimate with approval. |
| `ticket-detail` | Same for a Jira ticket (Story Points). |
| `jira` | Read, comment, edit and transition Jira issues. |
| `implement-task` | Issue/ticket to PR: branch, approved plan, code, AC verified, PR. Stops before merge. |
| `gitflow` | Branch, commit-message, CHANGELOG, release and hotfix conventions. |
| `release-to-production` | GitHub flow: version + CHANGELOG, release PR, tag, deploy watch, back-merge. |
| `release-ticket` | Jira/Bitbucket flow: PR into release branch, release PR, cleanup. |
| `clean-up-post-release` | Deletes merged branches after a release, never touching protected ones. |
| `how` / `why` / `teach` | Explain how code works, why it is that way, or both at your pace. |
| `recall` | Rebuilds context on a topic from past chats and the shared record. |
| `e2e-init` | Scaffolds `e2e-test/` (`ui` profile with Playwright, or `http` profile for APIs). |
| `e2e-feature-map` | Creates, updates, checks or sweeps the project's feature map. |
| `e2e-regression` | Adds and runs regression cases (`ui` profile). |
| `html-to-nextjs` | Ports static HTML mockups to Next.js + Tailwind v4 + shadcn/ui. |

### Subagents

| Agent | Job |
|---|---|
| `git-ops` | Executes git/forge steps it is handed: branches, commits, merges, tags, PRs (GitHub via `gh`, Bitbucket via Atlassian MCP). |
| `task-writer` | Writes epics, breakdowns and issues from closed decisions; never decides an open choice. |
| `e2e-tester` | Runs a project's e2e cases or feature-map sweep and reports faithfully; never edits code. |

## Setup

### Requirements

- `git`, `bash`, `python3` (for `bin/transcripts`)
- [Claude Code](https://claude.com/claude-code), or another harness that loads Markdown skills
- `gh` (GitHub CLI), authenticated, for GitHub repos
- The Atlassian MCP connector, only if you use Jira, Bitbucket or Confluence
- Node.js, only in projects where you use the e2e skills

### 1. Clone

```sh
git clone https://github.com/gundamkid/agent-stack.git ~/projects/agent-stack
cd ~/projects/agent-stack
```

Fork it first if you want to change skills for yourself.

### 2. Link skills and agents into your harness

```sh
bin/init link                  # into $CLAUDE_CONFIG_DIR, or ~/.claude
bin/init link ~/.claude-work   # another Claude Code config dir, if you run several accounts
```

Each skill folder and agent file becomes a symlink, so `git pull` here updates every harness. An
existing file with the same name is never overwritten; `init` prints `skip` and you decide.

Harnesses that are not Claude Code: point their skills directory setting at `skills/` (read-only),
or pass their config dir to `bin/init link`.

### 3. Load the rules

Rules are not symlinked; import them from the harness's global instructions file, e.g.
`~/.claude/CLAUDE.md`:

```markdown
@~/projects/agent-stack/rules/decision-authority.md
@~/projects/agent-stack/rules/personal.md
```

`rules/personal.md` holds my preferences (replies in Vietnamese, no agent attribution lines in
commits). Edit it, or leave it out and write your own.

### 4. Register your repos

```sh
bin/init scan ~/projects/my-app ~/projects/work   # a repo, or a folder of repos; only what you name
```

This writes `registry/repos.yaml` (gitignored) with forge, remote, branches, CI and stack detected
from each repo. Fill the fields left as `?` by hand (tracker, check command, tier, ...). The format
and the tiers are in [`registry/schema.md`](registry/schema.md). Re-run `scan` any time; existing
entries are kept.

Each project repo should also carry an `## Agent` section in its own `CLAUDE.md` (or `AGENTS.md`)
with its forge, tracker, check and run commands. Start from
[`templates/agent-section.md`](templates/agent-section.md). The repo is the source of truth; the
registry is an index of it.

### 5. Create the vault

```sh
echo 'export VAULT_ROOT="$HOME/vault"' >> ~/.zshrc   # or ~/.bashrc; then open a new shell
bin/init vault                                     # Projects/<repo>/epics/ + decisions-log.md per repo
```

Agents read `VAULT_ROOT`, so nothing hard-codes the path. A repo's folder is `$VAULT_ROOT/<vault>`,
where `<vault>` is its `vault:` field in the registry (default `Projects/<repo name>`). A repo whose
docs live in Confluence sets `vault:` to the Confluence URL instead; agents read it through the
Atlassian MCP. `bin/init vault` never overwrites existing files.

Per repo the vault holds `epics/<slug>.md` (from [`templates/epic.md`](templates/epic.md)) and
`decisions-log.md` (one row per decision; an epic gets one row pointing to it).

### 6. Check

```sh
bin/init check
```

Reports broken or missing links, registry paths that no longer exist, open `?` fields, and whether
`VAULT_ROOT` is set with a folder for every repo.

## Everyday use

Talk to the agent; skills trigger from what you ask, or call them by name (`/brainstorm`):

- "brainstorm a CSV export for reports" → decisions + epic doc
- "breakdown the csv-export epic" → PR-sized units
- "write task for unit 1" → issue drafted, linted, posted after you approve
- "implement #42" or "implement PROJ-123" → branch, plan for approval, code, PR
- "release to production" → version, CHANGELOG, release PR, tag, deploy watch
- "how does auth work", "why do we retry 3 times", "teach me the billing flow"
- "recall the csv export work" → where you left off

Helpers you can run yourself:

```sh
bin/check-task 42                       # lint issue #42 against templates/issue.md
bin/check-task draft.md --template jira # lint a Jira description saved to a file
bin/runlog stats                        # runs, failures and who decided what, per skill
bin/transcripts list --grep "csv"       # past chats in this workspace mentioning csv
```

## Changing the stack

- Edit skills, agents and rules here, never in a harness dir (those are symlinks).
- A change under `skills/`, `agents/` or `rules/` changes every future session, so review it like
  code before committing.
- New skill: create `skills/<name>/SKILL.md` with `name` and `description` frontmatter, then run
  `bin/init link` again.
