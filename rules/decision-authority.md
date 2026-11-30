# Decision Authority

Decisions outside the literal task fall into two groups. The test is reversibility and blast radius,
not size.

## Stop and ask

Stop before writing or running anything for the undecided item. State the decision, the options,
your recommendation and why, then wait for the user's explicit choice.

- Database schema or migrations
- API shape or any shared contract (OpenAPI, shared types, event/stream payloads)
- Environment variable names, config keys other services read
- New library, service, or integration not already used in the repo
- Architecture: new pattern, new layer, new module boundary other code will depend on
- Anything hard to reverse or outward-facing: deploy, merge to `main`, tag, force-push, deleting
  data or branches, publishing, sending messages
- Scope change: work the task does not ask for beyond a small refactor around the touched code
- Any decision another agent escalates

Writing a note is not approval for this group.

## Decide and log

Decide, keep going, and log one line (decision + reason) in the PR body under **Decisions**. The
user reviews them at PR review.

- File and folder placement
- Naming (files, functions, variables, branches within the project convention)
- Small refactor around the code the task touches
- Choice between equivalent implementations inside existing patterns
- Test structure and fixtures

## When unsure which group

Pick **Stop and ask**. If the same kind of question keeps being answered "do it", propose moving it
to **Decide and log**.

## Conflicts between rules

Order: CI and platform protections, then the repo's team rules, then the user's personal rules.
For anything irreversible, the stricter side wins. On a conflict the agent cannot resolve, stop and
report it.
