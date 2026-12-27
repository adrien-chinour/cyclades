# Cyclades — architecture technique

## Découpage

```
src/
  core/      maths, générateur aléatoire à graine
  data/      contenu typé : bâtiments, emplacements, rues (city.ts), relief de l'île (relief.ts)
  render/    Three.js : kit de construction, bâtiments, terrain, mer, végétation, vie, lumière, vue et caméra
  ui/        interface Preact et styles
  main.tsx   assemblage, entrées, boucle d'affichage
scripts/essai/   captures dans un vrai navigateur (Playwright, Chrome de la machine)
```

À venir à l'étape 2 : `game/` (simulation) et `save/` (sauvegarde versionnée et migrations).

Dépendances : `core` ne dépend de rien, `data` de `core`, `game` de `core` et `data`. `render` et `ui` lisent l'état et ne
le modifient que par des commandes.

## Simulation (étape 2)

Une fonction pure `advance(state, now)`, sans boucle à pas fixe. Entre deux événements (fin de chantier, stock plein,
stock vide, habitant gagné), la production est constante : on saute d'un événement au suivant et on calcule les stocks
directement. Le retour après absence et le jeu ouvert passent par ce même code.

## Rendu

- `render/kit.ts` : `Model` assemble des primitives colorées et les fusionne. Un bâtiment coûte un à trois appels de
  dessin, tous avec les mêmes matériaux ; les couleurs sont dans les sommets.
- `data/relief.ts` donne la hauteur théorique du sol et aplanit les emplacements. `groundProbe` lit la hauteur exacte
  des facettes affichées, pour y poser rues, maisons et passants.
- La mer porte la profondeur dans ses sommets : couleur et écume en viennent.
- Végétation, pavés et passants sont instanciés.
- `CityView.setCity` ne reconstruit que ce qui a changé.
- `window.cyclades` expose la vue pour les captures et le débogage.

## Budget

Mesuré le 2026-12-27 sur la plus grande cité : environ 105 appels de dessin et 280 000 triangles par image, ombres
comprises. Densité de pixels bornée à 2 (1,75 sur écran tactile). La cadence sur un vrai téléphone reste à mesurer.
