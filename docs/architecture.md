# Cyclades — architecture technique

## Découpage

```
src/
  core/      maths, générateur aléatoire à graine
  data/      contenu typé : bâtiments, emplacements, rues (city.ts), chiffres du jeu (balance.ts), relief (relief.ts),
             odyssées et reliques (odyssey.ts), âges et dieux (ages.ts), bâtiments uniques (unique.ts), visiteurs
             (visitors.ts), merveille (wonder.ts), îles où fonder une cité et héritages (sites.ts),
             recherches (research.ts), îles et échanges (archipelago.ts)
  game/      simulation : état, économie, avance du temps, commandes, objectifs (goals.ts), joueur automatique (bot.ts)
  save/      sauvegarde locale versionnée, migrations, sauvegarde en ligne (cloud.ts, sync.ts, protocol.ts)
  render/    Three.js : kit de construction, bâtiments, terrain, mer, végétation, vie, lumière, vue et caméra
  ui/        interface Preact et styles
  telemetry/ statistiques anonymes : catalogue des événements, envoi par le SDK Vigie
  main.tsx   assemblage, entrées, boucle d'affichage
server/      serveur Node : sert le jeu, l'API de sauvegarde (SQLite) et le relais vers Vigie
scripts/essai/   captures et parcours joué dans un vrai navigateur (Playwright, Chrome de la machine)
scripts/release.ts       version inscrite au build, depuis la release GitHub
scripts/equilibrage.ts   parties entières jouées par le joueur automatique
```

Dépendances : `core` ne dépend de rien, `data` de `core`, `game` de `core` et `data`. `render` et `ui` lisent l'état et ne
le modifient que par des commandes.

## Simulation

- `advance(state, now)` (`game/advance.ts`) est pure et saute d'événement en événement : fin de chantier, habitant gagné
  ou perdu, réserve de vin ou d'or vide, retour de navire. Entre deux événements, tout évolue en ligne droite.
- L'état n'est réécrit qu'aux événements et aux commandes : `at` date ces valeurs, `stockAt` lit une réserve à un instant
  donné. Une longue absence et mille petits pas donnent donc le même état, au bit près ; un test le vérifie.
- `perksFor` (`game/perks.ts`) additionne tous les bonus de la cité, d'où qu'ils viennent : les règles ne lisent que lui.
- Une règle qui change un débit doit créer un événement, sinon cette égalité se perd.
- Les commandes (`game/commands.ts`) rendent un nouvel état, inchangé quand elles sont refusées ; `offer` donne le prix,
  la durée et la raison du refus.

## Une île par page

Le terrain, la mer et la carte sont construits une fois, pour l'île de la partie (`useSite`, avant la vue). Quand l'île ou
la lignée change (nouvelle cité, sauvegarde venue d'un autre appareil), `main.tsx` enregistre puis recharge la page.

## Sauvegarde

`localStorage`, clé `cyclades.save`, document `{ v, savedAt, state }`. Écrite après chaque commande, toutes les dix
secondes et quand la page est masquée. Une sauvegarde illisible ou plus récente que le jeu est mise de côté sous
`cyclades.save.illisible.<date>`, jamais effacée. Une horloge qui a reculé décale la partie au lieu de la geler. Un second
onglet suit les écritures du premier.

## Sauvegarde en ligne

Reprise de Starfall : `server/` (Node 24, `node:sqlite`), sans compte. Un appareil reçoit un jeton, un code de liaison
(8 signes, dix minutes, usage unique) et un code de secours permanent. Le serveur ne garde que des empreintes des codes,
les 20 dernières versions de chaque cité et 14 copies quotidiennes de la base.

- Une cité avance seule et de la même façon partout : seuls les **ordres du joueur** sont envoyés (`CloudSync.edited`).
  Deux appareils ouverts sur la même cité restent d'accord ; un conflit suppose des ordres donnés des deux côtés sans
  connexion, et c'est le joueur qui choisit.
- La cité en ligne naît au premier ordre : un simple visiteur ne laisse rien.
- Chaque écriture nomme la version dont elle part ; une version dépassée est refusée (409). `sent` permet de reconnaître
  un envoi dont la réponse s'est perdue.
- Une cité enregistrée par un jeu plus récent n'est jamais écrasée : le joueur est invité à recharger la page.
- Le serveur de développement n'a pas d'API : le jeu utilise alors celle de production. Les essais la bloquent.

## Statistiques

Événements, erreurs et images par seconde partent vers Vigie (`code/vigie`), l'outil d'observabilité commun aux projets.

- Le navigateur envoie à `POST /api/vigie`, que notre serveur relaie avec la clé : Vigie ne voit pas l'adresse du joueur.
- Le début de visite porte le nom du site d'où vient le joueur (`referrer`), sans la page ni ses paramètres.
- Le serveur y ajoute la durée des appels à l'API et ses erreurs, reliées à la visite par l'en-tête `X-Vigie-Session`.
- « Statistiques anonymes », dans le menu, coupe tout : rien n'est enregistré ni envoyé, l'en-tête non plus.
- Un événement s'ajoute dans `src/telemetry/catalog.ts`, avec sa description.
- Variables du serveur : `VIGIE_URL` et `VIGIE_KEY`. Sans elles, le relais jette ce qu'il reçoit.
- La version envoyée est celle de la release (`dev` sans elle), écrite aussi dans `dist/release.json`.
- Au démarrage, le serveur donne à Vigie les source maps du build, rangées dans `dist-maps/` : elles ne sont jamais servies.
- Le SDK est le paquet npm `@adrien-chinour/vigie`.

## Déploiement

`Dockerfile` : construction par Vite+, puis Node sur Alpine, port 3000, santé `/api/health`, données dans le volume
`/data`. Coolify construit la tête de `main` à la publication d'une release GitHub (`.github/workflows/deploy.yml`) ; rien ne se
déploie au push. Production : <https://cyclades.chinour.fr>. Marche à suivre : `README.md`, « Livrer ».

La version vient de la release : `scripts/release.ts` lit `GAME_VERSION`, `GAME_RELEASE_DATE` et `GAME_RELEASE_TITLE` au
build et les inscrit dans le code (`__GAME_RELEASE__`, lu par `data/version.ts`) ; sans elles, elle vaut `dev`.
`data/changelog.ts` lit `CHANGELOG.md` (import `?raw`) et montre `## À venir` sous la version de la release.

## Rendu

- `render/kit.ts` : `Model` assemble des primitives colorées et les fusionne. Un bâtiment coûte un à trois appels de
  dessin, tous avec les mêmes matériaux ; les couleurs sont dans les sommets.
- `data/relief.ts` donne la hauteur théorique du sol et aplanit les emplacements. `groundProbe` lit la hauteur exacte
  des facettes affichées, pour y poser rues, maisons et passants.
- La mer porte la profondeur dans ses sommets : couleur et écume en viennent.
- `render/archipelago.ts` : seconde scène, construite à la première visite. `CityView` possède le moteur de rendu et ne
  dessine qu'une scène à la fois.
- Ombres redessinées une image sur trois ; si la machine ne suit pas, la densité de pixels baisse par paliers.
- Végétation, pavés et passants sont instanciés.
- `CityView.setCity` ne reconstruit que ce qui a changé ; `ui/plaques.ts` place les pastilles de niveau à chaque image.
- `render/portraits.ts` a son propre moteur de rendu, hors écran : chaque image est calculée une fois, puis gardée.
- `window.cyclades` expose la vue pour les captures et le débogage.

## Budget

Mesuré le 2026-12-27 sur la plus grande cité : environ 105 appels de dessin et 280 000 triangles par image, ombres
comprises. Densité de pixels bornée à 2 (1,75 sur écran tactile). Sur un portable à
carte Intel Iris Xe, en 1920 × 1080 : 60 images par seconde. La cadence sur un vrai téléphone reste à mesurer.
