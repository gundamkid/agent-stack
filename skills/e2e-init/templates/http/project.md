# e2e project config: <PROJECT NAME> (API)

Human-readable description of how to verify this API. The machine-readable values live in `tools/config.sh`; keep both in sync.
Profile `http`: no browser. `tools/run.sh drive get|gql|request ...` calls the running API and prints one JSON line per call.

## Target

- scope: <which API of the repo; REST, GraphQL or both>
- app_dir: `..` (API root relative to this folder)
- base_url: `http://localhost:4000`
- start: `npm start` (run by `tools/run.sh start` with node <APP_NODE>)
- ready: `GET http://localhost:4000/health` returns a response
- schema: <where the contract lives: openapi file, `POST /graphql` introspection, or "none, router source only">
- app_node: <version>   |   e2e_node: <version> (drive-http.js needs Node 18+)

## Commands

| Command | Use |
|---|---|
| `tools/run.sh setup` | runs `PREP_CMD` only (nothing to install for this profile) |
| `tools/run.sh start` / `stop` | API of this checkout; `stop` kills only what `start` started |
| `tools/run.sh doctor` | before any evidence: dependencies up, data present, API is this checkout |
| `tools/run.sh drive get <path>` | GET; flags `--status --has --eq --len --min-len --save` |
| `tools/run.sh drive gql '<query>'` | GraphQL query; fails on an `errors` array unless `--allow-errors` |
| `tools/run.sh drive request <METHOD> <path> [json]` | writes; refused while `allow_writes` is false |
| `tools/run.sh drive help` | the full list |

`tools/run.sh run` (regression cases) is not available in this profile: verify with
`e2e-feature-map sweep`.
Evidence files (`--save <name>`) land in `reports/drive/` (gitignored).

One-off override (environment, not config): `E2E_REQUIRES="<urls>"` replaces `REQUIRES`. Use it only
when the user asks.

## Feature map

`features/README.md`: preconditions, proof bar, skip reporting, sweep order and the index of
feature files. Read the matching feature file before driving a change. Maintained with `e2e-feature-map`.

## Safety

- allow_writes: false   (drive refuses GraphQL `mutation`/`subscription` and any method other than GET, HEAD, OPTIONS)
- safe_hosts: localhost, 127.0.0.1   (never run against production; drive refuses any origin other than BASE_URL, and never follows redirects)
- test_accounts: none   (if the API needs auth, put the env var NAME in `AUTH_ENV` and list it here, never a value)

## Notes for the tester

- Data source (disposable local DB? shared staging? copy of prod?): <...>
- Rate limits, slow endpoints, flaky upstreams: <...>
- Operations that look read-only but write (e.g. a GET that triggers a job): <...>
