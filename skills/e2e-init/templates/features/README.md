# <PROJECT> feature map

What each feature of the app does, how a user reaches it, and how to drive it with
`tools/run.sh drive`. Agents read it to decide what to drive and what evidence counts; it is
also the sweep checklist (Full sweep, run by `e2e-feature-map sweep`; independent of
regression cases). Scope: <which app/folder>.

## Baseline preconditions

- <Dependencies to start first and how, e.g. `make up`; what data the DB must hold.>
- `tools/run.sh start`, then `tools/run.sh doctor` must say READY. A screenshot of an app that
  doctor did not clear (other checkout, empty data) is not evidence.
- `tools/run.sh drive open` once per session, `drive close` (or `run.sh stop`) at the end.
- Selectors: roles and ARIA names first (`role=link[name="..."]`), visible text next, CSS last.
  When a control has no usable name, add an `aria-label` in the PR.
- <Rendering facts that change what evidence works, e.g. server-rendered pages: API calls are not
  visible in the browser, prove effects through the URL and the rendered page.>

## Proof and skip reporting

- The feature file of the area defines the coverage set. Read `journeys.md` (when present) when a change spans pages.
- Drive the user path: links, buttons, form controls, keyboard. `eval` is for inspecting state after
  the user path ran, never the main proof.
- Cover each path the change can affect: every entry point, success, empty, error, edge (bounds,
  invalid params), and persistence (reload, back, opening the URL in a fresh `drive open`).
- Record the action and the final state together: the `drive` JSON line (URL) plus a screenshot
  or `snapshot`/`text` output. Check desktop and mobile when the layout differs.
- Verify effects, not only pixels: URL params, link `href`s (`attr`), counts (`count`), visible text.
- A path that cannot be reached: name it, say what blocks it (data, environment, driver), cover the
  closest real path, and report it as not covered. Never report it as passed.

## Full sweep

Walk the index top to bottom on desktop, repeat the mobile notes of each file, finish with `journeys.md` when present.
New entries stay behaviour-level, grounded in roles or visible text, short enough to run without reading source.
Every "Driving it" line must have been driven before it is saved (`e2e-feature-map`).
UI changed in a PR => the matching file changes in the same PR.

## Index

- [<slug>](<slug>.md): <one line> · verified <short sha> <YYYY-MM-DD>
- [journeys](journeys.md): flows across pages

`verified <sha>` is written by `e2e-feature-map` after it re-drove that file at that commit (`+uncommitted` when the
working tree had app changes). It lets `e2e-feature-map check` and the verifier tell which files may have gone stale
since. A file without a stamp has never been verified. Do not edit stamps by hand.

## Entry contract

Every feature file has the same four H2s: `Sub-features`, `How to get to it (user POV)`,
`Driving it`, `Gotchas`. Copy `_template.md`.
