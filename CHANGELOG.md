# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project uses a calendar versioning scheme: `YEAR.MONTH.patch`.

## [Unreleased]

## [2026.1.1] - 2026-12-30

### Added
- `RiotService` facade grouping the Riot endpoints (`AccountV1`, `SummonerV4`,
  `ChampionMasteryV4`, `ChampionV3`, `LeagueV4`).
- Jest + ts-jest test suite (ESM-ready), replacing the previous
  Mocha/Chai/Sinon/nyc stack.
- `IEnvVars`/`EnvVars` for typed environment configuration.
- `.shared-rules` submodule (`bedy90/shared-agent-rules`) providing namespaced
  Claude Code commands (`/git:*`, `/repo:*`, `/release:*`, `/devops:wit`).
- `.github/labels.yml` / `.github/labeler.yml` governance files, aligned with
  the organization's shared label catalog.

### Changed
- Migrated the package to pure ESM (`"type": "module"`,
  `moduleResolution: nodenext`), with a dual CJS/ESM production build via
  `tsup` (`build:tsup_pack_rim`).
- Replaced the local Riot DTOs with the external `@bedy90/riotentity` package
  (bumped to `^2026.1.2`).
- CI/CD workflows modernized and aligned on the shared `setup-node-npm`
  composite action: Node.js 22, `actions/checkout`@5, `actions/cache`@4,
  `codecov-action`@5, `upload-artifact`@4, Pages actions@5/4, and the
  organization's shared `pr-analysis.yml` workflow (Trivy, npm audit/outdated,
  informational ESLint, case-check, commit-msg).
- Dev dependencies updated to their latest mutually-compatible versions:
  TypeScript → `6.0.3` (capped below `7.x`, not yet supported by
  `@typescript-eslint`/`ts-jest`), ESLint → `10.17.0`, `tsup` → `9.0.0`,
  `sinon`/`@types/sinon` → `22.x`, `@types/node` → `26.x`, `dotenv` → `18.x`,
  `globals` → `17.x`. Also patched `@typescript-eslint/eslint-plugin`,
  `nodemon`, `rimraf`, `tsc-alias` to their latest minor/patch releases.
- README documents `npm whoami` / `npm config get|list` steps to validate
  GitHub Packages authentication, and corrects the required Node.js version
  (22, not 18). New `docs/how-to-configure.md` guide and `.env.example`
  document every environment variable and the `.env` auto-loading order,
  including its wiring into `jest.config.js` for tests.

### Fixed
- Fixed the CommonJS (`require()`) distribution, which crashed with
  `ERR_REQUIRE_ESM` due to a misconfigured `package.json` `exports` map, and
  promoted `dotenv`/`fs-extra` from `devDependencies` to `dependencies` — a
  fresh `npm install` of the published package no longer crashes with
  `Cannot find module 'dotenv'`.
- Fixed silent false-success responses returned by
  `AccountService_V1.getByPuuid`/`getByGameNameTagLine` and
  `SummonerService_V4.getByPuuid` on error, and a `Promise` that could hang
  forever in `ChampionMasteryService_V4.buildChampionMasteries`.
- Removed the deprecated `baseUrl` compiler option (to be removed in
  TypeScript 7) and migrated `tsconfig.json` `paths` to explicit relative
  paths.
- Fixed several dead/redundant variable initializations and missing error
  `cause` chaining, flagged by ESLint 10's new `no-useless-assignment` and
  `preserve-caught-error` rules.
- Corrected a parameter reference in `setup-node-npm` and authenticated PR
  validation with `GITHUB_TOKEN`.

### Security
- Updated `axios` → `1.23.0`, `zod` → `4.6.7` (transitive via
  `@bedy90/riotentity`), and `form-data` → `4.0.7`, resolving every
  vulnerability reachable from the published package.
- Removed `faker` (unused devDependency, and permanently sabotaged by its own
  maintainer in 2022 — GHSA-5w9c-rv96-fr7g).
- Forced `esbuild`/`glob` to patched versions via npm `overrides`.
- Resolved 18 moderate-severity `minimatch` denial-of-service and `escape()`
  advisories (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) via a targeted
  `overrides` rule scoped to `nodemon`/`test-exclude`.

### Removed
- Old custom PR-validation workflow, archived as
  `pullrequest-validation-old.yml` (manual-dispatch only, kept for rollback
  reference).
