# Plan de réflexion — Maintenance des dépendances (npm)

> Statut : **réflexion, aucune décision prise**. Ce document compare des
> options, il n'en recommande une que sous conditions strictes — à valider
> avec l'utilisateur avant toute mise en place.

## Contexte

Le 2026-12-30, le rapport de dépendances de la PR #2 signalait encore
`@typescript-eslint/eslint-plugin`, `nodemon`, `rimraf`, `tsc-alias` comme
obsolètes (patch/minor) et 18 vulnérabilités modérées liées à `minimatch`,
malgré une passe de mise à jour complète faite peu avant. Investigation :
ce n'était pas un oubli, mais l'effet du temps — de nouvelles versions
patch/minor étaient sorties **après** cette passe (voir correctif appliqué
le jour même : bump des 4 paquets + override ciblé `minimatch` pour
`nodemon`/`test-exclude`, `npm audit` passé de 18 à 0).

Ça soulève la vraie question : une mise à jour de dépendances est une
**photo à un instant T**, pas un état qui se maintient seul. Sans mécanisme
récurrent, le même écart va revenir à chaque nouveau rapport de PR. D'où ce
plan : comparer les options pour combler cet écart **sans** introduire le
risque qu'une mise à jour automatique merge du code non revu.

Le risque soulevé explicitement par l'utilisateur est pris comme contrainte
de conception, pas comme détail secondaire : **une mise à jour automatique
de dépendance est un vecteur d'attaque réel et documenté** (supply chain).
Exemples connus et déjà actés dans ce dépôt : `faker` saboté par son
mainteneur en 2022 (`GHSA-5w9c-rv96-fr7g`, déjà retiré du projet — voir
`CLAUDE.md`), `event-stream` (2018, backdoor injecté via une dépendance
transitive ajoutée par un nouveau "mainteneur"), `colors`/`faker` (2022,
sabotage volontaire par l'auteur original). Le risque n'est donc pas
théorique : un bump de version, même mineur en apparence, peut exécuter du
code arbitraire au moment du `npm install` (scripts `postinstall`).

## Contraintes spécifiques à ce dépôt

- Registre **privé** `npm.pkg.github.com` pour `@bedy90/*` et
  `@mbelangerb/*` (voir `.npmrc`) — tout outil d'automatisation doit
  pouvoir s'authentifier dessus (secret GitHub à provisionner), sinon il ne
  verra jamais `@bedy90/riotentity`.
- `typescript` **plafonné à `^6.0.3`** volontairement (peer `@typescript-eslint`
  `<6.1.0`, `ts-jest` `<7`) — tout outil doit respecter cette contrainte
  (ignore rule), pas la contourner.
- Un `overrides` déjà en place (`esbuild`, `glob`, et depuis aujourd'hui
  `minimatch` ciblé sous `nodemon`/`test-exclude`) — un outil qui réécrit
  `package.json` sans égard pour cette section casserait le correctif du
  jour même.
- Dépôt personnel/petite équipe (pas d'équipe sécu dédiée à la revue de PR
  de bump) — toute option qui suppose une revue humaine systématique doit
  rester réaliste en charge de travail pour une seule personne.

---

## Options comparées

### Option A — Statu quo (vérification manuelle ponctuelle)

Continuer à ne vérifier `npm outdated`/`npm audit` qu'au moment où un
rapport de PR (ou une demande explicite) le déclenche.

- **Avantages** : zéro mise en place, zéro risque ajouté, contrôle total
  (chaque bump est décidé consciemment).
- **Risques** : c'est l'option qui a produit l'écart constaté aujourd'hui —
  l'écart revient à chaque fois qu'on ne pense pas à vérifier. Les
  vulnérabilités connues (CVE) ne sont détectées qu'au prochain passage
  manuel, pas au moment où elles sont publiées.
- **Coût** : nul en mise en place ; coût humain récurrent et invisible
  (temps perdu à chaque fois qu'on redécouvre l'écart, comme aujourd'hui).

### Option B — Job CI planifié, **lecture seule** (pas de PR auto)

Un workflow GitHub Actions sur `schedule` (ex. hebdomadaire), qui lance
`npm outdated` + `npm audit` et publie le résultat (ex. en ouvrant/MAJ une
issue GitHub, ou en commentaire sur un ticket fixe), **sans jamais modifier
le code ni ouvrir de PR**.

- **Avantages** : risque de supply chain **nul** (aucun code tiers n'est
  jamais installé automatiquement sans revue — le job ne fait que lire
  l'état déjà installé localement par `npm ci`) ; très simple à écrire et
  à auditer (quelques lignes de YAML) ; rappel fiable et régulier au lieu
  de dépendre d'un rapport de PR externe.
- **Risques** : ne résout que la **détection**, pas l'action — il faut
  quand même faire les bumps à la main ensuite. Aucun gain de temps sur le
  travail réel, juste sur le fait de s'en souvenir.
- **Coût** : quasi nul (un workflow + éventuellement un token `GITHUB_TOKEN`
  déjà disponible, pas de nouveau secret si on se contente de créer/éditer
  une issue).

### Option C — Dependabot (natif GitHub)

Fichier `.github/dependabot.yml` : GitHub ouvre lui-même des PR de bump,
sur un planning choisi (ex. hebdomadaire), avec regroupement possible
(`groups:`) pour limiter le nombre de PR.

- **Avantages** : intégré à GitHub (pas d'app tierce à autoriser), gratuit
  sur dépôt privé, alertes de sécurité (`dependabot alerts`) corrélées
  automatiquement aux PR de correctif, config simple et bien documentée,
  respecte un fichier `ignore:` pour les contraintes volontaires (ex.
  `typescript` plafonné).
- **Risques** : **chaque PR ouverte installe quand même le nouveau paquet
  pour faire tourner la CI** (ex. `npm ci` dans `pullrequest-validation.yml`)
  — donc un paquet piégé avec un script `postinstall` malveillant
  s'exécute dans le runner CI dès l'ouverture de la PR, **avant toute revue
  humaine**. C'est le risque central que l'utilisateur soulève : Dependabot
  ne protège pas contre ça, il se contente de ne jamais merger sans action
  explicite (pas d'auto-merge par défaut — **à ne surtout pas activer**).
  Nécessite une config `registries:` avec un secret (PAT GitHub) pour
  résoudre `@bedy90/riotentity` sur `npm.pkg.github.com`, sinon les PR
  échouent à l'install.
- **Coût** : gratuit. Mise en place : un fichier YAML + un secret de
  dépôt à créer une fois. Coût récurrent : revue humaine de chaque PR
  ouverte (mitigeable par le regroupement `groups:` pour réduire le volume).

### Option D — Renovate (app GitHub, hébergée par Mend)

Alternative à Dependabot, plus configurable (groupement fin, horaires,
`packageRules` par paquet, tableau de bord "Dependency Dashboard" en
issue).

- **Avantages** : configuration beaucoup plus fine que Dependabot
  (regroupement par type patch/minor/major, changelog inliné dans la PR,
  règles par paquet) ; le même garde-fou s'applique (jamais d'auto-merge
  sans l'activer explicitement) ; supporte aussi les registres privés
  npm via `hostRules`.
- **Risques** : **même risque central que Dependabot** (installation du
  paquet en CI dès l'ouverture de la PR) ; app tierce à autoriser sur le
  dépôt (moins "natif" que Dependabot) ; condition de service/tarification
  à vérifier au moment de l'activation sur un dépôt privé (peut varier
  selon le volume — à confirmer avant de choisir cette option plutôt que
  Dependabot).
- **Coût** : à vérifier selon offre actuelle (gratuite dans la plupart des
  cas pour un usage de ce volume, mais à confirmer plutôt que supposer).
  Mise en place légèrement plus lourde que Dependabot (fichier
  `renovate.json` + autorisation de l'app).

### Option E — Combo recommandé : détection automatique + bump jamais sans CI + jamais sans revue humaine + jamais d'auto-merge

Prendre **Option C (Dependabot)**, avec des garde-fous explicites qui
neutralisent le risque de supply chain plutôt que de l'ignorer :

1. **Jamais d'auto-merge** — aucune règle `automerge` dans la config,
   aucun paramètre de dépôt l'activant. Chaque PR de Dependabot reste un
   simple point de départ, jamais un merge automatique.
2. **`ignore:` sur `typescript`** (majeur) — pour ne pas ouvrir de PR
   qu'on sait devoir rejeter (cohérent avec la contrainte déjà documentée
   dans `CLAUDE.md`).
3. **Regroupement** des patch/minor en une seule PR hebdomadaire par
   écosystème, pour réduire le volume de revue (une dizaine de bumps
   patch/minor en une seule PR lisible plutôt que dix PR séparées).
4. **CI obligatoire avant merge** (déjà en place via
   `pullrequest-validation.yml`) — aucune PR de dépendance n'est mergée
   sans build + lint + tests verts.
5. **Revue humaine du `diff` du `package-lock.json`** avant merge, en
   particulier pour tout nouveau paquet transitif apparu (pas seulement
   les versions qui changent) — c'est là qu'un paquet malveillant se
   glisserait.
6. **Secret dédié** (PAT à portée **lecture seule** sur les packages,
   jamais le token d'écriture utilisé pour `publish`) pour l'accès au
   registre privé, stocké comme secret de dépôt, jamais committé (voir
   aussi la note de sécurité ci-dessous sur `.npmrc`).

- **Avantages** : combine la détection fiable et récurrente (fini l'écart
  du type de celui constaté aujourd'hui) avec un risque de supply chain
  **géré, pas supprimé mais contenu** à un niveau comparable à celui
  qu'on accepte déjà en installant n'importe quelle dépendance npm — la
  seule vraie protection totale serait de ne jamais installer de nouveau
  code, ce qui n'est pas réaliste pour un projet qui dépend de npm.
- **Risques résiduels** : la CI exécute quand même le nouveau paquet avant
  la revue humaine (étape 1 ci-dessus) — c'est un risque qu'aucune des
  options B à E n'élimine complètement sans renoncer à toute automatisation
  (voir Option B si ce risque résiduel est jugé inacceptable).
- **Coût** : celui de l'option C, plus un peu de discipline de revue (pas
  de coût financier supplémentaire).

---

## Comparatif synthèse

| Option | Détection auto | Action auto | Risque supply chain | Coût mise en place | Coût récurrent |
|---|---|---|---|---|---|
| A — Statu quo | Non | Non | Nul (rien d'auto) | Nul | Élevé (oubli récurrent) |
| B — CI lecture seule | Oui | Non | Nul | Très faible | Moyen (bump toujours manuel) |
| C — Dependabot (sans auto-merge) | Oui | PR seulement | Faible (CI exécute le paquet, mais jamais mergé sans revue) | Faible | Faible (revue groupée) |
| D — Renovate | Oui | PR seulement | Identique à C | Moyen | Faible, config plus fine |
| E — C + garde-fous explicites | Oui | PR seulement | Faible, **explicitement contenu** | Faible | Faible |

## Recommandation (sous réserve de validation)

Option **E** (Dependabot + garde-fous), parce qu'elle répond à la fois à
l'écart constaté (détection qui ne dépend plus de la mémoire humaine) et
au risque soulevé (aucun merge sans CI + revue humaine, jamais
d'auto-merge). Option **B** reste une alternative valable si le risque
résiduel de l'étape CI (paquet exécuté avant revue) est jugé inacceptable
même pour un simple job de lint/build — dans ce cas, Option E perd son
avantage principal (réduire la charge de revue) et revient presque à
l'Option A avec juste un rappel automatique en plus.

**Rien n'est mis en place tant que l'utilisateur n'a pas tranché.** Ce
document ne contient aucune implémentation (pas de `dependabot.yml` créé).

## Note de sécurité annexe (hors-sujet direct, mais découverte pendant cette réflexion)

En vérifiant la configuration du registre privé pour évaluer l'option D,
le contenu de `.npmrc` a été affiché en clair dans une sortie de
commande, incluant un token GitHub (`_authToken`). Le fichier est
gitignoré et n'a jamais été commité — aucune exposition via le dépôt —
mais le token a transité dans les logs de cette session. Décision de
l'utilisateur (2026-12-30) : garder ce token tel quel pour l'instant,
mais éviter qu'un outil (humain ou agent) relise un fichier de secrets en
entier à l'avenir — ne jamais `cat`/lire un fichier de ce type au complet,
cibler uniquement le champ nécessaire (ex. `grep registry .npmrc`).
