# Cyclades — direction artistique

Statut : **validée** par l'utilisateur le 2026-12-27 sur la maquette de l'étape 1.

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
- **Emplacement libre** : terrain aplani, pierres de bornage et panneau. **Chantier** : échafaudage ouvert sur l'avant.

## Lumière

Quatre heures : matin, midi, couchant, nuit. Elles suivent l'heure réelle, sauf choix du joueur dans le menu. La nuit, fenêtres et braseros éclairent la cité. Une seule
lumière porte des ombres.

## Vie

Passants, navires, barques, mouettes, moulins : mouvements lents. Le réglage système « réduire les animations » les fige.

## Interface

Choix de l'utilisateur du 2026-12-27 : les **objets de la cité**. L'interface semble fabriquée dans le même monde que la
maquette, en marbre et en bois peint. Aucune image : les matières sont peintes au chargement (`ui/materials.ts`), les
icônes et les vues de bâtiments sont des rendus 3D des modèles du jeu (`render/portraits.ts`).

| Objet | Rôle |
|---|---|
| Frise de marbre, méandre bleu et denticules | barre du haut ; chaque ressource dans une niche creusée |
| Stèle de marbre sous un linteau de bois bleu | bâtiment choisi : sa vue 3D, son prochain aspect, l'amélioration |
| Médaillon de bronze et écriteau de bois brut | chantier ; le bord doré se remplit avec l'avancement |
| Planche de bois rouge | action principale, une seule par panneau |
| Planche de bois brut | action secondaire |
| Tablette au-dessus d'un bâtiment | niveau ; verte si l'amélioration est possible, bronze pendant le chantier |
| Écriteau vert suspendu | fin de chantier, avec pluie de pétales et arpège de lyre |

- Relief : ce qui se presse est en saillie et s'enfonce ; ce qui se lit, ou ne peut pas être pressé, est creusé.
- Dépenser fait voler les ressources de la frise au bâtiment ; annuler les fait revenir.
- Sons synthétisés (`ui/sound.ts`), coupables dans le menu.
- Titres en GFS Didot, didone de la Greek Font Society ; texte en Commissioner.
- Cibles tactiles d'au moins 40 px dans les panneaux. « Réduire les animations » supprime envols et balancements.
