---
name: e2e-regression
description: Regression cases of a project's `e2e-test/` folder (case markdown in `cases/` + Playwright specs in `tools/specs/`), `ui` profile only. Modes - `add <ticket|area>` drafts new cases from the feature map and the live app (capable model, drafts only, the user promotes to active); `run [ID ...|all]` runs cases through the e2e-tester agent and relays the verdict (run-only). Use when the user says "add e2e case", "write e2e for PROJ-1234", "run regression", "regression test", "run e2e", "chạy e2e", gives case IDs (SMOKE-001 ...), "e2e-regression", or when an AC qualifies for the regression suite. Not for the feature map or a sweep (`e2e-feature-map`).
---

# e2e-regression

Owns the regression suite: `cases/*.md`, `tools/specs/`, and `tools/run.sh run`. It reads the
feature map as the source of steps and selectors but never writes it; map work and sweeps belong to
`e2e-feature-map`.

Needs `e2e-test/project.md` and `tools/run.sh`; if missing, point to `e2e-init` and stop.

## Modes

- `add <ticket|area>`: draft new `draft` cases. Run with a capable model (Sonnet or the main thread), not Haiku.
- `run [ID ...|all]` (default `all` = every `active` case): run cases through the `e2e-tester` agent (Haiku) and relay the verdict. Run-only.

## Hard rules

- `PROFILE="http"` in `tools/config.sh` (API profile): regression cases are not supported yet (`run.sh run` exits 2 by design). Say so and stop, in both modes. The evidence for an API change is `e2e-feature-map sweep <files>` or a `drive` call quoted in the PR.
- Never report PASS for something that did not run. Doctor not READY, exit 2 or UNRUN is an environment problem, not a failure and not a pass.
- Never stop or kill anything except what `tools/run.sh start` / `drive open` started (`tools/run.sh stop`). No `pkill`/`killall`.
- Do not commit. Do not git pull, checkout or fetch; work on the checkout as it is and say which one.
- Never use `E2E_USE_EXISTING=1` unless the user asks for it explicitly.

### `add` only

- Promote an AC to a case only when all three hold: it is on a main user path, it cannot be checked at a cheaper layer (unit test, `curl`), and it has broken before or is likely to. Otherwise say so and stop; the AC's evidence stays in the PR.
- New cases are always `status: draft` with `@draft` in the spec title. Never set `active`, never edit or delete an `active` case, never loosen an assertion to get a pass.
- Read-only by default: no case that mutates data unless the user asks and `project.md` allows writes (then `writes: true`).
- Steps and selectors come from the feature file of the area and from driving the app, not from guessing or reading component source. If the feature file is missing or wrong, run `e2e-feature-map` (`create` or `drift`) first. A project without `features/` (older e2e-test) falls back to the ticket and the live page.
- Do not hard-code data that rots (titles, slugs, counts); assert shapes and relations, discover data from the page.
- Write only `cases/` and `tools/specs/`. A project scaffolded without `cases/` or `tools/specs/` (older e2e-test): copy `cases/_template.md` and `tools/specs/_helpers.js` from `~/projects/agent-stack/skills/e2e-init/templates/` first and say so.

### `run` only

- Do not edit cases, specs, `features/`, `tools/` or `config.sh`. New cases: `add`. Map changes: `e2e-feature-map`.

## Steps: `add`

1. Read `project.md`, `cases/_template.md`, existing case IDs (never reuse one, including retired), `features/README.md` and the feature file(s) of the area.
2. Read the ticket's AC. Apply the promotion rule; list the ACs that qualify and why.
3. `tools/run.sh start` if needed, `tools/run.sh doctor` (READY), then walk each case with `tools/run.sh drive` to confirm steps, selectors and the expected end state.
4. Write the cases into `cases/<TICKET-or-area>.md` from the template, and the specs into `tools/specs/` (titles `[CASE-ID] ... @draft`), reusing `specs/_helpers.js` and the selectors the drive confirmed.
5. Run each new case by ID (`tools/run.sh run <ID>`); report pass/fail honestly, unrun if it could not run. Stop only what you started.
6. Summarise: new IDs, what each asserts, which feature file it covers, results, what is deliberately not covered, and the promotion steps (status `active` + drop `@draft`).

## Steps: `run`

1. Find the target: `git rev-parse --show-toplevel` (or the path the user names). It must contain `e2e-test/project.md` and `e2e-test/tools/run.sh`.
2. Pick the cases: the IDs given, else `all` (every `active` case). If `all` selects no active case, say so and offer `e2e-feature-map sweep` instead of running nothing.
3. Spawn `e2e-tester` with a self-contained brief: the `e2e-test/` path, mode `cases` and its IDs, the flow (environment check, status, start if needed, doctor, run, stop what it started, confirm the ports are closed), and "run-only: do not edit cases, specs or the feature map". Default model; `model: sonnet` only if the user asks to diagnose failures.
4. Spot-check the claim that matters before relaying (`reports/latest/summary.json` totals, one screenshot of a reported failure, the app port closed). Do not redo the agent's run.
5. Relay, short:

```
E2E regression <project> @ <branch> <short sha> (<clean|uncommitted changes>)
Doctor: <READY | problem>
Result: passed/total, failed, flaky, unrun
Failed: <ID - shortest decisive line - app | test | environment>
Evidence: <report dir, screenshots>
Not covered: <limits>
Next: <e2e-feature-map drift <files> | e2e-regression add | issue for an app bug>
```

Say whether a failure looks like the app, the test, or the environment, and that it is a judgement
unless verified.
