# Journal des modifications

Toutes les modifications notables de ce projet seront documentées dans ce
fichier.

Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
et ce projet utilise un schéma de version calendaire : `ANNÉE.MOIS.patch`.

## [Non publié]

## [2026.1.1] - 2026-12-30

### Nouveautés
- Façade `RiotService` regroupant les points d'entrée Riot (`AccountV1`,
  `SummonerV4`, `ChampionMasteryV4`, `ChampionV3`, `LeagueV4`).
- Suite de tests Jest + ts-jest (compatible ESM), remplaçant l'ancienne pile
  Mocha/Chai/Sinon/nyc.
- `IEnvVars`/`EnvVars` pour une configuration d'environnement typée.
- Submodule `.shared-rules` (`bedy90/shared-agent-rules`) fournissant les
  commandes Claude Code namespacées (`/git:*`, `/repo:*`, `/release:*`,
  `/devops:wit`).
- Fichiers de gouvernance `.github/labels.yml` / `.github/labeler.yml`,
  alignés sur le catalogue de labels partagé de l'organisation.

### Améliorations
- Migration du paquet en ESM pur (`"type": "module"`,
  `moduleResolution: nodenext`), avec un build de production CJS+ESM via
  `tsup` (`build:tsup_pack_rim`).
- Remplacement des DTO Riot locaux par le paquet externe
  `@bedy90/riotentity` (monté à `^2026.1.2`).
- Modernisation complète des workflows CI/CD, alignés sur l'action composite
  partagée `setup-node-npm` : Node.js 22, `actions/checkout`@5,
  `actions/cache`@4, `codecov-action`@5, `upload-artifact`@4, actions
  Pages@5/4, et le workflow partagé `pr-analysis.yml` de l'organisation
  (Trivy, npm audit/outdated, ESLint informatif, vérification de casse,
  commit-msg).
- Dépendances de développement mises à jour vers leurs dernières versions
  mutuellement compatibles : TypeScript → `6.0.3` (plafonné sous `7.x`, pas
  encore supporté par `@typescript-eslint`/`ts-jest`), ESLint → `10.17.0`,
  `tsup` → `9.0.0`, `sinon`/`@types/sinon` → `22.x`, `@types/node` → `26.x`,
  `dotenv` → `18.x`, `globals` → `17.x`. `@typescript-eslint/eslint-plugin`,
  `nodemon`, `rimraf`, `tsc-alias` corrigés vers leurs derniers
  patchs/minors.

### Corrections
- Corrigé la distribution CommonJS (`require()`), qui plantait avec
  `ERR_REQUIRE_ESM` à cause d'une table `exports` mal configurée dans
  `package.json`, et promu `dotenv`/`fs-extra` de `devDependencies` vers
  `dependencies` — une installation `npm install` fraîche du paquet publié
  ne plante plus avec `Cannot find module 'dotenv'`.
- Corrigé un faux succès silencieux retourné par
  `AccountService_V1.getByPuuid`/`getByGameNameTagLine` et
  `SummonerService_V4.getByPuuid` en cas d'erreur, ainsi qu'une `Promise`
  pouvant rester bloquée indéfiniment dans
  `ChampionMasteryService_V4.buildChampionMasteries`.
- Retiré l'option de compilation dépréciée `baseUrl` (à retirer en
  TypeScript 7) et migré les `paths` de `tsconfig.json` vers des chemins
  relatifs explicites.
- Corrigé plusieurs initialisations de variables mortes/redondantes et des
  chaînages de `cause` d'erreur manquants, signalés par les nouvelles règles
  ESLint 10 `no-useless-assignment` et `preserve-caught-error`.
- Corrigé une référence de paramètre dans `setup-node-npm` et authentifié la
  validation de PR avec `GITHUB_TOKEN`.

### Docs
- Nouveau guide `docs/how-to-configure.md` et fichier `.env.example`,
  documentant chaque variable d'environnement et l'ordre de chargement
  automatique du `.env` (y compris son branchement dans `jest.config.js`
  pour les tests).
- Le README documente les étapes `npm whoami` / `npm config get|list` pour
  valider l'authentification GitHub Packages, et corrige la version de
  Node.js requise (22, pas 18).

### Sécurité
- Mise à jour `axios` → `1.23.0`, `zod` → `4.6.7` (transitif via
  `@bedy90/riotentity`), et `form-data` → `4.0.7`, résolvant toutes les
  vulnérabilités atteignables depuis le paquet publié.
- Retrait de `faker` (dépendance de dev inutilisée, et définitivement
  sabotée par son propre mainteneur en 2022 — GHSA-5w9c-rv96-fr7g).
- `esbuild`/`glob` forcés vers leurs versions corrigées via `overrides` npm.
- Résolu 18 vulnérabilités modérées `minimatch` (déni de service et
  incohérence de `escape()`, GHSA-g3hv-75wg-m249 / GHSA-c859-jr93-m5j4) via
  une règle `overrides` ciblée sur `nodemon`/`test-exclude`.

### Retraits
- Ancien workflow de validation de PR personnalisé, archivé sous
  `pullrequest-validation-old.yml` (déclenchement manuel uniquement,
  conservé pour référence de retour arrière).
