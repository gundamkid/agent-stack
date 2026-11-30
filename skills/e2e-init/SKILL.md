---
name: e2e-init
description: Scaffold an `e2e-test/` folder in a project with a UI or an HTTP/GraphQL API (project.md, feature map, driver CLI behind tools/run.sh; for UI also the regression branch: Playwright tooling and the case template) so agents can verify changes. Sets up both branches: the feature map (`e2e-feature-map`) and, for `ui`, regression cases (`e2e-regression`). Two profiles: `ui` (browser) and `http` (API, Node fetch, no dependencies). Use when the user says "init e2e", "setup e2e tests" or asks to make a project's UI or API verifiable by agents. Proposes the config from the registry and the repo; the user approves one screen.
---

# e2e-init

Creates the project-side half of the e2e system. Skills and the `e2e-tester` agent are generic;
everything project-specific lives in the `e2e-test/` folder this skill creates. Templates are in
`templates/` next to this file. Run it with a capable model (Sonnet or the main thread), not Haiku.

## Hard rules

- Two profiles: `ui` (a web UI driven in a browser) and `http` (a REST or GraphQL API driven with `tools/drive-http.js`). A repo that is neither (crawler, CLI, library, worker) gets no `e2e-test/`; its Verify section uses tests or `curl`. Say so and stop. A repo with both a UI and an API gets the profile of the surface the user names; the other stays out of scope.
- Never overwrite an existing `e2e-test/`; if present, stop and show what exists.
- Do not commit. Do not add Playwright to the app's own `package.json`; the tooling is isolated in `e2e-test/tools/`.
- Default safety: `ALLOW_WRITES=0`, public pages only, never a production host.
- `run.sh`, `drive.js` and `drive-http.js` read their settings from `tools/config.sh` at run time, plus the one-off `E2E_*` overrides listed in `project.md` (Commands). The registry is read here, at init, never at run time (it is local to one machine).

## Steps

0. **Pick the profile** from the survey: a web app with routes and pages is `ui`; a service that answers REST or GraphQL requests is `http`. Unclear or both: ask in the step-2 screen. `http` is read-only by default (`ALLOW_WRITES=0`): drive refuses mutations and every method except GET, HEAD and OPTIONS. Do not set `ALLOW_WRITES=1` unless the user asks and the target is local or staging.
1. **Survey before asking.** Read the repo's registry entry if one exists (`~/projects/agent-stack/registry/repos.yaml`: `stack`, `up`, `check`, `verify`), the agent section of `CLAUDE.md`/`AGENTS.md`, `package.json` scripts, `.nvmrc`/`engines`, compose files and the Makefile. Find: app dir, start command, Node version, base and ready URL, dependencies that must already run (and how they start), a data URL proving the app has data, and (`ui`) the playwright browser revision cached in `~/.cache/ms-playwright`. For `http` also find the contract: an OpenAPI file, the GraphQL endpoint path and whether introspection answers, or only the router source; and how auth works (env var NAME for `AUTH_ENV`, never a value).
2. **Propose one screen** to the user: the `config.sh` values, scope (which app of a monorepo), the dependency start command, and anything not found. Ask only for what the survey could not settle. Wait for approval.
3. `ui`: copy `templates/` to `<repo>/e2e-test/` (`cp -a`, keeping `.gitignore`), then remove `e2e-test/http/` (that folder is the `http` overlay, not part of a `ui` scaffold). Fill `tools/config.sh` and `project.md` (keep them in sync). `ui`: pin `@playwright/test` to the version matching the cached browser when there is one. `http`: copy only `templates/.gitignore` and `templates/tools/run.sh`, then everything under `templates/http/` on top (its `tools/config.sh`, `tools/drive-http.js`, `project.md`, `features/`); leave out `package.json`, `playwright.config.js`, `specs/`, `summarize.js` and `cases/` (there is nothing to install and `run.sh run` is not available for this profile). `chmod +x tools/run.sh`.
4. Run `tools/run.sh setup`, `start`, `doctor`. Report real output; doctor must say READY before going on. If it cannot, report the environment problem and stop.
5. **Feature map branch**: build it with the `e2e-feature-map` skill (`create` mode): `features/README.md` from the template (fill preconditions and index) and one file per area of the current routes (`http`: per resource or operation group, found from the contract), plus `journeys.md` when flows span several areas, every "Driving it" line driven before it is saved.
6. **Regression branch** (`ui` only; `http` has no regression cases yet): step 3 already placed the tooling (`tools/package.json`, `playwright.config.js`, `specs/_helpers.js`, `summarize.js`) and `cases/_template.md`, and `setup` installed it. Do not draft any case unless the user asks (then `e2e-regression add`).
7. `tools/run.sh stop`, confirm the ports are closed. Summarise: files created, doctor output, feature files, things found while driving (bugs go to the user, not into fixes), and one line to add to the repo's agent section (how to verify UI or the API) for the user to approve. Suggest `bin/init scan` to refresh the registry `verify:` field (it records `e2e-test/ (http)` for the `http` profile).
