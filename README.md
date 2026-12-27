# Cyclades

Jeu de gestion d'îles en solo, dans le navigateur, en 3D : on fonde une cité côtière, on équilibre population, bonheur
et ressources, puis on s'étend dans l'archipel. Le jeu avance en temps réel, même fermé.

**État** : première version jouable, une cité. Bois, vin, or et science, huit bâtiments sur quinze niveaux, habitants à
affecter, bonheur, file de chantiers, progression jeu fermé, sauvegarde dans le navigateur. Étapes suivantes :
[docs/feuille-de-route.md](docs/feuille-de-route.md).

## Lancer

```sh
vp install
vp dev          # jeu en développement
vp run qa       # format, lint, types, tests
vp build        # version statique dans dist/
```

Souris : glisser pour se déplacer, molette pour zoomer, clic droit pour tourner, clic sur un bâtiment pour le choisir.
Tactile : un doigt pour se déplacer, deux pour zoomer et tourner.

## Captures

`vp preview --port <port> --strictPort`, puis `ESSAI_URL=http://127.0.0.1:<port>/ node scripts/essai/style.ts [scène…]`.
Le rendu logiciel est lent : pas plus de deux ou trois processus à la fois.
`scripts/essai/interactions.ts` joue les premières minutes et vérifie le retour après absence.

## Équilibrage

`node scripts/equilibrage.ts [minutes entre deux visites…]` joue 14 jours et affiche le rythme de progression.

## Documents

- [Game design](docs/game-design.md) : règles du jeu.
- [Direction artistique](docs/direction-artistique.md) : palette, volumes, lumière, interface.
- [Architecture](docs/architecture.md) : découpage du code et simulation.
- [Feuille de route](docs/feuille-de-route.md) : étapes.
