# Cyclades

Jeu de gestion d'îles en solo, dans le navigateur, en 3D : on fonde une cité côtière, on équilibre population, bonheur
et ressources, puis on s'étend dans l'archipel. Le jeu avance en temps réel, même fermé.

**État** : jouable. Neuf bâtiments sur quinze niveaux, habitants à affecter, bonheur, seize découvertes, commerce par
navires avec six îles, vingt objectifs, progression jeu fermé, sauvegarde dans le navigateur et en ligne. À venir : colonies et
conflits, voir [docs/feuille-de-route.md](docs/feuille-de-route.md).

## Lancer

```sh
vp install
vp dev          # jeu en développement
vp run qa       # format, lint, types, tests
vp build        # version statique dans dist/
```

Souris : glisser pour se déplacer, molette pour zoomer, clic droit pour tourner, clic sur un bâtiment pour le choisir.
Tactile : un doigt pour se déplacer, deux pour zoomer et tourner.

## Serveur et mise en ligne

`vp build && vp run serve` sert le jeu et la sauvegarde en ligne sur <http://127.0.0.1:3000>, base dans `data/`
(`PORT`, `DB_PATH` et `BACKUP_DIR` pour changer). `scripts/essai/sauvegarde.ts` y fait partager une cité à deux navigateurs.

Production : <https://cyclades.chinour.fr>, application Coolify `cyclades`. Déployer : `coolify deploy uuid <uuid>` (uuid par
`coolify app list`), puis vérifier `/api/health`.

## Captures

`vp preview --port <port> --strictPort`, puis `ESSAI_URL=http://127.0.0.1:<port>/ node scripts/essai/style.ts [scène…]`.
`ESSAI_ANGLE=vulkan` utilise la carte graphique ; sans elle, le rendu est lent : pas plus de deux processus à la fois.
`scripts/essai/interactions.ts` joue les premières minutes, un retour après absence, une découverte et un voyage.

## Équilibrage

`node scripts/equilibrage.ts [minutes entre deux visites…]` joue 14 jours et affiche le rythme de progression.

## Documents

- [Game design](docs/game-design.md) : règles du jeu.
- [Direction artistique](docs/direction-artistique.md) : palette, volumes, lumière, interface.
- [Architecture](docs/architecture.md) : découpage du code et simulation.
- [Feuille de route](docs/feuille-de-route.md) : étapes.
