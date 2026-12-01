# Report and lot templates

The report is in French, for a portal administrator who did not follow the review. It is Markdown, ready to be exported to PDF.

Writing rules:

- Evidence first: name the page and the block, quote the label or value as shown (« le bouton « Voir » sous la carte « Budget » »), never « certains boutons ».
- No rule ids nor rule wording in the report: the grid stays internal. Each finding says what is seen, why it matters to the visitor in one short clause, its severity and the fix.
- One finding per fix, with the pages it affects; findings numbered once across the whole report, so a lot can be approved by its findings' numbers.
- Severity in words (Bloquant, Gênant, Finition); no colour codes or emoji, they do not survive a PDF export or a screen reader.
- Who fixes is stated once per lot, in the lots table. Inside a lot, mark only the exceptions: « à fournir par vous » (new image, content to write, a setting outside the portal such as topic colours). A finding with several possible fixes carries the options block of the template, and nothing is written for it until the administrator picks one.
- Lots group findings by where they are fixed: wording of pages, portal theme, header and footer, legal and structural pages, images. A lot whose findings all need the customer is a list of requests, not a draft.
- Every item the grid marks « to check » goes in « À vérifier », never in a lot: the M7, M8 and F rules, and any observation the grid downgrades, such as an A1 ratio estimated from a screenshot.
- The intro states what was actually done (anonymous or signed in, viewports, themes, pages), matching « Pages relues » and « Non vérifié »: never the template's wording when it is not true. A theme the portal does not offer (dark, high contrast) is not mentioned anywhere.
- Legal texts (legal notice, privacy, terms): « texte à faire relire par votre service juridique », never a judgement on their legal content.
- The platform section addresses the platform editor, not a code review: only behaviour a visitor sees and the configuration cannot fix, phrased as suggestions. Never comment on source code or internals (language negotiation, cookies, routing).

## Report template

```markdown
# Revue du portail <titre du portail>

<date> · <URL du portail>

Revue faite <en visiteur anonyme | connecté avec le compte NOM>, en <ordinateur (1280×800)> <et en mobile (390×844)><, en thème clair et sombre : seulement si le portail propose le thème sombre>. <n> pages relues : les pages standard, les <n> pages de contenu et un échantillon de pages de jeux de données et de visualisations (liste en fin de rapport).

## Synthèse

Les trois points les plus importants :

1. <constat n° x, en une phrase>
2. <constat n° y>
3. <constat n° z>

<n> constats : <n> bloquants, <n> gênants, <n> finitions, répartis en <n> lots. <n> points restent à vérifier avec vous.

## Lots proposés

| Lot | Objet | Constats | Qui corrige |
| --- | --- | --- | --- |
| 1 | Libellés et accents | 1 à 6 | relecteur, en brouillon |
| 2 | Thème du portail | 7 à 10 | relecteur, en brouillon |
| 3 | Pages obligatoires | 11 à 13 | relecteur pour les liens, vous pour les contenus |

Chaque lot se valide séparément. Une fois un lot validé, ses corrections sont écrites en brouillon, sans publication : vous relisez le brouillon et publiez vous-même.

La configuration du portail n'a qu'un seul brouillon : si le lot 2 est écrit avant que le lot 1 soit publié, les deux se retrouvent dans le même brouillon et ne peuvent être publiés qu'ensemble. Mieux vaut publier lot par lot. Chaque page a son propre brouillon.

## Lot 1 : <objet>

### 1. <titre court du constat>

- Pages : <page(s), ou « toutes les pages » pour l'en-tête et le pied de page>
- Ce qu'on voit : <le bloc, le libellé ou la valeur tels qu'affichés>, <pourquoi cela gêne le visiteur, en quelques mots>
- Gravité : <Bloquant | Gênant | Finition>
- Correction proposée : <le correctif appliqué à ce portail> <« à fournir par vous : … », seulement pour les exceptions>

Pour un constat qui admet plusieurs corrections, à la place de « Correction proposée » :

Options de correction proposées :
1. <option>
2. <option>
3. Autre, précisez.

### 2. ...

## Lot 2 : <objet>

...

## Hors lots : applications intégrées

- <page> : <défaut d'une application intégrée qui gêne la lecture de la page, à corriger dans la configuration de l'application>

## Hors lots : suggestions pour la plateforme

- <comportement visible par le visiteur que la configuration ne permet pas de régler, formulé comme une suggestion>

Vous pouvez transmettre ces suggestions à l'éditeur de la plateforme.

## À vérifier

- <page> : <ce qui paraît daté ou douteux, et pourquoi> (fraîcheur : capture d'une ancienne interface, date passée, ancien nom)

## Non vérifié

- <contrôle> : <pourquoi, et ce qu'il faudrait> (par exemple : adresse de destination du formulaire de contact, visible seulement dans la configuration)

## Pages relues

| Page | Type | Relue en |
| --- | --- | --- |
| / | accueil | ordinateur, mobile<, clair et sombre> |

La qualité des données (résumés, vignettes, métadonnées des jeux de données) relève d'une revue séparée.
```

## Lot report template

After the lot is written in drafts, before any other lot:

```markdown
# Lot <n> : <objet>, écrit en brouillon

Rien n'est publié : la version publiée du portail et des pages est inchangée (vérifiée avant et après). <n> constats corrigés en brouillon, <n> laissés au client, <n> à faire à la publication, <n> impossibles.

| Constat | État | Où |
| --- | --- | --- |
| 1. <titre> | corrigé en brouillon | configuration du portail |
| 4. <titre> | corrigé en brouillon | page « <titre de la page> » |
| 5. <titre> | écrit, rendu non vérifiable : <pourquoi> | page « <titre de la page> » |
| 6. <titre> | impossible en brouillon, à faire à la publication : <l'étape> | <réglage : groupe de pages, thématiques…> |
| 7. <titre> | à fournir par le client : <quoi> | |
| 8. <titre> | impossible : <pourquoi> | |

## Relire le brouillon

- Configuration du portail : <adresse du brouillon du portail> (connexion demandée sur cette adresse ; si la première connexion échoue, rouvrir l'adresse). Elle montre la configuration en brouillon avec les pages **publiées** : les corrections de pages n'y apparaissent pas.
- Pages : l'aperçu du brouillon dans l'écran de chaque page. Il montre la page en brouillon avec le thème **publié** du portail.
- Aucune vue ne montre ensemble les deux brouillons : le rendu final se vérifie après les deux publications.

## Publier

- Configuration du portail : <site>/data-fair/portals/<id>, « Valider le brouillon ».
- Pages : onglet Publication de chaque page modifiée.
- À faire au moment de publier : <les réglages sans brouillon, constat par constat>.

<Si un lot précédent n'est pas publié :> Le brouillon de configuration du portail contient déjà les constats <numéros> du lot <n-1>. « Valider le brouillon » les publiera avec ceux de ce lot : il n'y a pas de publication partielle, et les séparer demande de réécrire le brouillon. Mieux vaut publier lot par lot.

Lot suivant proposé : lot <n+1>, <objet>. Rien ne sera écrit avant votre accord.
```
