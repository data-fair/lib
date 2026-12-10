# Schéma de configuration (VJSF)

DataFair utilise [VJSF](https://koumoul-dev.github.io/vuetify-jsonschema-form/) 3+ (la v4 partage le même vocabulaire) pour générer le formulaire de configuration à partir du fichier `public/config-schema.json`. Ce fichier **est** le schéma, écrit à la main ; `df-build-types` s'en sert pour générer les types TypeScript.

> **Note** : `df-build-types` est fourni par le package **`@data-fair/lib-types-builder`** (à installer en `devDependencies`).

## Organisation du formulaire : la source, l'essentiel, puis le rendu

Recommandation, pas une règle. Les sections de premier niveau (`allOf` racine, rendues en panneaux) suivent l'ordre dans lequel on configure :

1. **« Source de données »** : le jeu de données et ses filtres prédéfinis. C'est le libellé majoritaire du parc (« Données », « Source des données », « Jeu de données » existent aussi : s'aligner sur la majorité lors d'une reprise).
2. **Les réglages sans lesquels l'application ne fonctionne pas**, et seulement eux : les colonnes à exploiter, le tri, la période couverte. Nommée d'après ce qu'elle règle (« Chronologie » pour une frise, « Dimensions », « Métriques », « Calques »…), pas d'après l'application, et jamais un générique « Préparation des données ».
3. **Les réglages de rendu**, en sections nommées d'après ce qu'elles règlent (« Vignettes », « Icône et couleur », « Affichage de la date »…) plutôt qu'un fourre-tout « Rendu », « Options » ou « Autres ».

Le corollaire est le vrai critère : **la source, plus la deuxième section, doivent suffire à une visualisation soignée** sans ouvrir les sections de rendu. Chaque défaut est donc choisi pour être agréable tel quel : couleurs du thème du site (jamais un `#222222`), format adapté au type de la colonne (une colonne `date` sans heure), colonne désignée par concept quand le jeu en porte un. Ce qui ne peut pas avoir de défaut se résout à l'exécution (le concept, sinon un message qui dit quoi choisir), pas par une erreur ni un écran vide.

Deux conséquences sur le schéma :

- Une propriété d'objet peut être répartie sur deux sections (le champ de date dans la deuxième, son format dans une section de rendu) : json-layout fusionne les deux `allOf`, l'édition de l'un ne perd pas l'autre. Le vérifier dans le formulaire sur le cas réel.
- Ne pas répéter un titre : une liste de choix (`oneOf`) porte son libellé par `oneOfLayout.label` avec `layout: { "title": null }`, plutôt qu'un titre de section au-dessus d'une liste libellée pareil ; une section qui enveloppe des onglets ne réaffiche pas son titre au-dessus d'eux.

## Langue : tout en français, pas de `x-i18n-*`

Le formulaire de configuration d'application de data-fair **ne supporte pas encore `x-i18n-*`** : il est monté avec `locale: 'fr'` sans l'option `xI18n` (`data-fair/ui/src/components/application/application-config.vue`), donc les traductions `x-i18n-*` sont ignorées et seuls les mots-clés de base s'affichent. Pour le moment, `config-schema.json` s'écrit **entièrement en français** dans les mots-clés de base (`title`, `description`, `markdown`, libellés des `oneOf`, `layout`…), sans aucun `x-i18n-*`. Le mécanisme, et la façon de l'activer dans une UI qui le supporte, sont décrits dans le skill `vjsf`.

## Libellés : majuscule initiale, casse de phrase

La règle complète (majuscule initiale, casse de phrase française, exceptions identifiants techniques et noms propres) est dans le **skill `vjsf`**. Point propre aux applications : elle porte sur **toute chaîne visible, où qu'elle vive** — pas seulement les schémas. Les chaînes françaises en dur dans les templates sont concernées au premier chef. Ne pas attendre un passage à l'i18n pour appliquer la casse ; quand des blocs `<i18n>` existent, la majuscule est portée dans chaque langue.

## Pipeline de build

Le schéma vit là où il est servi. `src/config/schema.ts` n'est qu'un ré-export d'une ligne, présent uniquement pour que `df-build-types` le trouve et en génère les types — pas de copie, pas de fichier dérivé, une seule source de vérité.

```
public/config-schema.json       → le schéma, édité à la main, servi tel quel à DataFair
         ↑ ré-exporté par
src/config/schema.ts            → export { default } from '../../public/config-schema.json' with { type: 'json' }
         ↓ df-build-types
src/config/.type/index.d.ts     → types TS, git-ignoré, réexporté par src/config/index.ts
```

**Script** (dans `package.json`) :
```json
{
  "build-types": "df-build-types src/config"
}
```

**Commande** : `npm run build-types` (à relancer après chaque modification du schéma).

C'est le montage des plugins processing — `processing-config-schema.json` à la racine du dépôt, ré-exporté depuis `types/processingConfig/schema.ts`. `df-build-types` cherche récursivement n'importe quel `schema.{json,js,ts}`, le ré-export d'une ligne suffit et les types générés sont identiques.

**Servir le schéma avec ses `$ref`, pas la version déréférencée.** `df-build-types` sait produire `.type/resolved-schema.json`, où chaque `$ref` est remplacé par une copie de sa cible ; ne pas le copier dans `public/`. json-layout compile un arbre par sous-schéma distinct et résout lui-même les `$ref` internes : déréférencer multiplie donc la compilation, **à chaque montage du formulaire** — page de configuration DataFair comprise. Mesuré sur un schéma dont les définitions partagées sont référencées jusqu'à 9 fois : 48 ko contre 402 ko, 99 arbres contre 569, ~390 ms contre ~5 100 ms de codegen Ajv, pour un formulaire et un objet de configuration identiques. Le mécanisme est détaillé dans le skill `vjsf`.

Rien ne casse côté DataFair : à l'enregistrement de la base application il résout lui-même les `$ref` locaux (`jsonRefs.resolveRefs(..., { filter: ['local'] })`) avant d'en déduire les `datasetsFilters`.

**L'exception, les fragments de schéma partagés.** Un `$ref` vers un schéma `https://github.com/data-fair/…` n'est pas résolvable au runtime : il faut le faire entrer dans le fichier, mais **une seule fois**, sous `$defs`. C'est le rôle de `makeLocalDefs` et de l'export `localDefsSchemaJson`, pas de `resolvedSchema`. Cet export est cassé jusqu'à `@data-fair/lib-types-builder` 1.14.3 incluse — il écrit le schéma résolu, et lève une `TypeError` si `resolvedSchema` n'est pas exporté en même temps. Tant que le projet n'a pas de version corrigée, une application portant des fragments partagés reste sur `resolvedSchemaJson` et en paie le coût.

Les définitions ne servent qu'aux blocs référencés plusieurs fois (sélecteur de colonne, icône, couleur) ou destinés à être externalisés (filtres prédéfinis) : un bloc utilisé une seule fois s'écrit en ligne.

**Définitions locales sous `$defs`, jamais `definitions`** (`"$ref": "#/$defs/color"`). json-layout compile le schéma avec Ajv en draft 2019-09 (`ajv/dist/2019.js` dans `@json-layout/core/compile/options.js`), dont `$defs` est le mot-clé standard ; `definitions` est le nom du draft 7, qu'Ajv ne garde dans son vocabulaire de base que par compatibilité. Un `#/definitions/…` se résout donc encore, ce n'est pas une panne — mais `makeLocalDefs` (`@data-fair/lib-utils/json-schema.js`) range les fragments partagés dans `$defs` et ignore `definitions` : un schéma qui garde l'ancien nom finit avec deux conteneurs de définitions. En reprise, renommer le conteneur et réécrire les `$ref` qui le visent.

## Défauts et validation : le formulaire, pas l'API

Les `default` de `config-schema.json` et sa validation sont appliqués par le **formulaire** (json-layout, qui pose la valeur `default` dans l'état du formulaire, `@json-layout/core/state/state-node.js`), jamais par l'API. `PUT /api/v1/applications/:id/config` (ou `/configuration`, et `/configuration-draft`) valide le corps contre le schéma **générique** `app-config` de data-fair — objet libre, `additionalProperties: true`, seule la structure de `datasets` est contrôlée — puis le stocke tel quel (`api/src/applications/router.ts`, `writeConfig` → `service.writeApplicationConfig`). Le `config-schema.json` de la brique n'est lu côté API que pour en déduire les `datasetsFilters`. Un `PUT` brut enregistre donc une configuration sans ses défauts, et même invalide pour l'application, sans erreur.

Le code de l'application lit donc tantôt une clé absente, tantôt la valeur par défaut : son repli pour une clé absente est le `default` du schéma, même valeur (skill `vjsf`, § « Defaults: the schema `default` is the code fallback »).

> **Règle pour un agent qui configure une application** : passer par les outils WebMCP de la page de configuration, décrits dans le skill `data-fair-browse` (`references/webmcp.md`, « Formulaires VJSF »). Sur `/data-fair/application/<id>/config` (et `/data-fair/embed/application/<id>/config`), le formulaire est monté avec `@koumoul/vjsf/webmcp` et `prefix-name="appConfig_"` (`ui/src/components/application/application-config.vue`) : `appConfig_fillFormSkill` (à appeler en premier), `appConfig_describeState`, `appConfig_getData`, `appConfig_setData`, `appConfig_setFieldValue`, `appConfig_getFieldSuggestions`, `appConfig_editArray`, et `subagent_appConfig_form`. Ils font tourner la logique du formulaire : défauts, conditionnels, validation, erreurs restantes. Le brouillon n'est enregistré que si le formulaire est valide ; le bouton « Valider » publie ensuite ce brouillon tel quel (`PUT /configuration`).
>
> Un script qui fait un `PUT` brut doit renseigner **lui-même chaque propriété**, défauts compris, et valider l'objet contre `config-schema.json` avant l'envoi (Ajv draft 2019-09, comme json-layout).

## Vocabulaire, patterns et sélecteurs → skill `vjsf`

Tout le générique vit dans le skill `vjsf` et n'est pas dupliqué ici : organisation en onglets (`allOf` + `title`), discrimination de type (`discriminator` + `oneOf` + `const` + `oneOfLayout` — gros point de **performance** sur les grands `oneOf`), sélecteurs dynamiques `getItems` (`url` / `expr`, règle **`size=50`** sur les URLs data-fair dont le défaut est 12, listes de valeurs `values-labels` comprises, messages de liste vide personnalisés `props.noDataText` / dynamique `getProps`), affichage conditionnel (`layout.if` / `layout.switch`), champs cachés (`layout: "none"`), arrays avancés (`itemTitle` / `itemSubtitle` / `itemCopy` / `getDefaultData` / `messages.addItem`), slider soigné (`label: ""` + `slots.before` + ticks), sélecteur d'icônes MDI (`icons-mdi-latest`, URL **absolue `https://koumoul.com/data-fair/api/v1/…` codée en dur — jamais relative**). Les exemples prêts à copier sont dans `vjsf/references/patterns.md`.

## `x-i18n-*` : inactif dans le formulaire de configuration d'application

Le skill `vjsf` décrit `x-i18n-*` comme actif « dès que l'UI passe `xI18n: true` ». **Le formulaire de configuration d'application de DataFair ne le passe pas** (`ui/src/components/application/application-config.vue` : `vjsfOptions` sans `xI18n`, `locale: 'fr'` en dur), et l'option est opt-in dans `@json-layout/core` (`compile/options.js` : `xI18n: !!partialOptions.xI18n`). Conséquences pour un `config-schema.json` :

- Les surcharges `x-i18n-title` / `x-i18n-description` ne sont **jamais résolues** : le schéma est affiché dans sa langue de base. Écrire le schéma **en français, sans `x-i18n-*`**.
- Une surcharge `{ "en": … }` seule est **nuisible** le jour où l'option serait activée : `resolveXI18n` fait `value[locale] ?? value['en'] ?? base`, donc un utilisateur `fr` recevrait l'anglais à la place du français de base.
- **Pas de `x-i18n-*` à l'intérieur de `layout` ni de `oneOfLayout`** (`x-i18n-props`, `x-i18n-messages`, `x-i18n-label`…) : sans `xI18n`, `@json-layout/core` les retire sans les appliquer (`compile/utils/x-i18n.js`, depuis la 2.9), ils sont donc sans effet. Ils ne cassent plus le layout : avant la 2.9, laissés en place, ils échouaient sur `unevaluatedProperties: false` et json-layout rejetait **tout le layout** (« failed to normalize layout, use default component », un sélecteur de colonne dégradé en deux champs texte `key` / `label`).

Test de non-régression peu coûteux : compiler `public/config-schema.json` avec `@json-layout/core` **sans** `xI18n` (les options réelles du formulaire) et échouer sur toute erreur de normalisation.

## Pièces jointes : trois sources, trois URLs

Un fichier affiché par une application (image de fond, logo, illustration d'une fiche) vient d'une **pièce jointe**, jamais d'une URL libre, et il en existe trois sortes qu'il ne faut pas confondre :

| Source | Où la choisir dans le formulaire | URL à l'exécution |
|---|---|---|
| Pièce jointe du **jeu de données** (métadonnées) | `getItems.expr` sur `rootData.datasets?.[0]?.attachments` | `{dataset.href}/metadata-attachments/{name}` |
| Pièce jointe de **l'application** (onglet « Pièces jointes » de sa configuration) | `getItems: { expr: "context.attachments", itemKey: "data.name", itemTitle: "data.title" }` — `context.attachments` est fourni par DataFair au formulaire | `{application.href}/attachments/{name}` |
| Pièce jointe de **ligne** (colonne au concept `DigitalDocument`) | c'est une colonne, pas un choix de fichier : sélecteur de champ | colonne calculée `_attachment_url` (à demander dans `select`) |

Le choix des sources à proposer dépend de l'application : une image de présentation vient du jeu de données ou de l'application ; une image par ligne (fiche, vignette) vient de la ligne. Une configuration ancienne portant `{ name }` sans indication de source désigne en général une pièce jointe du jeu de données.

## Champs courts côte à côte

Un formulaire de configuration est rendu dans une colonne étroite (page de configuration DataFair, dev-server). Une suite de champs **courts** — entiers (`nombre d'éléments`, `nombre de choix`), booléens, petites listes — empilés chacun sur une ligne pleine largeur gaspille la hauteur et allonge le défilement. Les poser **deux par ligne** avec `layout: { cols: { xs: 12, sm: 6 } }` (pleine largeur sur mobile, moitié dès `sm`). Garder la pleine largeur pour les sélecteurs de colonne, les textes longs, les listes et les objets composés. Le mot-clé et ses valeurs sont dans le skill `vjsf` (`cols`, 0–12 ou `{ xs, sm, md, lg, xl }`).

## Prérequis dataset déclarés par l'URL du sélecteur

Les paramètres du `getItems.url` (ou de `x-fromUrl`) de la propriété `datasets` ne servent pas qu'au formulaire : à l'enregistrement de la base application, DataFair résout `config-schema.json` et en **déduit les filtres de compatibilité** (`datasetsFilters`) — ex. `bbox=true` (jeux géo), `concepts=https://schema.org/box`. Ces filtres déterminent les jeux proposés à la configuration et les messages « Cette application nécessite… » du catalogue.

- Déclarer les prérequis dans l'URL du sélecteur racine `datasets` : `api/v1/datasets?status=finalized&bbox=true&...`.
- Les placeholders `${...}` (ex. `${context.datasetFilter}`) sont ignorés par l'extraction.
- La meta `vocabulary-require` des apps legacy n'est **plus lue** (aucune occurrence dans le code) : la supprimer lors des migrations et reporter l'exigence dans l'URL du sélecteur.

## Sélecteur de jeux de données : pas de `sort` explicite

L'URL `getItems` du sélecteur `datasets` ne porte **pas** de paramètre `sort`. DataFair choisit déjà le bon tri : date de création décroissante quand il n'y a pas de recherche textuelle, pertinence dès qu'il y en a une — `findUtils.sort(reqQuery.sort || (!reqQuery.q && '-createdAt') || '', reqQuery.q)` (`api/src/datasets/service.ts`).

Un `sort` explicite casse le second cas : le score de pertinence est **ajouté après** les clés de tri reçues (`if (q) sort._score = { $meta: 'textScore' }`, `api/src/misc/utils/find.ts`) et Mongo applique les clés dans leur ordre d'insertion. Avec `sort=createdAt:-1`, le tri vaut `{ createdAt: -1, _score }` : la pertinence ne sert plus que de départage, ajouter des mots à la recherche ne remonte pas les jeux attendus, et une `size` réduite empêche de compenser en faisant défiler.

La même mécanique vaut pour un sélecteur alimenté par `/lines` (ElasticSearch) : `esQuery.sort.push('_score')` n'intervient qu'**après** les clés reçues (`api/src/datasets/es/commons.ts`). Aucun sélecteur piloté par une recherche textuelle ne porte de `sort`, quel que soit l'endpoint interrogé.

Le tri par date de création n'est donc pas à défendre par un paramètre : c'est déjà le défaut, et le laisser implicite garde la recherche utilisable. Un `sort` sur ce sélecteur est un défaut à corriger à la reprise, pas une convention.

## Schémas de couleur

Deux patterns selon le besoin :

**1. Couleur simple (string hex)** — pour la majorité des cas :
```json
{
  "type": "string",
  "title": "Couleur",
  "default": "#1976D2",
  "layout": "color-picker"
}
```

**2. Couleur thème OU custom** — quand l'utilisateur doit pouvoir choisir entre une couleur Vuetify (primary, secondary, ...) et une couleur libre.

> **Règle** : dès qu'un sélecteur propose `primary`, il propose **toujours aussi `secondary` et `accent`** — jamais `primary` seul. Les trois couleurs de thème forment le contrat minimal d'un portail.

> **Libellés** : les couleurs du thème portent les libellés de portals, pour qu'un même choix se lise pareil dans le portail et dans l'application : `primary` « Primaire », `secondary` « Secondaire », `accent` « Accentuée », `surface` « Couleur des surfaces », `surface-inverse` « Couleur inversée des surfaces », `background` « Couleur du fond de page », dans cet ordre. Source : [`common-defs/schema.ts`](https://github.com/data-fair/portals/blob/main/api/types/common-defs/schema.ts).

```json
{
  "type": "object",
  "title": "Couleur",
  "discriminator": { "propertyName": "type" },
  "oneOf": [
    {
      "title": "Thème",
      "properties": {
        "type": { "const": "theme" },
        "strValue": {
          "type": "string",
          "oneOf": [
            { "const": "primary", "title": "Primaire" },
            { "const": "secondary", "title": "Secondaire" },
            { "const": "accent", "title": "Accentuée" }
          ]
        }
      }
    },
    {
      "title": "Personnalisée",
      "properties": {
        "type": { "const": "custom" },
        "hexValue": { "type": "string", "default": "#222222", "layout": "color-picker" }
      }
    }
  ]
}
```

> **⚠️ Anti-pattern** : ne jamais écrire `"format": "hexcolor"`. Ce format n'existe pas dans le validateur JSON Schema standard et VJSF 3 émet un warning `unknown format "hexcolor" ignored in schema`. Le rendu reste correct par chance (grâce à `layout: "color-picker"`) mais le `format` est trompeur. À retirer lors de toute migration ou revue de schéma.

> Voir `snippets/schema-color.ts` pour les deux patterns complets et prêts à copier.

## Génération de types TypeScript (`x-exports`)

```json
{
  "x-exports": ["types"]
}
```

`types` génère les définitions TypeScript utilisables dans le code via `@/config/.type/index.js`, et c'est le seul export nécessaire : le fichier que DataFair fetch est le schéma lui-même (voir « Pipeline de build »). `x-exports` reste dans le fichier servi — c'est un mot-clé `x-` que json-layout ignore, et l'en retirer remettrait une étape de build entre la source et ce que DataFair lit.

> Voir `snippets/schema-xexports.ts`.
