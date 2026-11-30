# <PROJECT> API feature map

What each part of the API does, how a client reaches it, and how to drive it with
`tools/run.sh drive`. Agents read it to decide what to call and what evidence counts; it is
also the sweep checklist (Full sweep, run by `e2e-feature-map sweep`; independent of
regression cases). Scope: <which API of the repo>.

## Baseline preconditions

- <Dependencies to start first and how (DB, cache, auth service); what data the DB must hold.>
- `tools/run.sh start`, then `tools/run.sh doctor` must say READY. Evidence from an API that
  doctor did not clear (other checkout, empty data) is not evidence.
- No session to open or close: every `drive` call is one request.
- Requests: `drive get <path>`, `drive gql '<query>'`. Assert with flags (`--status`, `--has`,
  `--eq`, `--len`, `--min-len`) instead of reading the body by eye; the exit code carries the verdict.
  Quote every flag value that has brackets or `=` (`--has 'data.games[0].name'`): the shell expands them otherwise.
- <Facts that change what evidence works: auth, pagination style, caching, async side effects.>

## Proof and skip reporting

- The feature file of the area defines the coverage set. Read `journeys.md` (when present) when a flow spans operations.
- Call the public contract the way a client does. No test-only endpoints, no direct DB reads as the main proof.
- Cover each path the change can affect: success, empty result, validation error, not found, auth failure,
  pagination bounds, and the same request repeated (idempotency, caching).
- Record the request and the response together: the `drive` JSON line (status, ms, headers) plus the
  assertions that passed; use `--save <name>` when the body is the evidence.
- Verify effects through a second read (call the read operation again), not only the response of the call.
- Assert shapes and relations (fields present, lengths, ordering), never fixed data that rots (ids, titles, counts).
- GraphQL answers 200 with an `errors` array on failure: drive fails on it by default; use `--allow-errors` only when the
  error is the thing under test and assert its message with `--has`.
- A path that cannot be reached: name it, say what blocks it (data, auth, `allow_writes`), cover the
  closest real path, and report it as not covered. Never report it as passed.

## Full sweep

Walk the index top to bottom, finish with `journeys.md` when present. Read-only unless `allow_writes` is true.
New entries stay at contract level (method, path or operation, parameters, observable result), short enough to run without reading source.
Every "Driving it" line must have been driven before it is saved (`e2e-feature-map`).
API behaviour changed in a PR => the matching file changes in the same PR.

## Index

- [<slug>](<slug>.md): <one line> · verified <short sha> <YYYY-MM-DD>
- [journeys](journeys.md): flows across operations

`verified <sha>` is written by `e2e-feature-map` after it re-drove that file at that commit (`+uncommitted` when the
working tree had app changes). It lets `e2e-feature-map check` and the verifier tell which files may have gone stale
since. A file without a stamp has never been verified. Do not edit stamps by hand.

## Entry contract

Every feature file has the same four H2s: `Sub-features`, `How to get to it (user POV)`,
`Driving it`, `Gotchas`. Copy `_template.md`.
