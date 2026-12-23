# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-23

First tagged release: run logging for the task skills and a PR review skill for any harness.

### Added

- `review-pr`: reviews a PR against its issue by running it, with a fixed severity rubric and one verdict (#10)
- README: how Hermes reads a skill from the checkout and locks it (#10)
- `implement-task` logs every run to runlog; release skills close merged runs and add `ship` rows (#4, #7)
- `runlog`: `wait` step, `auto` gate result, `stats --since`, runs waiting more than 7 days (#4, #7)
- `read-task`: `--jq` filtering and a parent done check (#9)

### Changed

- `runlog add` accepts only one issue URL or Jira key as evidence on the write-task post row (#7)

### Fixed

- `runlog`: logging gaps found in the first review (#5)
- `implement-task`: the ship lookup matches only the write-task post row (#6)
- `e2e-init`: writes to other hosts are stubbed instead of aborted (#8)

[Unreleased]: https://github.com/gundamkid/agent-stack/compare/v0.1.0...develop
[0.1.0]: https://github.com/gundamkid/agent-stack/releases/tag/v0.1.0
