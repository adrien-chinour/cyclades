# Cyclades

Jeu de gestion d'îles en solo, navigateur, 3D. Lire `README.md` puis les documents de `docs/` avant d'agir : le game
design fait foi pour les règles du jeu, l'architecture pour le code, la direction artistique pour le rendu.

## Stack

- TypeScript, Vite+ (convention `tooling-js` du workspace), Three.js pour le monde, Preact pour l'interface. Tout le
  contenu visuel est généré par le code : aucun modèle 3D ni image, sauf l'icône du jeu
  (`public/favicon*`, `app-icon*`, `apple-touch-icon.png`).
- Prose en français, code et commentaires en anglais, Conventional Commits en français (cadre du workspace).
- Serveur `server/` : Node 24, le SDK Vigie pour seule dépendance (TypeScript exécuté tel quel, `node:sqlite`), repris de Starfall.

## Règles

- La simulation (`src/core`, `src/game`) ne lit ni le DOM ni l'horloge : le temps arrive en paramètre.
- Une longue absence donne exactement le même état que le jeu resté ouvert : toute règle de jeu a un test qui le prouve.
- Le contenu (bâtiments, emplacements, recherches, coûts) vit dans `src/data` sous forme de tables typées.
- Tout changement du schéma de sauvegarde ajoute une migration ; une sauvegarde existante doit toujours se charger.
- Une règle de jeu modifiée se reporte dans `docs/game-design.md` dans la même PR.
- Une PR qui change ce que voit le joueur ajoute ses lignes sous `## À venir` de `CHANGELOG.md`, affiché dans le menu du
  jeu. La version n'est dans aucun fichier : elle vient de la release (tag `vX.Y.Z`, voir `README.md`, « Livrer »). Pas
  de PR de version.
- Ikariam inspire les mécaniques seulement : aucun nom propre, texte, visuel ni mise en page repris.
- Un changement de rendu ou d'interface se vérifie sur captures, bureau et mobile (`scripts/essai/`).
- Une PR qui touche au jeu ou à l'interface montre le résultat en tête de sa description : une animation courte s'il y a
  du mouvement ou un enchaînement, puis des captures (bureau, et mobile si l'interface change), avant/après pour une
  retouche. Images sur la branche orpheline `captures`, dossier de la branche de travail.

## Workflow agent

- **Mode** : poc.
- **Vérification** : `vp run qa`, puis `vp build` et `scripts/essai/` (`interactions.ts`, `style.ts`) pour tout changement visuel.
- **Branches** : `issue/<n>-<slug>` sur `main`, worktree dans `~/code/.worktrees/cyclades/<branche>`.
- **Fusion** : le mainteneur.
