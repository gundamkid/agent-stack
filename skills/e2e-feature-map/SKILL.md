---
name: e2e-feature-map
description: Create, update, check or sweep a project's feature map (`e2e-test/features/`), the behaviour-level inventory agents drive with `tools/run.sh drive`. Modes - `create`, `update <area|diff>`, `drift <report>` (drive and write, capable model), `check` (read-only staleness report from the `verified <sha>` stamps), `sweep [file ...]` (re-run every "Driving it" block through the e2e-tester agent, run-only). Use when a UI or API change needs its feature file written or fixed, a verifier reports map drift, the user asks whether the map is still current or old features still work, says "update feature map", "sweep", "e2e-feature-map", or from e2e-init and implement-task. Independent of regression cases (`e2e-regression`).
---

# e2e-feature-map

Maintains and walks the feature map: the behaviour-level inventory agents read before verifying a
change and walk for a full sweep. Format and proof bar live in the project's
`e2e-test/features/README.md`. The map does not depend on regression cases (`cases/`, `specs/`);
those belong to `e2e-regression`.

Writing modes (`create`, `update`, `drift`) run with a capable model (Sonnet or the main thread).
`check` is read-only. `sweep` is run-only: the `e2e-tester` agent (Haiku) does the driving and this
skill relays its verdict.

## Modes

- `create [area...]`: new feature files for areas without one (e2e-init calls this for every area). Once the area files exist, also write `features/journeys.md` (same four H2s, from `_template.md`) for flows that span several areas, when there is at least one; the README index already links it. It follows the same proof bar and gets a stamp like any other file.
- `update <area|diff>`: fix files for areas a change touches. Given a diff or branch, map changed routes and components to areas through the index.
- `drift <report>`: a verifier or tester reported that a file no longer matches the app; re-drive it and fix.
- `check`: read-only staleness report, nothing driven and nothing written. For each index line of `features/README.md` that has a `verified <sha>` stamp, count the commits that touched the app since then, leaving out `e2e-test/` itself so the map's own commits (stamps included) do not count: `git -C e2e-test rev-list --count <sha>..HEAD -- <APP_DIR> ':(exclude).'` (`APP_DIR` from `tools/config.sh`, relative to `e2e-test/`); for a file with a count above 0, read `git -C e2e-test diff --stat <sha>..HEAD -- <APP_DIR> ':(exclude).'` and say which changed routes or components probably belong to that area (a judgement, say so). A file with no stamp is "never verified". Output one line per file: `<file>: fresh | possibly stale (<n> commits, <areas>) | never verified`, then which `update` or `drift` runs to do next.
- `sweep [file ...]`: re-run the "Driving it" blocks of every file in index order, or only the named files, and report findings. Writes nothing; see "Sweep" below.

## Profile `http` (API projects)

When `tools/config.sh` has `PROFILE="http"` the map describes an API, and driving means `tools/run.sh drive get|gql|request` (see `drive help`) instead of a browser. Everything above applies except the following:

- No `drive open`, `close`, `snapshot` or screenshots. Each call is one request; evidence is the JSON line plus `--save <name>` when the body matters.
- Discover areas before driving (`create`, and `update` with no diff): read the contract in this order: an OpenAPI file in the repo or served by the API; GraphQL introspection (`drive gql '{ __schema { queryType { fields { name args { name } } } } }'`, a query, so allowed); the router or schema source, read-only, only when neither exists. Group operations by resource into areas of 3-8 operations. Reading source is for discovery only; the saved file names methods, paths, operations and parameters, never source paths.
- Each "Driving it" line is a `drive` call with assertions (`--status`, `--has`, `--eq`, `--len`, `--min-len`) so the exit code is the verdict. Assert shapes and relations (field present, length, ordering, error code), never ids, titles or counts that rot. Quote flag values that contain brackets or `=`.
- Cover per operation: success, empty result, validation error, not found, auth failure (when `AUTH_ENV` is set), pagination bounds, and a repeat of the same request.
- Read-only unless `ALLOW_WRITES=1`: an operation that writes is listed under Sub-features and Gotchas as "not covered: writes disabled", never driven. A GET that looks read-only but writes is a "Known bug" or a Gotcha with the evidence.
- GraphQL: a 200 with an `errors` array fails the call by default; use `--allow-errors` only when the error is the behaviour under test.
- Stamp (step 6), `check` and `sweep` work the same; `APP_DIR` is the API root.

## Hard rules

- Needs `e2e-test/features/README.md` and `tools/run.sh`. If missing, point to `e2e-init` and stop.
- Never save a "Driving it" line, selector, URL shape or visible text that you did not drive in this session. A claim you could not drive goes under Gotchas as "not covered: <why>".
- Behaviour level only: what the user sees and does, roles, ARIA names, URL params. No source paths, no component names as selectors, no fixed data that rots (titles, counts); assert shapes and relations.
- `ui`: a drive JSON line with a `blocked` list means the step tried to write while `ALLOW_WRITES=0` and the request was aborted. Do not save that step as working; list the path under Gotchas as "not covered: writes disabled (<method> <path>)". A read the app sends as a non-GraphQL POST is blocked the same way: note it as a Gotcha with the request. A `stubbed` list is writes to other hosts (analytics beacons, third-party widgets) answered with 204 inside the browser: not a failure, do not list them; but a step whose own write shows up only under `stubbed` writes to another host, so treat it like `blocked`.
- Keep each file short (about 40 lines). Split when a section needs its own preconditions.
- Write only inside `e2e-test/features/`. Never fix the app. A behaviour that looks wrong is reported to the user and noted as "Known bug (found <date>)" in Gotchas, with the evidence.
- Never stop or kill anything except what `tools/run.sh start` / `drive open` started (`tools/run.sh stop`). No `pkill`/`killall`.
- Do not commit. Do not git pull, checkout or fetch; work on the checkout as it is and say which one.

## Steps (`create`, `update`, `drift`)

1. Read `features/README.md` (preconditions, entry contract, index) and the files of the areas in scope.
2. `tools/run.sh start` if needed, `tools/run.sh doctor` (must be READY), `tools/run.sh drive open`.
3. For each area: `drive goto` its entry points, `drive snapshot` the main regions to get roles and names, then exercise each sub-feature (success, empty, error, edge, mobile when the layout differs).
4. Write or edit the file from `features/_template.md` (four H2s). Update the README index for new files.
5. Re-run every command in each "Driving it" block exactly as written; fix the file until all pass.
6. Stamp: for every file whose "Driving it" block passed step 5 in this session, set its index line in `features/README.md` to end with ` · verified <short sha> <YYYY-MM-DD>` (replace an older stamp; `git rev-parse --short HEAD`). Uncommitted app changes in the working tree: stamp anyway and add `+uncommitted` after the sha, so `check` shows it. A file with any "not covered" path is still stamped; the stamp means "the lines in the file were driven at this commit", not "the whole area is proven". Never stamp a file you did not re-drive.
7. `drive close`, stop only what you started. Report: files changed, claims fixed versus before, known bugs found (with screenshot paths), what is not covered and why.

## Sweep

Run-only: do not edit `features/`, `tools/` or `config.sh`, and never report PASS for something
that did not run. Doctor not READY, exit 2 or a step that could not run is an environment problem,
not a failure and not a pass.

1. Find the target: `git rev-parse --show-toplevel` (or the path the user names). It must contain `e2e-test/project.md`, `e2e-test/tools/run.sh` and `e2e-test/features/README.md`; else point to `e2e-init` and stop.
2. Spawn `e2e-tester` with a self-contained brief: the `e2e-test/` path, mode `sweep` and the files (all in index order, or the named ones), the flow (environment check, status, start if needed, doctor, sweep, stop what it started, confirm the ports are closed), and "run-only: do not edit the feature map". Default model; `model: sonnet` only if the user asks to diagnose failures. Never pass `E2E_USE_EXISTING=1` unless the user asks for it.
3. Spot-check the claim that matters before relaying (one screenshot or `--save` body of a reported finding, the app port closed). Do not redo the agent's run.
4. Relay, short:

```
E2E sweep <project> @ <branch> <short sha> (<clean|uncommitted changes>)
Doctor: <READY | problem>
Result: files ok/total, findings n
Findings: <file:step - shortest decisive line - app | map drift>
Stale: <files the tester flagged possibly stale, or none>
Evidence: <report dir, screenshots or saved bodies>
Not covered: <limits>
Next: <e2e-feature-map drift <files> | e2e-feature-map check | issue for an app bug>
```

Say whether a finding looks like the app, the map, or the environment, and that it is a judgement
unless verified. When the tester flags files as possibly stale, offer `check` for the reason.
