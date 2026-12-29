# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/en/1.0.0/)
and this project adheres to [Semantic Versioning](http://semver.org/spec/v2.0.0.html).

where:

* `YEAR` = `MAJOR` : represents the major version, incremented every year
* `MONTH` = `MINOR` : represents the minor version, incremented every month
* `PATCH` : represents the patch version, incremented for each bug fix or minor change

This approach allows us to track changes and updates to the project over time.

<details>
  <summary><strong>Guiding Principles</strong></summary>
- Changelogs are for humans, not machines.
- There should be an entry for every single version.
- The same types of changes should be grouped.
- Versions and sections should be linkable.
- The latest version comes first.
- The release date of each versions is displayed.
- Mention whether you follow Semantic Versioning.

</details>

<details>
  <summary><strong>Types of changes</strong></summary>
Changelog entries are classified using the following labels _(from [keep-a-changelog](http://keepachangelog.com/)_):

- `Added` for new features.
- `Changed` for changes in existing functionality.
- `Deprecated` for soon-to-be removed features.
- `Removed` for now removed features.
- `Fixed` for any bug fixes.
- `Security` in case of vulnerabilities.

</details>

<details>
  <summary><strong>Unreleased</strong></summary>

### Added
- `RiotService` facade grouping the Riot endpoints (`AccountV1`, `SummonerV4`,
  `ChampionMasteryV4`, `ChampionV3`, `LeagueV4`).
- Jest + ts-jest test suite (ESM-ready), replacing the previous Mocha/Chai/Sinon/nyc
  stack.
- `IEnvVars`/`EnvVars` for typed environment configuration.
- `.shared-rules` submodule (`bedy90/shared-agent-rules`) providing namespaced Claude
  Code commands (`/git:*`, `/repo:*`, `/release:*`, `/devops:wit`).
- `.github/labels.yml` / `.github/labeler.yml` governance files, aligned with the
  organization's shared label catalog.

### Changed
- Migrated the package to pure ESM (`"type": "module"`, `moduleResolution: nodenext`),
  with a dual CJS/ESM production build via `tsup` (`build:tsup_pack_rim`).
- Replaced the local Riot DTOs with the external `@bedy90/riotentity` package
  (bumped to `^2026.1.2`).
- CI/CD workflows aligned on the shared `setup-node-npm` composite action and the
  organization's shared `pr-analysis.yml` workflow (Trivy, npm audit/outdated,
  informational ESLint, case-check, commit-msg).
- Dev dependencies updated to their latest mutually-compatible versions: TypeScript
  → `6.0.3` (capped below `7.x`, not yet supported by `@typescript-eslint`/`ts-jest`),
  ESLint → `10.17.0`, `tsup` → `9.0.0`, `sinon`/`@types/sinon` → `22.x`, `@types/node`
  → `26.x`, `dotenv` → `18.x`, `globals` → `17.x`.
- README documents `npm whoami` / `npm config get|list` steps to validate GitHub
  Packages authentication, and corrects the required Node.js version (22, not 18).

### Fixed
- Removed the deprecated `baseUrl` compiler option (to be removed in TypeScript 7)
  and migrated `tsconfig.json` `paths` to explicit relative paths.
- Fixed several dead/redundant variable initializations and missing error `cause`
  chaining, flagged by ESLint 10's new `no-useless-assignment` and
  `preserve-caught-error` rules.
- Corrected a parameter reference in `setup-node-npm` and authenticated PR
  validation with `GITHUB_TOKEN`.

### Security
- Updated `axios` → `1.23.0`, `zod` → `4.6.7` (transitive via `@bedy90/riotentity`),
  and `form-data` → `4.0.7`, resolving every vulnerability reachable from the
  published package.
- Removed `faker` (unused devDependency, and permanently sabotaged by its own
  maintainer in 2022 — GHSA-5w9c-rv96-fr7g).
- Forced `esbuild`/`glob` to patched versions via npm `overrides`.

### Removed
- Old custom PR-validation workflow, archived as `pullrequest-validation-old.yml`
  (manual-dispatch only, kept for rollback reference).
</details>

## [2025.1.2] - 2025-XX-XX
<details>
  <summary>Version 2025.1.2</summary>

### Added
- GitHub composite action
- Audit template / script process

### Changed
- Revision of the tree structure for scripts (management) and internal markdowns (documentation).

### Security
 - Update outdated package

</details>