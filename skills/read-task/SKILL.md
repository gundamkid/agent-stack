---
name: read-task
description: Read a GitHub issue (task) and its GitHub Project fields, summarize it, and make sure Size and Estimate are set. If either is missing, propose values and ask the user to approve before writing. Use when the user says "read task", "read issue #N", "pick up task", "what's next", or pastes an issue URL/number.
---

# read-task

Read a GitHub issue, summarize it, and ensure `Size` and `Estimate` exist on its GitHub Project item.

## Hard rules

- **Never write Size/Estimate to the Project without explicit user approval.** Always propose first, wait for confirmation.
- Read-only by default. Do not create branches, edit code, change Status, or create sub-issues unless the user asks.
- Do not self-approve anything outside this skill's scope (see global Decision Authority rules).

## Step 0 — Resolve project context

Take repo, owner, Project number, and field names from the **project's CLAUDE.md** (the repo being worked in). If absent:

1. Repo: `gh repo view --json nameWithOwner -q .nameWithOwner`
2. Projects: `gh project list --owner <owner>`; if more than one plausible match, ask the user which one.
3. Fields: `gh project field-list <number> --owner <owner> --format json`

Needed fields: `Size` (single select: XS/S/M/L/XL), `Estimate` (number, **hours**). If the Project lacks either field, say so and stop at the summary.

If `gh` fails with a missing scope error, tell the user to run `! gh auth refresh -s project`.

## Step 1 — Identify the issue

Input may be `#6`, `6`, or an issue URL. With no input, list candidates (`Ready` first, then `Backlog`):

```
gh project item-list <number> --owner <owner> --format json --limit 200
```

and ask which one to read.

## Step 2 — Fetch

```
gh issue view <n> --json number,title,body,state,labels,assignees,comments,milestone,url
gh project item-list <number> --owner <owner> --format json --limit 200   # filter content.number == <n>
```

Filter with `--jq`, never by piping into `python3 -c`/`-e`. `gh project item-list` and `gh project view` accept `--jq`; a `python3 -c` one-liner is flagged as script execution and is blocked outright in unattended turns (e.g. a background-delegation result), so the `--jq` form works everywhere:

```
gh project item-list <number> --owner <owner> --format json --limit 200 \
  --jq '.items[] | select(.content.number==<n>) | {number: .content.number, status: .status}'
```

From the item, read: Status, Priority, Size, Estimate, Iteration, Parent issue, Sub-issues progress. Also check linked PRs and sub-issues (`gh api repos/<repo>/issues/<n>/sub_issues`) if relevant.

## Step 3 — Summarize

Keep it short. Sections:

- **Header:** `#n title` — Status / Priority / Size / Estimate / Iteration (`—` if unset)
- **Goal:** 1–2 sentences.
- **Tasks:** if the body has sub-tasks (e.g. `T4.1`, `T4.2`), list each with state (⬜/✅), owner (human vs agent), `Depends`, and acceptance criteria (AC).
- **Blockers / open questions:** unmet dependencies, external prerequisites (API keys, infra, human actions), ambiguous or untestable AC, decisions that need the user.
- **Recent comments:** only if they change scope or decisions.

Do not restate the whole body. Do not invent requirements.

## Done check (parent / epic)

When asked "is #n done / move it to Ready to Release", a parent issue is done only when every sub-issue has reached the terminal merge status (for boards that track merge-to-develop, that is `Ready to Release`). Do not trust the parent's own Status — it lags behind its sub-issues.

1. Read the sub-issue list from the body (`## Sub-issues`) and fetch each one's Status via the `--jq` filter above.
2. Cross-check with merged PRs: `gh pr list --repo <repo> --state all --json number,state,mergedAt,headRefName`, and confirm `git log origin/<base>` contains the merge commits. Board Status can be set by hand; `MERGED` plus the merge commit is ground truth.
3. Board Status changes go through the project's `git-ops` subagent (repo AGENTS.md), not the main thread. Delegate the `gh project item-edit`, then verify by re-reading the item-list yourself — a subagent's "done" is a self-report, not a verified fact.

## Step 4 — Size and Estimate check

Classify the issue:

| Kind | How to detect | Action |
|---|---|---|
| **Single task** | No sub-tasks / sub-issues | Estimate it directly |
| **Parent / epic** | Has sub-issues, or a body with multiple `T*` tasks | Do **not** auto-estimate. Discuss with the user: estimate per sub-task, roll up, or breakdown first |

For a single task with missing Size and/or Estimate, propose values:

1. **Estimate (hours)** from: number of files/layers touched, new vs. existing code, external dependencies, testing/AC effort, ambiguity. Round to 0.5h under 4h, otherwise whole hours.
2. **Size** from the Estimate:

   | Size | Estimate |
   |---|---|
   | XS | ≤ 1h |
   | S | ≤ 3h |
   | M | ≤ 1 day (≤ 8h) |
   | L | ≤ 3 days (≤ 24h) |
   | XL | > 3 days |

3. If only one of the two is missing, derive the missing one from the existing one and flag any mismatch with the table instead of silently overriding.
4. **XL ⇒ do not just set it.** Recommend breaking it into sub-issues; propose a breakdown (title + rough size per sub-issue) and discuss with the user.

Present the proposal as:

```
Proposal for #n
- Estimate: 4h   (reason: 2 files + API integration + cache fallback, AC needs manual network test)
- Size: M        (≤ 8h)
Approve? (yes / adjust: …)
```

Wait for the user's answer.

## Step 5 — Write (only after approval)

Get IDs: project id (`gh project view <number> --owner <owner> --format json -q .id`), item id (from item-list), field ids and Size option ids (from field-list).

```
# Size (single select)
gh project item-edit --id <item-id> --project-id <project-id> \
  --field-id <size-field-id> --single-select-option-id <option-id>

# Estimate (number, hours)
gh project item-edit --id <item-id> --project-id <project-id> \
  --field-id <estimate-field-id> --number <hours>
```

If the issue is not yet in the Project, ask before adding it (`gh project item-add`).

Re-read the item afterwards and confirm the final Size/Estimate in one line.

## Step 6 — Next step hint

End with one short suggestion, no action taken:

- Which sub-task is actionable now (dependencies satisfied) and which is blocked.
- Branch name following the repo convention (e.g. `feature/<n>-<slug>`), if the project CLAUDE.md or git history shows one.
