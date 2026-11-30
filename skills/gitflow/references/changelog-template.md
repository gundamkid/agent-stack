# CHANGELOG Template & Guide

## Standard format (Keep a Changelog)

```markdown
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- ...

### Changed
- ...

### Fixed
- ...

---

## [1.2.0] - 2024-06-12

### Added
- feat(auth): add Google OAuth2 login (#42)
- feat(dashboard): new analytics widget (#38)

### Changed
- refactor(user): extract validation to separate module (#40)

### Fixed
- fix(payment): handle null card expiry date (#45)

### Security
- chore(deps): upgrade axios to 1.6.0 (CVE-2023-XXXX)

---

## [1.1.1] - 2024-05-20

### Fixed
- fix(api): correct pagination offset calculation (#33)

---

## [1.1.0] - 2024-05-01

### Added
- feat(export): PDF export for reports (#28)

### Deprecated
- The `/api/v1/users` endpoint is deprecated. Use `/api/v2/users` instead.

---

## [1.0.0] - 2024-04-01

### Added
- Initial release

[Unreleased]: https://github.com/<owner>/<repo>/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/<owner>/<repo>/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/<owner>/<repo>/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/<owner>/<repo>/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/<owner>/<repo>/releases/tag/v1.0.0
```

Bitbucket compare links use a different shape:

```markdown
[Unreleased]: https://bitbucket.org/<workspace>/<repo>/branches/compare/<default-branch>..v1.2.0
[1.2.0]: https://bitbucket.org/<workspace>/<repo>/branches/compare/v1.2.0..v1.1.1
[1.0.0]: https://bitbucket.org/<workspace>/<repo>/src/v1.0.0
```

---

## CHANGELOG sections

| Section | When to use |
|---|---|
| **Added** | New features (`feat`) |
| **Changed** | Changes to existing features (`refactor`, `perf`) |
| **Deprecated** | Features about to be removed |
| **Removed** | Features that were removed |
| **Fixed** | Bug fixes (`fix`) |
| **Security** | Security fixes, dependency updates with a CVE |

---

## CHANGELOG update process

### When creating a release branch
1. Move the `[Unreleased]` content down into a new version section
2. Add the release date: `## [1.2.0] - YYYY-MM-DD`
3. Create a new empty `[Unreleased]` section at the top
4. Update the comparison links at the bottom of the file

### When committing a hotfix
1. Add to the `## [Unreleased]` → `### Fixed` section
2. After merging the hotfix, create a new `[x.y.z+1]` section

---

## Useful commands

```bash
# View commit log to write the CHANGELOG
git log v1.1.0..HEAD --oneline --no-merges

# Diff between 2 versions
git diff v1.1.0..v1.2.0

# Files changed between 2 tags
git diff --name-only v1.1.0 v1.2.0
```
