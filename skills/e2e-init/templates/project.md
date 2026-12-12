# e2e project config: <PROJECT NAME>

Human-readable description of how to test this project. The machine-readable values live in `tools/config.sh`; keep both in sync.

## Target

- app_dir: `..` (app root relative to this folder)
- base_url: `http://localhost:3000`
- start: `npm run dev` (run by `tools/run.sh start` with node <APP_NODE>)
- ready: `GET http://localhost:3000/` returns a response (first compile can take minutes)
- app_node: <version>   |   e2e_node: <version> (Playwright tooling needs a newer Node than some apps)

## Commands

| Command | Use |
|---|---|
| `tools/run.sh setup` | install the Playwright tooling (once) |
| `tools/run.sh start` / `stop` | app server of this checkout; `stop` also closes a drive browser |
| `tools/run.sh doctor` | before any evidence: dependencies up, data present, app is this checkout |
| `tools/run.sh drive <command>` | drive the app step by step; `drive help` lists commands |
| `tools/run.sh run [ID...\|all]` | regression cases in `cases/` (`e2e-regression run`) |

Evidence files land in `reports/drive/` (gitignored).

One-off overrides (environment, not config): `E2E_REQUIRES="<urls>"` replaces `REQUIRES`;
`E2E_USE_EXISTING=1` lets `run` test an app run.sh did not start (results then describe that app);
`DRIVE_CDP_PORT` moves the drive browser off 9333; `E2E_ALLOW_REMOTE=1` lets `drive goto` leave
BASE_URL. Use them only when the user asks.

## Feature map

`features/README.md`: preconditions, proof bar, skip reporting, sweep order and the index of
feature files. Read the matching feature file before driving a change. Maintained with `e2e-feature-map`.

## Safety

- allow_writes: false   (cases with `writes: true` are skipped; `drive` and the spec helper block every non-GET request to the app's site except a GraphQL query, and `drive` lists it under `blocked`; a read the app sends as a non-GraphQL POST is blocked too, note it in Gotchas. A write to another host, such as an analytics beacon, is answered with 204 inside the browser and never sent; `drive` lists it under `stubbed`)
- safe_hosts: localhost, 127.0.0.1   (never run against production; `drive goto` refuses any origin other than BASE_URL)
- test_accounts: none   (if needed, list env var NAMES only, never values)

## Notes for the tester

- Data source (real API? mock?): <...>
- Known flaky areas / third-party scripts (ads, analytics) that spam the console: <...>
- Pages that need login or special data: <...>

## Case conventions

- Cases are optional and few, drafted with `e2e-regression add`: promote an AC to a case only if it is on a main user path, cannot be
  checked at a cheaper layer (unit test, `curl`), and has broken before or is likely to.
- One file per area in `cases/` (`smoke.md`, `<TICKET>.md`). Each case: ID, steps, expected, status.
- status: `draft` -> `active` (user approves) -> `flaky` | `retired`.
- Spec test titles start with `[CASE-ID]`; drafts also carry `@draft` until promoted.
