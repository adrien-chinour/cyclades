# Cyclades — document de game design

Statut : **en vigueur**. Les chiffres vivent dans `src/data/balance.ts` et
se règlent avec `node scripts/equilibrage.ts`, qui joue des parties entières.

## Vision

Une cité côtière antique que l'on regarde vivre et grandir. Le joueur revient plusieurs fois par jour, quelques minutes :
il répartit ses habitants, lance une construction, puis laisse le temps faire. Jeu détente, solo, sans achat ni
pression : une absence ne détruit jamais un bâtiment et coûte un raid au plus.

## Boucle

1. Répartir les habitants entre bois, vin, science et or.
2. Dépenser les ressources pour construire ou améliorer.
3. Le confort attire des habitants, qui produisent davantage mais demandent plus de vin et de logements.
4. Les stocks se remplissent, une nouvelle amélioration devient possible ; la cité s'étend outre-mer et se défend.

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
| Soufre | Milos | pressoir, à partir du niveau 5 ; caserne, chantier naval, archers et trières |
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

Onze bâtiments, chacun sur son emplacement fixe, et trois terrains pour les bâtiments uniques. Un chantier à la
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
| Chantier naval | trières : deux par niveau | 5 |
| Caserne | soldats : dix par niveau ; défense +4 % par niveau | 5 |

Coût d'un niveau : `base × 1,75^(niveau − 1)`, avec du vin à partir du niveau 3 pour les édifices nobles ; durée : `20 s × 1,6^(niveau − 1)`, plafonnée à 6 heures.

L'aspect change en trois paliers : I (niveaux 1 à 4), II (5 à 9), III (10 et plus).

## Recherche

Cinq branches (économie, vie de la cité, savoir, navigation, art de la guerre) de quatre découvertes chacune, apprises dans l'ordre et
payées en science : 40, 300, 1 800 puis 9 000. Chaque découverte s'ajoute aux autres : production, logement, bonheur,
prix et durée des chantiers, places dans la file, vitesse, cale et nombre de navires. Liste : `src/data/research.ts`.

## Archipel

- Six îles, chacune vend un seul bien et en accepte deux : Syros (bois), Délos (or), Naxos (marbre), Milos (soufre),
  Théra (cristal), Kéa (science). Plus l'île est loin, plus le port doit être grand et le voyage long (3 à 40 minutes).
- Un navire paie au départ et rapporte au retour, même jeu fermé. Il ne se perd jamais.
- Une cargaison, une récompense ou un remboursement peut dépasser l'entrepôt : rien n'est perdu, la production attend.
- Prix : 80 % de la valeur pour une île inconnue, 2 points de plus par voyage terminé, 30 au plus.

## Objectifs

Trente-quatre objectifs, un seul affiché à la fois (`src/game/goals.ts`). Les premiers apprennent le jeu, les suivants donnent
une direction jusqu'au palais 15 et à la merveille. Chacun donne une récompense à récupérer.

## Âges et dieu protecteur

Chiffres et textes : `src/data/ages.ts`.

| Âge | Palais | S'ouvrent |
|---|---|---|
| Village | 1 à 4 | la cité, la recherche, le commerce, les colonies |
| Cité | 5 à 9 | le dieu protecteur, les visiteurs, les raids |
| Puissance | 10 à 14 | les odyssées, les bâtiments uniques |
| Légende | 15 | la merveille, puis une nouvelle cité |

- Chaque nouvel âge s'annonce une fois.
- Le temple honore un dieu parmi six, avec un avantage et une contrepartie. Le choix tient jusqu'au prochain âge : trois
  choix au plus dans la vie d'une cité. Sa statue se dresse près du temple.

## Visiteurs

Chiffres et textes : `src/data/visitors.ts`. À partir du palais 5.

- Un navire à voile pourpre jette l'ancre dans la baie avec une demande et deux ou trois réponses. Il **attend aussi
  longtemps qu'il le faut** : un seul à la fois, et le suivant ne vient que 6 à 12 heures après la réponse.
- Chaque réponse annonce ce qu'elle coûte et rapporte : biens, habitants, soldats, renom. Une au moins ne coûte rien.
  Les montants suivent le palais (une unité vaut trois dixièmes d'un entrepôt de même niveau).
- Certaines réponses ont une suite, un à trois jours plus tard. Deux d'entre elles peuvent décevoir, jamais coûter plus.
- Douze visiteurs, qui passent tous avant qu'un ne revienne, et dix suites.
- Renom : un point de bonheur par point, dix au plus.

## Bâtiments uniques

Chiffres : `src/data/unique.ts`. À partir du palais 10.

- Trois terrains libres reçoivent trois bâtiments parmi six : phare (voyages, tempêtes), théâtre (bonheur), jardins
  suspendus (habitants), oracle (science), arsenal (force, soldes), comptoir (échanges, cales).
- Cinq niveaux. Le premier vaut un niveau 10 ordinaire ; chaque niveau demande un palais d'un niveau de plus.
- Aspect en trois paliers : niveaux 1, 3 et 5.
- On peut en démolir un pour en choisir un autre ; la moitié du prix revient.

## Odyssées et reliques

Chiffres : `src/data/odyssey.ts`. À partir du palais 10.

- Un navire marchand entre dans la brume, contre des vivres (vin et or, selon sa cale). Il va d'escale en escale, sept au
  plus, et **attend les ordres** à chacune : une absence ne coûte rien.
- À chaque escale, trois choix : rentrer sans danger, longer les côtes (tempête 8 %, butin simple) ou fendre la brume
  (26 %, butin presque double, trois fois plus de reliques). Chaque escale ajoute 3 points de danger et 45 % de butin.
- Une tempête emporte la moitié des biens et l'escale ne donne rien. Jamais le navire, jamais les reliques.
- Le sort d'un voyage est fixé par son numéro et le cap choisi : fermer la page n'y change rien.
- Douze reliques. Trois au plus sont exposées sur l'agora ; seules celles-là agissent, et on les change quand on veut.
- Les bonus de toute origine s'ajoutent, avec un plancher (`src/game/perks.ts`) : rien ne devient gratuit ni immédiat.

## Merveille

Chiffres : `src/data/wonder.ts`. À partir du palais 15, sur le rocher de la baie, visible dès le début de la partie.

- Un colosse en cinq étapes : socle, jambes, torse, tête et bras, couronne et flamme.
- Chaque étape demande plus que l'entrepôt ne contient. On verse ce qu'on veut, quand on veut ; rien ne se perd. Les
  travaux commencent quand tout est là, de 4 à 20 heures.
- Toutes les ressources servent : sans colonies ni navires, le marbre, le soufre et le cristal manquent.
- Bonheur +4 par étape ; achevé, voyages 15 % plus courts et or +15 %.
- Mesuré avec le joueur automatique : 4,5 jours à une visite par heure, 7,5 à trois visites par jour.

## Nouvelle cité et lignée

Chiffres : `src/data/sites.ts`. Une fois la merveille achevée, quand le joueur le veut.

- Il choisit une autre île : Paros (marbre sur place, bois −15 %), Sérifos (soufre, vin −15 %) ou Amorgos (cristal,
  habitants −8 %). Relief, couleurs et végétation changent ; la baie et les emplacements restent les mêmes. Le gisement
  grandit avec le palais et vaut, à la fin, une colonie au dernier niveau.
- La cité repart d'un palais 1, avec une dot. Elle garde ses reliques, son renom et ses héritages.
- L'ancienne cité reste sur la carte et envoie un tribut continu de bois, de vin et d'or, à l'échelle du palais actuel.
- À chaque départ, un héritage au choix : science, chantiers, marine ou familles. Ils s'ajoutent d'une cité à l'autre.
- La lignée se lit au palais ; la carte montre les trois dernières cités.

## Colonies

Chiffres : `src/data/colonies.ts`.

- Une île accepte une colonie après trois voyages. Trente habitants sans travail partent la fonder ; elle livre ensuite
  le bien de l'île en continu, sans navire, et s'améliore jusqu'au niveau 10.
- Le palais fixe leur nombre : une au niveau 4, puis une de plus tous les deux niveaux, six au plus.
- Corruption : chaque colonie retire 5 % à la production de la cité (bois, vin, or, science) ; chaque niveau de palais
  au-dessus de 4 en rend 1 %. Les colonies n'en souffrent pas.

## Guerre

Chiffres : `src/data/war.ts` (unités, raids) et `src/data/tactics.ts` (batailles).

- Hoplites, archers, cavaliers et trières (huit soldats chacune) partent des habitants sans travail et touchent une
  solde ; impayés, ils se battent jusqu'à moitié moins bien.
- Raids : à partir du palais 5, un ordre du joueur attire les pirates, qui arrivent 3 à 5 heures plus tard. Le suivant
  attend un nouvel ordre : une absence, même d'un mois, coûte un raid au plus. Un raid perdu prend 12 % du bois, du vin
  et de l'or ; un raid repoussé rapporte.
- Défense de la cité : chaque soldat compte autant, la milice et la caserne s'ajoutent. La mer d'abord, qui fixe la part
  des assaillants débarqués (30 % au moins), puis la terre. La chance joue pour 10 % et l'écran annonce l'issue.
- Repaires : quinze, de plus en plus forts, à cinq minutes de mer. L'écran Armée montre le terrain et les pirates avant
  le départ. Chacun se prend une fois et rapporte or, marbre et cristal.

### Bataille au tour par tour

Un repaire se prend sur un plateau de 7 × 7 cases, avec cinq groupes au plus. Aucun hasard : les pertes annoncées sont
exactes.

- L'hoplite bat le cavalier, le cavalier bat l'archer, l'archer bat l'hoplite : × 1,5 dans un sens, × 0,75 dans l'autre.
- Un groupe marche une fois et frappe une fois par tour. Arriver au contact d'hoplites arrête la marche. L'archer tire à
  trois cases sans riposte. Le cavalier gagne 10 % par case parcourue. Se mettre en garde retire 30 % des dégâts.
- Une colline retire 25 % des dégâts et allonge le tir d'une case ; un rocher bloque le passage.
- Trop peu de trières face à la flotte du repaire : une partie des groupes débarque au deuxième tour.
- Au bout de douze tours, l'assaut est perdu. La moitié des hommes tombés ne sont que blessés et rentrent avec les autres.
- La bataille attend les ordres, même jeu fermé, sans limite de temps. On peut la confier aux officiers, qui jouent moins
  bien qu'un joueur attentif, ou se replier.

## Rythme mesuré

Joueur automatique, une visite par minute : première découverte et premier voyage en 15 minutes, palais 4 en
31 minutes, première colonie et premier repaire en 2,3 heures, palais 10 en 9 heures, 15 en 2,8 jours. Trois visites
par jour : palais 4 en 3 jours, 8 en 7 jours, 10 en 11 jours ; la file de chantiers est alors ce qui limite, et la recherche l'allonge.

## À valider en jouant

1. L'intérêt de Syros et de Kéa, que le joueur automatique n'utilise jamais.
2. La force des raids : le joueur automatique, bien armé, ne dit pas ce que ressent un joueur qui oublie sa caserne.
3. La taille de la file pour un joueur qui vient peu.
