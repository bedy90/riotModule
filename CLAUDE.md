# CLAUDE.md — RiotModule

Guide pour travailler avec Claude Code sur **`@mbelangerb/riotmodule`**.

> Package : simple librairie Node.js/TypeScript pour communiquer avec l'API Riot
> Games (League of Legends & TFT). Publié sur le registre npm GitHub
> (`npm.pkg.github.com`, scope `@mbelangerb`).

---

## Commandes partagées (`.shared-rules`)

Ce dépôt embarque le submodule `.shared-rules` (dépôt `bedy90/shared-agent-rules`),
qui fournit des commandes Claude Code namespacées sous `.claude/commands/{devops,git,release,repo}`
(déjà liées via `Sync-ClaudeLinks.ps1`) : `/git:commit`, `/git:pr`, `/git:multi-commit`,
`/git:clean-branches`, `/repo:changelog`, `/repo:check-label`, `/release:version`,
`/devops:wit`. Détail complet : [`.shared-rules/docs/SKILLS.md`](.shared-rules/docs/SKILLS.md).

- Ces commandes sont **lecture seule par défaut** ; toute écriture (commit, push, PR,
  work item) exige un flag explicite **et** une confirmation.
- `/devops:wit -create`/`-update` nécessite que [`.claude/wit.config.json`](.claude/wit.config.json)
  soit rempli (`project`, `areaPath`, `iterationPath`) — actuellement **vide**, à
  compléter avant tout usage de `wit`. Voir [`.shared-rules/docs/wit/CONFIG.md`](.shared-rules/docs/wit/CONFIG.md).
- Je ne committe/pousse jamais dans `.shared-rules` sans qu'on me le demande
  explicitement (`/git:commit -path ./.shared-rules`).

---

## Build, test, lint

```bash
npm run jest:test              # tests (Jest + ts-jest, ESM)
npm run jest:test:coverage     # idem + rapport de couverture
npx tsc --noEmit                # vérification des types (pas de build)
npm run build:tsup_pack_rim    # build de prod (tsup → build/, + build:package)
npm run eslint                  # lint (eslintFix pour auto-fix)
```

- Module 100% **ESM** (`"type": "module"`), `moduleResolution: "nodenext"` : toujours
  importer avec l'extension `.js` dans `src/` (même pour un fichier `.ts`).
- Build de prod via **tsup** (CJS + ESM, `dts: true`) ; `scripts/generate-prod-package.cjs`
  génère ensuite le `package.json` publié dans `build/`.
- Pas de `.nvmrc`/engines strict en dev, mais `engines.node >= 22.0.0` côté package publié.

---

## Architecture

```
src/
  declaration/   enums, types, exceptions, interfaces, EnvVars (config d'env)
  model/         DragonModel + model/Rotate (Champion, ChampionMastery, Rotation)
  service/
    Riot/        AccountService_V1, ChampionService_V3, ChampionMasteryService_V4,
                 LeagueService_V4, SummonerService_V4  → regroupés dans RiotService
    Dragon/      DragonService (assets/données statiques Data Dragon / CommunityDragon)
    Cache/       CacheService (node-cache, activable via CacheEnabled=true)
    RequestService, ResponseService, ValidationService, FileService
  riotmodule.ts  point d'entrée public (ré-exporte declaration/model/service)
  index.ts       `export * from './riotmodule.js'`
```

- **`RiotService`** est la façade principale : `service.AccountV1`, `.SummonerV4`,
  `.ChampionMasteryV4`, `.ChampionV3`, `.LeagueV4`.
- Les DTO/interfaces Riot (`IAccountDTO`, `ISummonerDTO`, `IChampionMasteryDTO`,
  `ILeagueEntryDTO`, `IChampionInfo`, `RiotHttpStatusCode`…) viennent du package
  **`@bedy90/riotentity`** (dépendance externe, même organisation) — pas définis ici.
- `ValidationService.convertToRealRegion(region)` valide/normalise les régions avant
  tout appel Riot.

### Variables d'environnement

- Prod : `Riot_LolToken`, `Riot_TftToken`.
- Dev (`NODE_ENV=development`) : `Riot_APIDevKey` (clé unique 24h, tous services).
- `CacheEnabled=true` active `CacheService`.

---

## Dépendance `@bedy90/riotentity`

Les DTO et `RiotHttpStatusCode` utilisés par `RequestService`, `DragonService` et tous
les services `Riot/*` viennent de ce package externe (même organisation GitHub). En cas
de bump de version :

1. Vérifier le **CHANGELOG** du package installé
   (`node_modules/@bedy90/riotentity/CHANGELOG.md`) pour les mentions `BREAKING`.
2. `npx tsc --noEmit` doit rester propre (resolution `nodenext` → honore le champ
   `exports` du package, donc insensible au changement de `main` CJS/ESM tant que les
   conditions `import`/`require` sont correctes).
3. Lancer `npm run jest:test` — les tests sur `service/Riot/*` et `RequestService`
   couvrent l'essentiel de la surface touchée par un changement de schéma Zod.

---

## CI/CD (`.github/workflows/`)

| Workflow | Déclencheur | Rôle |
|---|---|---|
| `pullrequest-validation.yml` | PR | Validation (lint/build/tests) |
| `publish coverage on github.yml` / `publich coverage on pullrequest.yml` | push/PR | Coverage interne |
| `publish offcial coverage.yml` | — | Upload Codecov (Jest coverage) |
| `deploy package.yml` | `release: published` | Publication npm officielle |
| `deploy package alpha.yml` | manuel (`workflow_dispatch`) | Publication alpha ad hoc |

Les workflows de déploiement utilisent l'action composite
[`.github/actions/setup-node-npm`](.github/actions/setup-node-npm/action.yml)
(checkout + setup Node + auth npm) — migration en cours, pas encore appliquée partout.

---

## Versioning & changelog

Schéma calendaire **`YYYY.MM.patch`** (ex. `2025.1.2`). `CHANGELOG.md` au format
Keep a Changelog, géré via `/repo:changelog` (style détecté automatiquement).
`/release:version` automatise bump + changelog + branche `release/vX.Y.Z` + PR vers `dev`.

---

## Points de vigilance connus

- **Couverture de tests faible** sur `service/Riot/*` (2–22 %), `ResponseService` (0 %)
  et `model/Rotate/*` (0 %) — la logique métier réelle des endpoints Riot est peu
  testée directement (mockée via `test/mock/MockRiotRequest.ts`).
- Un test (`requestService.test.ts` — "Get text file - 404") tape une vraie URL externe
  et peut échouer de façon **flaky** si le serveur distant répond différemment
  (ex. 403 au lieu de 404) ; pas une régression de code à chaque échec.
- Plusieurs `TODO` ouverts dans `DragonService.ts`, `ChampionMasteryService.ts`,
  `ChampionService.ts`, `RiotService.ts` (voir `git grep -n TODO -- src`).
- **`typescript` plafonné à `^6.0.3`** (pas `7.x`) : `@typescript-eslint` (peer
  `<6.1.0`) et `ts-jest` (peer `<7`) ne supportent pas encore TypeScript 7. Ne pas
  bumper sans vérifier d'abord que ces deux outils supportent la cible.
- `npm audit` : **0 vulnérabilité shippée** dans le package publié (`axios`, `zod`,
  `form-data` à jour). Restent ~18 vulnérabilités modérées enfouies dans la chaîne
  interne de couverture de Jest (`babel-plugin-istanbul`/`test-exclude`→`glob`),
  non atteignables sans release amont de Jest, et jamais expédiées en prod — risque
  accepté. Un `overrides` sur `esbuild`/`glob` est déjà en place dans `package.json`
  pour les cas corrigibles ; **ne pas étendre cet override à `minimatch`** : ça casse
  `@eslint/eslintrc` (plus d'export par défaut en ESM pur côté `minimatch@11`).
- `faker` (générateur de données factices) a été retiré : sabotté par son mainteneur
  en 2022 (voir `GHSA-5w9c-rv96-fr7g`) et de toute façon jamais importé dans le code.

---

## Conventions de travail

- Langue : **français** pour la prose (commits, PR, doc) ; identifiants techniques et
  types Conventional Commits en anglais — cohérent avec `.shared-rules`.
- Ne jamais committer directement sur `dev`/`prod` ; passer par une branche de travail
  (voir `/git:multi-commit` pour la convention de nommage).
