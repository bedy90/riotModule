# Plan de correction / implantation — RiotModule

> Statut : **validé, en attente de lancement**. Toutes les décisions de
> conception sont tranchées (voir chaque phase). Reste à décider au
> moment de démarrer : découpage en branches/PR (voir "Ordre de passage
> suggéré").

## Contexte

Revue complète du code (`src/**/*.ts`, `tsup.config.ts`, `package.json`,
`scripts/generate-prod-package.cjs`, `build/package.json`) faite en
2026-12-28 suite à une demande d'amélioration du code/structure et du
pattern de config. Deux bugs bloquants ont été confirmés par test direct
(pas par supposition) :

- Le module ne fonctionne **pas** en CommonJS aujourd'hui (voir Phase 1).
- Les patterns async de plusieurs services `Riot/*` ne respectent pas le
  contrat `ReturnData<T>` en cas d'erreur (voir Phase 1 et 2).

---

## Phase 1 — Bugs bloquants (non disruptif)

| # | Constat | Correctif | Fichiers |
|---|---|---|---|
| 1.1 | `EnvVars.ts` fait `import 'dotenv'; dotenv.config()` à l'import. `dotenv` est seulement en `devDependencies` → **tout consommateur externe plante** au premier import avec `Cannot find module 'dotenv'`. | Retirer l'import/l'appel de `EnvVars.ts`. La lib lit `process.env` directement, point. Le chargement d'un `.env` devient la responsabilité de l'app consommatrice (ou du harnais dev/test de ce dépôt — voir 5.3). | `src/declaration/major/EnvVars.ts`, `README.md` |
| 1.2 | `build/package.json` (généré par `scripts/generate-prod-package.cjs`) a `exports["."].require` et `exports["./riotmodule"].require` qui pointent vers `index.js`/`riotmodule.js` (ESM), alors que `type: module` est actif → `require()` lève `ERR_REQUIRE_ESM`. Le vrai fichier CJS (`index.cjs`) généré par tsup n'est jamais référencé. | Corriger `generate-prod-package.cjs` pour que les conditions `require` pointent vers les fichiers `.cjs`. Ajouter une vérification en CI/post-build (`node -e "require('./build')"` + `node --input-type=module -e "import('./build/index.js')"`) pour éviter une régression silencieuse. | `scripts/generate-prod-package.cjs`, workflow de build |
| 1.3 | `AccountService_V1.getByPuuid`, `AccountService_V1.getByGameNameTagLine`, `SummonerService_V4.getByPuuid` : le `.catch()` fait `return this.createResponse(err, [message], 500)` mais ce `return` ne sort que du callback `.catch`, pas de la méthode. La fonction continue et retourne `{code:200, data:undefined}` — **faux succès silencieux**, et `undefined` est mis en cache. | Réécrire pour que l'erreur retourne réellement depuis la méthode (sortir du bloc `.then/.catch` ou passer en `try/catch` + `await` direct). | `src/service/Riot/AccountService.ts`, `src/service/Riot/SummonerService.ts` |
| 1.4 | `ChampionMasteryService_V4.buildChampionMasteries` construit une `new Promise((resolve) => {...})` avec un `.reduce()` **sans `reject` ni `.catch`**. Si `DragonService.getChampionInfoById` rejette au milieu de la boucle, la Promise ne résout ni ne rejette jamais → blocage silencieux. | Réécrire en boucle `for...of` + `await` séquentielle (même pattern que `ChampionService_V3.buildRotation`, qui est correct). | `src/service/Riot/ChampionMasteryService.ts` |

---

## Phase 2 — Contrat d'erreur unifié

### Constat des bugs de contrat (vérification "partout", demandée explicitement)

| Méthode | Comportement actuel en erreur |
|---|---|
| `AccountService_V1.getByPuuid` / `getByGameNameTagLine` | Faux succès `200` (voir 1.3) |
| `SummonerService_V4.getByPuuid` | Faux succès `200` (voir 1.3) |
| `LeagueService_V4.getLeagueEntriesByEncryptedPuuid` | `throw err` brut — rejette au lieu de retourner `ReturnData` |
| `ChampionService_V3.getChampionRotations` | `throw err` brut — **et la classe n'implémente pas `ResponseService`/`ReturnData` du tout** |
| `ChampionMasteryService_V4.getByEncryptedSummonerId` | `throw err` brut — même absence de contrat `ReturnData` |
| `SummonerService_V4.getBySummonerName` / `LeagueService_V4.getLeagueEntriesByEncryptedSummonerId` (méthodes `@deprecated`) | OK — `try/catch` + `catchError` correctement utilisé |

### Design `ReturnData<T>` révisé — **tranché : pas d'enum inventé**

`ReturnData<T>` ne change pas de forme (`code`, `messages`, `data`). Le
champ `code` porte **toujours un code HTTP standard réel** :

| Situation | `code` |
|---|---|
| Riot a répondu (avec succès ou erreur) | Le code HTTP exact renvoyé par Riot (`400, 401, 403, 404, 405, 415, 429, 500, 502, 503, 504`), repris tel quel |
| Pas de réponse du tout (timeout) | `504` (Gateway Timeout) |
| Pas de réponse du tout (DNS/connexion refusée) | `502` (Bad Gateway) |
| Erreur de validation locale (ex. région invalide, avant même d'appeler Riot) | `400` (Bad Request) |
| Méthode dépréciée (`getBySummonerName`...) | `410` (Gone) |
| Erreur vraiment inconnue | `500` (inchangé) |

Pour distinguer proprement le cas "validation locale" et "méthode
dépréciée" sans reparser le texte du message (le `.includes('deprecated')`
actuel est fragile), on réutilise la convention **déjà présente** dans le
dépôt (`NoDataException extends Error` dans
`src/declaration/exception/`) : deux nouvelles classes d'erreur typées,
`ValidationException` et `DeprecatedMethodException`, à la place des
`new Error(...)` génériques actuellement levées par `ValidationService`
et les méthodes `@deprecated`. Pas un enum, pas une nouvelle
classification — juste deux classes d'erreur de plus, comme il en existe
déjà une.

`ResponseService.catchError` est mis à jour pour utiliser
`error.response?.status` (au lieu de `500` codé en dur partout) et
distinguer `ValidationException`/`DeprecatedMethodException` via
`instanceof` pour les deux cas du tableau ci-dessus.

### Changement de contrat (breaking)

`ChampionService_V3` et `ChampionMasteryService_V4` passent à
`extends ResponseService` et retournent `ReturnData<Rotation>` /
`ReturnData<ChampionMasteries>` au lieu du type nu actuel. **Changement
d'API publique** → à documenter en `Breaking` dans `CHANGELOG.md` et à
refléter dans le bump de version calendaire.

---

## Phase 3 — `RequestService` : factoriser sans fusionner

Les 3 méthodes publiques (`callRiotAPI`, `downloadExternalFile`,
`downloadAndWriteFile`) restent **distinctes** — objectifs différents,
clarté de lecture prioritaire. Seule la plomberie HTTP commune part dans
une méthode privée partagée :

```ts
export abstract class RequestService {
  private static async executeRequest<T>(
    url: string,
    opts: { headers?: Record<string, string>; responseType?: ResponseType },
  ): Promise<T> {
    // axios direct en async/await — plus de `new Promise(resolve, reject)`
    // capture `error.response?.status` pour alimenter Phase 2
  }

  static async callRiotAPI<T>(url: string, gameType: RiotGameType, responseType?: ResponseType): Promise<T> {
    return this.executeRequest<T>(url, { headers: { 'X-Riot-Token': EnvVars.getToken(gameType) }, responseType });
  }

  static async downloadExternalFile<T>(url: string, responseType?: ResponseType, contentType?: string | null): Promise<T> {
    return this.executeRequest<T>(url, { headers: contentType ? { 'Content-Type': contentType } : {}, responseType });
  }

  static async downloadAndWriteFile<T>(url: string, filePath: string, responseType?: ResponseType): Promise<T> {
    const data = await this.executeRequest<T>(url, { responseType });
    FileService.writeFile(filePath, JSON.stringify(data));
    return data;
  }
}
```

Aucune signature publique ne change.

---

## Phase 4 — Helper de cache générique

```ts
static async getOrSet<T>(keyName: string, ttl: number, factory: () => Promise<T>): Promise<T> {
  if (EnvVars.cache.enabled) {
    const cached = this.getInstance().getCache<T>(keyName);
    if (cached !== undefined) return cached;
  }
  const value = await factory();
  if (EnvVars.cache.enabled) this.getInstance().setCache(keyName, value, ttl);
  return value;
}
```

Appliqué dans `Account`/`Summoner`/`League`/`ChampionMastery`/`Dragon` pour
remplacer le pattern get/fetch/set dupliqué dans chaque méthode.

---

## Phase 5 — Homogénéité, validation, config d'environnement

- **5.1 Parenthèses** : `new AccountService_V1` → `new AccountService_V1()`
  (`RiotService.ts`), `new DragonFile<DragonChampion[]>` →
  `new DragonFile<DragonChampion[]>()` (plusieurs occurrences dans
  `DragonService.ts`). Mécanique, sans risque.
- **5.2 Validation au démarrage** : appeler `EnvVars.validateToken()` pour
  les deux `RiotGameType` juste après le chargement, `console.error` (pas
  de `throw`) listant la/les clé(s) manquante(s).
- **5.3 Retrait de `dotenv.config()` de `EnvVars.ts`** (voir Phase 1.1).
  Ce que ça implique concrètement :
  - Prod : aucun changement, les vraies variables d'environnement sont
    injectées par la plateforme d'hébergement.
  - Dev/test de **ce dépôt** : `jest.config.js` n'a actuellement **aucun
    `setupFiles`** — c'est le `dotenv.config()` caché dans `EnvVars.ts`
    qui charge `.env` par effet de bord pendant `npm run jest:test`.
    `test/jest.setup.js` (qui fait `process.env.NODE_ENV = 'test'`)
    existe déjà mais **n'est référencé nulle part dans `jest.config.js`**
    — orphelin, jamais exécuté aujourd'hui.
  - Correctif : ajouter `setupFiles: ['<rootDir>/test/jest.setup.js']`
    dans `jest.config.js`, et dans ce fichier (jamais publié) :
    `import 'dotenv/config'; process.env.NODE_ENV = 'test';`. Un
    bootstrap équivalent est ajouté pour `start:dev` (nodemon).
  - `README.md` documente : "cette lib lit `process.env` directement ;
    si vous utilisez un `.env`, appelez `dotenv.config()` vous-même avant
    de l'utiliser."
- **5.4 (mineur, trouvé en chemin)** : `"path": "^0.12.7"` dans
  `dependencies` ne sert à rien — Node résout toujours son module natif
  `path` avant `node_modules`. À supprimer.

---

## Phase 6 — Routes Riot/Dragon en JSON

Constat : `ModuleVersion = { [routeName: string]: string }` est déjà une
signature d'index générique — **aucune vérification de type réelle** sur
les noms de route aujourd'hui. Passer en JSON ne fait perdre aucune
sécurité de type qui existe réellement.

Testé concrètement (pas supposé) avec un mini-projet tsup : référencer
`__dirname` dans le code source **plante** en sortie ESM
(`ReferenceError: __dirname is not defined`) sans l'option `shims`. Avec
`shims: true` dans `tsup.config.ts`, tsup injecte un polyfill
(`__dirname = path.dirname(fileURLToPath(import.meta.url))`) côté ESM,
et garde le `__dirname` natif côté CJS — **les deux résolvent vers le
même dossier**, vérifié par exécution réelle des deux builds.

**Tranché** : un seul `routes.json` (pas d'override par variable d'env —
non demandé), distribué avec le build :

- `routes.json` copié dans `build/` à côté de `index.js`/`index.cjs`
  (même mécanisme que `generate-prod-package.cjs` utilise déjà pour
  `README.md`).
- `EnvVars.ts` le charge via `FileService.readInternalJSONFile()` (déjà
  existant) et un chemin résolu avec `__dirname` (fonctionne en CJS
  nativement, et en ESM grâce à `shims: true` ajouté dans
  `tsup.config.ts` — vérifié par test réel des deux builds).
- `EnvVars.routes` devient le résultat de ce chargement au lieu de
  l'objet codé en dur — même esprit que le reste de `EnvVars` (tout au
  même endroit), juste la source qui change (fichier JSON éditable au
  lieu de littéral TS).

---

## Phase 7 — `RiotService` en singleton

Critères donnés : que ça fonctionne, sans sur-consommation CPU/RAM, de
façon cohérente et sans risque de corruption de données.

Les sous-services (`AccountV1`, `SummonerV4`, etc.) ne détiennent **aucun
état mutable propre** — seulement une référence vers `EnvVars.routes`
(constantes en lecture seule). Un singleton ne peut donc rien corrompre
qui ne le serait pas déjà avec plusieurs instances, et réduit les
allocations redondantes. Cohérent avec le pattern déjà utilisé par
`CacheService.getInstance()` dans la même codebase.

→ Ajout de `RiotService.getInstance()`, `new RiotService()` conservé
pour compatibilité, `getInstance()` documenté comme recommandé.

---

## Ordre de passage suggéré

1. Phase 1 (bugs bloquants, non disruptif) — peut démarrer immédiatement.
2. Phase 3 + Phase 4 (factorisation `RequestService` + cache) — prépare
   le terrain pour la Phase 2.
3. Phase 2 (contrat d'erreur unifié, **breaking**, confirmé) — procéder
   une fois Phase 3/4 en place.
4. Phase 5 (homogénéité, validation, config env) — indépendant, peu de
   risque.
5. Phase 6 (routes en JSON) — design tranché, prêt à implémenter.
6. Phase 7 (singleton) — indépendant, peu de risque.

Découpage en branches/PR : **à décider au moment de lancer le
traitement**, pas maintenant. Options envisagées : une branche/PR par
phase, ou regroupement en quelques lots — à trancher au lancement.
