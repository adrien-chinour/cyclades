# Cyclades — direction artistique

Statut : **proposition à valider** sur la maquette de l'étape 1.

## Intention

Une maquette posée sur la mer : volumes simples à facettes, couleurs franches, lumière de Méditerranée. On doit
reconnaître chaque bâtiment à sa silhouette, sans lire son nom. Tout est construit par le code.

## Palette

La source est `C` dans `src/render/kit.ts`.

| Rôle | Couleur |
|---|---|
| Murs chaulés | `#f6f0e4`, ombre `#e6dcc9` |
| Marbre des édifices nobles | `#f1ece2` |
| Tuiles | `#c8643c`, `#a94c2e` |
| Bleu égéen : portes, volets, coupole, frises | `#2467a8` |
| Pourpre : pouvoir et armée | `#a8323a` |
| Or : sacré et savoir | `#e3ae3c` |
| Bougainvillier, en touche rare | `#c93f83` |

Le blanc domine, le bleu ponctue, la tuile réchauffe.

## Silhouettes

- **Habitations** : cubes blancs, terrasses et escaliers ; deux sur cinq ont un toit de tuiles.
- **Temple** : colonnade, fronton, sur l'acropole. C'est le point haut de la cité.
- **Académie** : seule coupole bleue.
- **Palais** : symétrique, colonnes et tour ; **entrepôt** : granges accolées ; **caserne** : cour fortifiée.
- **Scierie, pressoir, chantier naval** : on voit la matière travaillée (rondins, cuves, coque en construction).
- Trois paliers par bâtiment : le volume grandit et s'enrichit, la silhouette reste la même.
- **Emplacement libre** : terrain aplani, pierres de bornage et panneau.

## Lumière

Quatre heures : matin (par défaut), midi, couchant, nuit. La nuit, fenêtres et braseros éclairent la cité. Une seule
lumière porte des ombres.

## Vie

Passants, navires, barques, mouettes, moulins : mouvements lents. Le réglage système « réduire les animations » les fige.

## Interface

- Titres en GFS Didot, didone de la Greek Font Society ; texte en Commissioner.
- Panneaux couleur chaux, opaques, liseré de tuile ; sélection en bleu égéen. La cité reste visible.
- Cibles tactiles d'au moins 40 px.
