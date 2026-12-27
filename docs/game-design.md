# Cyclades — document de game design

Statut : **en vigueur** pour la première version jouable (étape 2). Les chiffres vivent dans `src/data/balance.ts` et
se règlent avec `node scripts/equilibrage.ts`, qui joue des parties entières.

## Vision

Une cité côtière antique que l'on regarde vivre et grandir. Le joueur revient plusieurs fois par jour, quelques minutes :
il répartit ses habitants, lance une construction, puis laisse le temps faire. Jeu détente, solo, sans achat ni
pression : une absence ne détruit jamais rien.

## Boucle

1. Répartir les habitants entre bois, vin, science et or.
2. Dépenser les ressources pour construire ou améliorer.
3. Le confort attire des habitants, qui produisent davantage mais demandent plus de vin et de logements.
4. Les stocks se remplissent, une nouvelle amélioration devient possible ; plus tard, la cité s'étend outre-mer.

## Temps

- Temps réel. Une amélioration dure de 20 secondes (premiers niveaux) à quelques heures (derniers niveaux).
- Hors ligne, tout continue : production, population, file de construction.
- L'entrepôt borne les stocks : une très longue absence remplit les réserves, sans excès.

## Ressources

| Ressource | Source | Sert à |
|---|---|---|
| Bois | forêt de l'île | toutes les constructions |
| Vin | coteaux | taverne (bonheur) |
| Marbre | Naxos | palais et temple, à partir du niveau 5 |
| Cristal | Théra | académie, à partir du niveau 5 |
| Soufre | Milos | pressoir, à partir du niveau 5 ; armée (étape 5) |
| Or | habitants sans travail | temple, académie, gages des savants, commerce |
| Science | savants de l'académie | recherches |

Une île ne porte qu'une ressource de luxe : l'expansion et le commerce viennent de là. L'île de départ a le vin.

## Population et bonheur

- Le palais fixe le nombre maximal d'habitants : 40 au niveau 1, 116 au niveau 5, 396 au niveau 10, 762 au niveau 15.
- Bonheur = 60 + 8 par niveau de taverne servie + 4 par niveau de temple − 1 pour 4 habitants. Affiché de 0 à 100.
- La cité grandit tant qu'un habitant de plus la laisse à 50 ou au-dessus, et se vide lentement en dessous de 50. Plus
  l'écart est grand, plus le mouvement est rapide. Jamais moins de 20 habitants.
- Les nouveaux habitants arrivent sans travail et paient l'impôt : 10 or par heure, plus le bonus de l'agora. C'est au
  joueur de les affecter.
- Réserve de vin vide : la taverne sert ce que le pressoir produit, et le bonheur baisse au prorata. Même règle pour
  l'or et les savants (10 or par heure chacun).
- Quand des habitants partent et que plus personne n'est libre, les savants quittent leur poste d'abord, les bûcherons
  en dernier.

## Bâtiments

Onze bâtiments, chacun sur son emplacement fixe ; trois emplacements restent libres pour la suite. Un chantier à la
fois, deux autres en file. Un chantier se paie au départ ; l'annuler rend tout et retire
les niveaux suivants du même bâtiment.

Une partie commence avec un palais et une scierie de niveau 1, 24 habitants, 250 de bois et 50 d'or. Niveau maximal :
15. Aucun bâtiment ne dépasse le niveau du palais.

| Bâtiment | Effet | Étape |
|---|---|---|
| Palais | population maximale, plafond de niveau des autres bâtiments | 2 |
| Entrepôt | capacité des stocks | 2 |
| Scierie | rendement et postes du bois | 2 |
| Pressoir | rendement et postes du vin | 2 |
| Taverne | bonheur contre du vin | 2 |
| Agora | or par habitant libre | 2 |
| Temple | bonheur sans vin | 2 |
| Académie | postes de savants | 2 |
| Port | navires marchands : un, puis un de plus tous les trois niveaux ; cale | 4 |
| Chantier naval | flotte | 5 |
| Caserne | hoplites | 5 |

Coût d'un niveau : `base × 1,75^(niveau − 1)`, avec du vin à partir du niveau 3 pour les édifices nobles ; durée : `20 s × 1,6^(niveau − 1)`, plafonnée à 6 heures.

L'aspect change en trois paliers : I (niveaux 1 à 4), II (5 à 9), III (10 et plus).

## Recherche

Quatre branches (économie, vie de la cité, savoir, navigation) de quatre découvertes chacune, apprises dans l'ordre et
payées en science : 40, 300, 1 800 puis 9 000. Chaque découverte s'ajoute aux autres : production, logement, bonheur,
prix et durée des chantiers, places dans la file, vitesse, cale et nombre de navires. Liste : `src/data/research.ts`.

## Archipel

- Six îles, chacune vend un seul bien et en accepte deux : Syros (bois), Délos (or), Naxos (marbre), Milos (soufre),
  Théra (cristal), Kéa (science). Plus l'île est loin, plus le port doit être grand et le voyage long (3 à 40 minutes).
- Un navire paie au départ et rapporte au retour, même jeu fermé. Il ne se perd jamais.
- Une cargaison, une récompense ou un remboursement peut dépasser l'entrepôt : rien n'est perdu, la production attend.
- Prix : 80 % de la valeur pour une île inconnue, 2 points de plus par voyage terminé, 30 au plus.

## Objectifs

Vingt objectifs, un seul affiché à la fois (`src/game/goals.ts`). Les premiers apprennent le jeu, les suivants donnent
une direction jusqu'au palais 15. Chacun donne une récompense à récupérer.

## Extension (à venir)

- Colonies sur les autres îles, avec une corruption que le palais compense.
- Raids et batailles se résolvent seuls, avec un rapport. Une défaite coûte des ressources, jamais un bâtiment.

## Rythme mesuré

Joueur automatique, une visite par minute : première découverte et premier voyage en 15 minutes, palais 4 en
31 minutes, 10 en 7 heures, 15 en 2,2 jours. Trois visites par jour : palais 4 en 3 jours, 12 en 11 jours, 14 en
14 jours ; la file de chantiers est alors ce qui limite, et la recherche l'allonge.

## À valider en jouant

1. L'intérêt de Syros et de Kéa, que le joueur automatique n'utilise jamais.
2. La taille de la file pour un joueur qui vient peu.
