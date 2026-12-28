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

## Livrer

- Chaque PR et chaque push sur `main` passent le workflow `ci` : `vp run qa`, `vp build`, build de l'image Docker de
  production, lint du Dockerfile et des workflows.
- La production, <https://cyclades.chinour.fr>, se déploie à la publication d'une release GitHub (workflow `deploy`),
  jamais au push et sans PR de version : la release porte la version. Son tag `vX.Y.Z` (plus récent que la dernière
  entrée numérotée du journal des versions), sa date et son nom (`X.Y.Z · <titre>`) deviennent les variables de build
  `GAME_VERSION`, `GAME_RELEASE_DATE` et `GAME_RELEASE_TITLE` de l'application Coolify. Le build (`scripts/release.ts`)
  les inscrit dans le jeu, dont le menu montre la section `## À venir` de `CHANGELOG.md` sous ce numéro. Son commit doit
  être la tête de `main`. Le workflow lance ensuite le déploiement Coolify, attend que le site serve la version, puis
  vérifie la santé et l'API de sauvegarde :

  ```sh
  gh release create vX.Y.Z --target main --title "X.Y.Z · <titre>" --notes "<lignes de « À venir »>"
  ```

- Hors release (`vp dev`, `vp build`, CI), la version vaut `dev`.
- Secrets de l'environnement GitHub `production` (ouvert aux seuls tags `v*`) : `COOLIFY_URL` et `COOLIFY_TOKEN`, jeton
  d'API Coolify aux permissions « write » (variables de build) et « deploy ».
- Si le workflow échoue : `gh run view <run> --log-failed`. Un build raté laisse l'ancien conteneur en service. Secours,
  sans Actions : `coolify deploy uuid w5r4u8wlp3acbu9kru897ktl` (CLI Coolify), qui construit la tête de `main`.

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
