# Cyclades — document de game design

Statut : **proposition** pour l'étape 2. Les chiffres sont des points de départ : le script de simulation de
l'étape 2 les réglera.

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
| Marbre, cristal, soufre | autres îles (étape 4) | grands bâtiments, science, armée |
| Or | habitants sans travail | entretien des savants, commerce |
| Science | savants de l'académie | recherches (étape 3) |

Une île ne porte qu'une ressource de luxe : l'expansion et le commerce viennent de là. L'île de départ a le vin.

## Population et bonheur

- Le palais fixe le nombre maximal d'habitants : 40 au niveau 1, puis environ +35 % par niveau.
- Bonheur = 50 de base + taverne + temple − population / 2. Entre 0 et 100.
- La population tend vers son maximum quand le bonheur dépasse 50, stagne à 50, baisse lentement en dessous.
- Sans vin, le bonus de la taverne tombe : la population se tasse, elle ne s'effondre pas.

## Bâtiments

Onze bâtiments, chacun sur son emplacement fixe ; trois emplacements restent libres pour la suite. Un seul chantier à la
fois, deux autres en file.

| Bâtiment | Effet | Étape |
|---|---|---|
| Palais | population maximale, plafond de niveau des autres bâtiments | 2 |
| Entrepôt | capacité des stocks | 2 |
| Scierie | rendement et postes du bois | 2 |
| Pressoir | rendement et postes du vin | 2 |
| Taverne | bonheur contre du vin | 2 |
| Agora | or par habitant libre | 2 |
| Temple | bonheur sans vin | 2 |
| Académie | postes de savants | 2, recherches à l'étape 3 |
| Port | navires marchands | 4 |
| Chantier naval | flotte | 5 |
| Caserne | hoplites | 5 |

Coût d'un niveau : `base × 1,55^(niveau − 1)` ; durée : `20 s × 1,6^(niveau − 1)`, plafonnée à 6 heures.

L'aspect change en trois paliers : I (niveaux 1 à 4), II (5 à 9), III (10 et plus).

## Extension (étapes 4 et 5)

- Trois vues enchaînées par le zoom : cité, île, archipel.
- Chaque colonie augmente la corruption, que le palais compense.
- Raids et batailles se résolvent seuls, avec un rapport. Une défaite coûte des ressources, jamais un bâtiment.

## À valider

1. La durée maximale d'un chantier (6 heures).
2. La taille de la file (un chantier, deux en attente).
