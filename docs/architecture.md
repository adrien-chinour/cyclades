# Cyclades — architecture technique

## Découpage

```
src/
  core/      maths, générateur aléatoire à graine
  data/      contenu typé : bâtiments, emplacements, rues (city.ts), chiffres du jeu (balance.ts), relief (relief.ts),
             recherches (research.ts), îles et échanges (archipelago.ts)
  game/      simulation : état, économie, avance du temps, commandes, objectifs (goals.ts), joueur automatique (bot.ts)
  save/      sauvegarde locale versionnée et migrations
  render/    Three.js : kit de construction, bâtiments, terrain, mer, végétation, vie, lumière, vue et caméra
  ui/        interface Preact et styles
  main.tsx   assemblage, entrées, boucle d'affichage
scripts/essai/   captures et parcours joué dans un vrai navigateur (Playwright, Chrome de la machine)
scripts/equilibrage.ts   parties entières jouées par le joueur automatique
```

Dépendances : `core` ne dépend de rien, `data` de `core`, `game` de `core` et `data`. `render` et `ui` lisent l'état et ne
le modifient que par des commandes.

## Simulation

- `advance(state, now)` (`game/advance.ts`) est pure et saute d'événement en événement : fin de chantier, habitant gagné
  ou perdu, réserve de vin ou d'or vide, retour de navire. Entre deux événements, tout évolue en ligne droite.
- L'état n'est réécrit qu'aux événements et aux commandes : `at` date ces valeurs, `stockAt` lit une réserve à un instant
  donné. Une longue absence et mille petits pas donnent donc le même état, au bit près ; un test le vérifie.
- Une règle qui change un débit doit créer un événement, sinon cette égalité se perd.
- Les commandes (`game/commands.ts`) rendent un nouvel état, inchangé quand elles sont refusées ; `offer` donne le prix,
  la durée et la raison du refus.

## Sauvegarde

`localStorage`, clé `cyclades.save`, document `{ v, savedAt, state }`. Écrite après chaque commande, toutes les dix
secondes et quand la page est masquée. Une sauvegarde illisible ou plus récente que le jeu est mise de côté sous
`cyclades.save.illisible.<date>`, jamais effacée. Une horloge qui a reculé décale la partie au lieu de la geler. Un second
onglet suit les écritures du premier.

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
