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

Passants, navires, barques, mouettes, moulins : mouvements lents. Le vent incline les arbres et fait onduler les drapeaux,
des ombres de nuages passent, les toits fument, la fontaine jaillit, des ouvriers frappent autour d'un chantier, des
dauphins traversent la baie. Sur la carte, un navire noir tourne autour du repaire et fait route vers la cité dans le
dernier quart d'heure avant un raid.

Réglage « Animations » du menu : toutes, la cité seulement, aucune. Sans choix du joueur, un appareil réglé sur « réduire
les animations » garde la vie de la cité, lente, et fige l'interface et la caméra.

## Interface

Choix de l'utilisateur du 2026-12-27 : interface **blanche en mode clair, noire en mode sombre**, selon le réglage de
l'appareil. Neutres purs et un seul accent, la terre cuite ; surfaces planes, aucune texture, la couleur vient du monde en
3D. Écartés avant : l'interface plate trop basique, les objets en marbre et bois peint, le vernis brun sombre.

| Élément | Rôle |
|---|---|
| Bloc flottant du haut | réserves, débits, habitants, bonheur ; les biens d'outre-mer apparaissent avec le port |
| Colonne de gauche | objectif en cours, puis chantiers (cité) ou navires (archipel) |
| Barre des écrans | Cité, Archipel, Armée, Recherche, Menu ; une pastille compte ce qui attend le joueur |
| Panneau de droite | bâtiment ou île : vue 3D sur fond neutre, effets, prix, action |
| Terre cuite pleine | ce qu'on peut faire maintenant : une seule action principale par panneau |
| Gris | action secondaire, ou action impossible pour l'instant |

- Icônes et vues de bâtiments : rendus 3D des modèles du jeu (`render/portraits.ts`).
- Dépenser fait voler les ressources de la barre au bâtiment ; annuler ou recevoir une récompense les fait revenir.
- Fin de chantier : annonce, pluie de pétales, arpège de lyre. Sons synthétisés (`ui/sound.ts`), coupables dans le menu.
- Titres en GFS Didot, didone de la Greek Font Society ; texte en Commissioner.
- Sur mobile, barre des écrans en bas ; un panneau ouvert masque la colonne de gauche pour laisser voir son sujet.
- Cibles tactiles d'au moins 40 px dans les panneaux. Envols, apparitions et arrivée de la caméra seulement avec
  « Toutes » les animations.

## Archipel

Deuxième scène, même style : sept îles vues de haut, chacune avec sa roche (marbre blanc à Naxos, soufre jaune à Milos,
cratère sombre à Théra). Les navires en mer suivent leur route en temps réel.
