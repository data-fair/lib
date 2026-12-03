# Récupération des données

Voir `references/endpoints-datafair.md` pour les endpoints API (utilisés par les apps pour fetcher leurs propres données) et `references/embeds-params.md` pour les paramètres des vues embed (utilisées via d-frame).

> **Convention URL des filtres** : la sérialisation des filtres dans l'URL
> (interop entre apps, portails et dashboards) suit une convention unique —
> filtres sur champ à concept = `_c_<conceptId>_<op>`, filtres sur champ sans
> concept = `_d_<datasetId>_<fieldKey>_<op>` (préfixe obligatoire). Voir
> `references/filters-url-convention.md`.

## Endpoints courants

| Type de visu | Endpoint | Description |
|--------------|----------|-------------|
| Données brutes | `GET /api/v1/datasets/{id}/lines` | Lignes filtrées/triées/paginées |
| Valeurs distinctes | `GET /api/v1/datasets/{id}/values-labels/{field}` | `{ value, label }` d'une colonne (sélecteurs de valeurs) ; `values` renvoie les valeurs brutes |
| Agrégations groupées | `GET /api/v1/datasets/{id}/values_agg` | Agrégation par champ (`field`), plusieurs niveaux séparés par des virgules |
| Métrique simple | `GET /api/v1/datasets/{id}/metric_agg` | Une métrique sur un champ |
| Bornes géo | `GET /api/v1/datasets/{id}/geo_agg` | Tuiles ou bounds géographiques |

## Paramètres communs

- `size`, `q` (recherche textuelle), `sort`, `finalizedAt` (cache)
- **`finalizedAt` : la vraie valeur ou rien, jamais vide.** Toujours `dataset.finalizedAt` issu de `window.APPLICATION.configuration.datasets` (rafraîchi par DataFair à chaque chargement), sur tous les appels `/lines`, `/values`, `/values-labels`, `*_agg`. Si la valeur manque, **omettre** le paramètre (`if (finalizedAt) query.finalizedAt = finalizedAt`), ne jamais écrire `finalizedAt: ''` ni `finalizedAt || ''` : le service worker des applications sert en *cache first sans expiration* toute URL `datasets/...finalizedAt=...`, et une URL avec `finalizedAt=` vide ne change jamais, donc sa première réponse est servie à vie (valeurs périmées après une modification du schéma ou des données). Un test unitaire du constructeur d'URL doit vérifier `finalizedAt=<valeur>` quand le dataset en a une et l'absence du paramètre sinon.
- Filtres : privilégier `*_eq` et `*_in` (ex: `departement_eq=75`) pour les appels REST directs ; dans une URL partagée (état d'app, pages portals), suivre la convention `_c_<concept>` / `_d_<datasetId>_<field>_<op>` (voir `references/filters-url-convention.md`)
- `qs` : uniquement pour des filtres dynamiques complexes. **Ne plus l'utiliser pour les filtres statiques** — voir la section `staticFilters` ci-dessous. Toute clé de champ ou valeur injectée dans `qs` passe par `escape()` de `@data-fair/lib-utils/filters/index.js` : une clé legacy ou `compat-ods` peut contenir espaces et parenthèses, et les guillemets d'une clause voisine ne protègent pas la clause suivante.
- `thumbnail=<largeur>x<hauteur>` sur `/lines` ne fonctionne que si le dataset porte une colonne au concept **`http://schema.org/image`** exactement (`api/src/datasets/es/commons.ts` : `ctx.imageField` n'est construit que depuis ce concept ; `DigitalDocument` va dans `docField` et la requête répond **400**). Une colonne `http://schema.org/DigitalDocument` s'affiche par son URL brute, sans miniature. Résoudre le champ image par priorité de concept (`image` puis `DigitalDocument`), jamais par ordre du schéma.

## Formatage des valeurs d'une colonne

`/lines`, `values_agg`, `words_agg` et `values` renvoient **toujours la valeur brute** : le code d'une
colonne à `x-labels` (`A`, pas `Actif`), le booléen, le nombre non groupé, la date ISO avec son
décalage. Le libellé est une métadonnée de présentation portée par le schéma
(`window.APPLICATION.configuration.datasets[].schema`, aucun appel supplémentaire). Le formatage est
donc un travail de l'application, et il est **centralisé dans la lib** :

```ts
import { formatFieldValue, formatFieldValues } from '@data-fair/lib-utils/format/field.js'

const { locale } = useI18n()
const label = formatFieldValue(fields[key], raw, { locale: locale.value })   // une chaîne
const items = formatFieldValues(fields[key], raw, { locale: locale.value })  // colonne à `separator` : une entrée par valeur
```

`formatFieldValue` rend, dans cet ordre : vide → `''` ; coercition d'une chaîne `'true'` / `'1234'`
selon `field.type` (clé de bucket, paramètre d'URL) ; libellé `x-labels` (repli sur la valeur brute) ;
nom de fichier d'un attachement, hostname d'une page web (concepts) ; date (`L`, `15/01/2024`) et
date-heure (`lll`, `15 janv. 2024 10:00`) sur `field.format`, les mêmes formats que la table de
data-fair, **dans le fuseau porté par la valeur** ; Oui/Non (Yes/No,
et Yes/No hors fr/en) ; nombre par `formatNumber`, groupé à partir de 5 chiffres dans toutes les
langues (`2024`, `12 345`), sans aucun séparateur avec l'option `useGrouping: false` (numéro,
identifiant). Les formats de date suivent la `locale` : français et anglais sont chargés
(`Jan 15, 2024 10:00 AM`), une autre langue a besoin de sa locale dayjs importée, l'anglais sinon. `formatField(item, field)` est la forme historique sur une
ligne entière. Ne pas réécrire un lookup `x-labels` maison, ni un `dayjs(value).format()` nu (il
rendrait dans le fuseau du navigateur).

Un nombre calculé hors d'une colonne (diviseur, unité, décimales choisies dans la configuration)
passe par `formatNumber(value, locale, { maximumFractionDigits, useGrouping })` de
`@data-fair/lib-utils/format/number.js`, pas par `n(v, { options })` : il garde un `Intl.NumberFormat`
par jeu d'options, là où `n()` en construit un à chaque appel (environ 35× plus lent).

- **Afficher le libellé, jamais la valeur brute**, partout où la valeur est visible : axes, légendes,
  infobulles, cartes, récapitulatifs, textes de partage, `aria-label`. **Formulaire de configuration
  compris** : sélecteurs et listes de valeurs (filtres, couleurs par valeur) montrent le libellé et
  stockent la valeur brute (skill vjsf, « Lists of dataset values »).
- **Conserver la valeur brute** partout où elle sert de clé, d'identité, de valeur de filtre, ou
  repart vers l'URL ou l'API (`_in`, `_eq`, `qs`). Le couple `{ raw, formatted }` est la bonne forme.
- **Comparer et dédoublonner sur ce qui est affiché** quand la logique porte sur ce que l'utilisateur
  lit (deux codes distincts au même libellé ne sont qu'un choix).
- Une saisie libre de l'utilisateur (jeu, recherche) accepte **le libellé ou la valeur brute** et rend
  le libellé.
- **Un util pur ou un composable ne lit pas i18n** : lui passer un callback `(raw) => string`
  construit dans le composant, ou la locale en paramètre. Un `createXxx()` appelé dans `main.ts`
  n'est pas un contexte de composant.
- **Une année groupée en `2 011`** n'est pas un bug de code : il manque le concept **Année**
  (`https://www.w3.org/TR/owl-time/#time:year`) sur la colonne, qui la force en `string` côté
  data-fair. Correctif de donnée, pas d'exception dans la lib.
- Ne pas confondre avec `label` / `title` de la colonne, qui nomment la colonne elle-même, ni avec
  les concepts.

## Filtres statiques prédéfinis (`staticFilters`)

Les apps définissent souvent dans leur config un tableau `staticFilters` de filtres
appliqués en permanence aux sources. Chaque filtre est un objet
`{ type, field, ... }` où `field` peut être une chaîne (clé du champ) ou un objet
`{ key }` (normalisation app-side `normalizeStaticFilters` : string → `{ key }`).

**⚠️ Ne plus utiliser le paramètre `qs` pour les filtres statiques.** La conversion se
fait en **paramètres REST suffixés** via `filters2params` de
`@data-fair/lib-utils/filters`. Les fonctions `filter2qs` / `filters2qs` et le champ de
config `qsFilter` associé sont **dépréciés** (le `qs` reste réservé aux logiques de
filtrage complexes, cf. « Paramètres communs »).

| type | sens | param REST |
|---|---|---|
| `in` | inclure des valeurs | `key_in=v1,v2` |
| `out` | exclure des valeurs | `key_nin=v1,v2` |
| `interval` | intervalle (bornes incluses) sur un champ nombre, date ou texte | `key_gte=min` + `key_lte=max` (seules les bornes renseignées sont émises) |
| `starts` | commence par | `key_starts=prefixe` |
| `exists` | exclure les valeurs vides / non définies | `key_exists` (valeur `' '`, convention UI DataFair) |
| `notExists` | restreindre aux valeurs vides / non définies | `key_nexists` (valeur `' '`, convention UI DataFair) |

La définition canonique du type `Filtres` et la conversion vivent dans
`@data-fair/lib-utils` (monorepo `data-fair/lib`, `packages/utils/filters/schema.json`
+ `index.ts`). Le schéma UI d'une app doit rester aligné avec ce type : il duplique la
définition `oneOf` (discriminator sur `type`, cf. « Discrimination de type ») en y
ajoutant les `getItems` dataset-spécifiques (sélecteur de champ, valeurs) — voir
`snippets/schema-static-filters.ts`.

Flux runtime :

```ts
import { filters2params } from '@data-fair/lib-utils/filters/index.js'
import { normalizeStaticFilters } from '@/utils/staticFilters' // field string → { key }

const sf = normalizeStaticFilters(config.staticFilters)
const params: Record<string, any> = { size: 0, finalizedAt, ...conceptFilters }
if (sf.length) Object.assign(params, filters2params(sf))
const { data } = useFetch(() => datasetUrl + '/lines', { query: params })
```

> **Ne pas confondre** avec la convention « objet plat » utilisée par app-dashboards
> (`{ ...config.staticFilters }` spreadé tel quel dans les params REST), illustrée dans
> `references/filters-url-convention.md`. Le pattern array → `filters2params` est celui
> des visus (carto-explore, treemap, list-details, calendar, charts…).
