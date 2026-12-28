# Proposition : un combat où l'on décide

Statut : à discuter. Rien n'est développé. Les chiffres proposés sont des points de départ, à régler au bot.

> **Démo jouable** : une variante au tour par tour, sur un plateau à cases, est à l'essai dans `/combat.html` (serveur de
> développement seulement). Si elle est retenue, elle remplace les ordres de bataille (point 2) et la scène 3D (point 3).
> Le jeu ouvert et l'absence restent d'accord, car la bataille attend les ordres du joueur.

## Ce qui ne va pas aujourd'hui

Mesuré avec le joueur simulé (`src/game/bot.ts`), règles de `src/data/war.ts` :

| Joueur simulé | Batailles | Repaires pris | Raids repoussés | Défaites |
|---|---|---|---|---|
| Une visite par heure, 8 jours | 54 | 15 sur 15 | 39 | 0 |
| Trois visites par jour, 30 jours | 96 | 14 sur 15 | 79 | 3 |

1. **Une seule bonne armée.** Pour 100 places : moitié hoplites, moitié archers donne 1 200 de force, tout hoplites 1 000, tout archers 500. L'adversaire n'y change rien.
2. **Les raids ne menacent plus.** Les derniers raids du joueur horaire opposent environ 450 à 4 300. Les trières comptent double : elles réduisent le débarquement jusqu'à 30 %, puis toute l'armée défend.
3. **Rien à faire pendant la bataille, rien à voir.** On envoie, on lit une ligne de rapport.
4. **Une fin sèche.** Après le quinzième repaire, l'armée ne sert plus qu'à repousser des raids gagnés d'avance.

## Ce que je propose

### 1. Lire l'ennemi, puis composer

Un troisième soldat, le **cavalier**, et un cycle simple :

- l'hoplite arrête le cavalier ;
- le cavalier rattrape l'archer ;
- l'archer use l'hoplite.

Avantage : force × 1,5. Désavantage : × 0,75. La règle de l'archer couvert par un hoplite disparaît.

Chaque repaire et chaque raid montre sa composition à l'avance. Rapport de force obtenu à effectif égal :

| Ennemi (hoplites / archers / cavaliers) | Bonne réponse | Armée équilibrée | Mauvaise réponse |
|---|---|---|---|
| 70 / 20 / 10 | 1,51 (archers) | 1,00 | 0,71 (cavaliers) |
| 20 / 70 / 10 | 1,41 (cavaliers) | 1,00 | 0,66 (hoplites) |
| 10 / 20 / 70 | 1,41 (hoplites) | 1,00 | 0,66 (archers) |

L'armée équilibrée reste un choix sûr : on peut ignorer le cycle, il faut alors venir plus nombreux.

### 2. Un ordre de bataille

Avant de partir, un ordre parmi trois. Il se règle aussi pour la défense, une fois pour toutes, et vaut donc en absence.

| Ordre | Effet | Quand |
|---|---|---|
| Tenir la ligne | Pertes −40 %, force −10 % | On est plus fort |
| Charger | Force +15 %, pertes +50 % | C'est serré |
| Prendre et repartir | 40 % du butin même en cas de défaite, 60 % en cas de victoire | On est plus faible |

### 3. Des batailles que l'on voit

Une scène 3D de 20 à 30 secondes, tirée du résultat déjà calculé : les trières se rencontrent, les troupes débarquent, les lignes se heurtent, un camp cède. On peut la passer, ou la revoir depuis le rapport. Le rapport dit pourquoi : « Tes archers ont usé leurs hoplites ».

La simulation ne change pas de nature : la scène raconte, elle ne décide pas.

### 4. Des raids à la bonne hauteur

- Force à terre : croissance de 1,48 par niveau au lieu de 1,35, soit environ 3 000 au niveau 11 au lieu de 1 200.
- Les trières réduisent le débarquement jusqu'à 60 %, et non plus 30 %.
- Trois sortes de raids, annoncées : pillards (bois et vin), rançon (payer évite la bataille), blocus (voyages ralentis jusqu'à ce qu'on sorte).
- La moitié des soldats perdus en défense sont des blessés, qui reviennent en quelques heures.

Le principe reste : jamais plus d'un raid par absence, jamais un bâtiment perdu. Un blocus prend fin seul au bout de deux heures.

### 5. Des adversaires qui ont un nom

Tous les cinq repaires, un **capitaine** avec une règle à lui : l'un n'a que des cavaliers, l'autre frappe d'abord en mer, le dernier double ses forces la nuit. Le battre donne une relique.

Après le quinzième repaire, un capitaine revient chaque semaine, plus fort, avec une composition différente. La lignée garde le compte des victoires.

## Ce que j'écarte

- **Diriger la bataille en direct** : l'absence et le jeu ouvert ne donneraient plus le même résultat, règle de base du projet.
- **Plus de types d'unités** : trois soldats et un navire suffisent au cycle, et tiennent sur un téléphone.
- **Perdre des bâtiments ou une colonie** : contraire au jeu calme voulu.

## Découpage

| PR | Contenu | Pourquoi dans cet ordre |
|---|---|---|
| 1 | Cavalier, compositions visibles, ordres, raids recalibrés | C'est là que naît la décision ; mesurable au bot |
| 2 | Scène de bataille et rapport expliqué | Montre ce que la PR 1 calcule |
| 3 | Capitaines et sortes de raids | Demande que les deux premières soient réglées |

Critère de réussite de la PR 1 : le joueur simulé qui compose bien gagne ses raids, celui qui envoie toujours la même armée en perd environ un sur quatre.

Sauvegarde : les armées actuelles sont gardées, avec zéro cavalier.

## À trancher

1. Le cycle à trois soldats convient-il, ou faut-il rester à deux et ne garder que les ordres ? Je recommande le cycle.
2. Des raids que l'on peut vraiment perdre, est-ce encore le jeu calme voulu ? Je recommande oui : une défaite coûte 12 % du bois, du vin et de l'or, comme aujourd'hui.
3. Commencer par les règles ou par la scène 3D ? Je recommande les règles.
