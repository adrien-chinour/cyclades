import type { Cost } from "../data/balance.ts";
import { BUILDINGS, type BuildingKind } from "../data/city.ts";
import { UNIQUE_IDS } from "../data/unique.ts";
import { STAGES } from "../data/wonder.ts";
import { colonyCount } from "./economy.ts";
import type { GameState } from "./state.ts";

export interface Goal {
  text: string;
  /** Why it matters, or how to do it. */
  hint: string;
  now: (s: GameState) => number;
  target: number;
  reward: Cost;
  /** Where to go: a building, or one of the other screens. */
  where: BuildingKind | "research" | "archipelago" | "army" | "mist" | "plot" | "visitor" | "wonder";
}

const THE: Partial<Record<BuildingKind, string>> = {
  warehouse: "l’entrepôt",
  winepress: "le pressoir",
  tavern: "la taverne",
  market: "l’agora",
  academy: "l’académie",
  harbor: "le port",
  barracks: "la caserne",
  shipyard: "le chantier naval",
};
const level = (kind: BuildingKind, target: number, hint: string, reward: Cost): Goal => ({
  text: target === 1 ? `Construire ${THE[kind]}` : `${BUILDINGS[kind].name} au niveau ${target}`,
  hint,
  now: (s) => s.levels[kind],
  target,
  reward,
  where: kind,
});
const total = (record: Record<string, number>): number => Object.values(record).reduce((a, b) => a + b, 0);

/** Where the objectives of version 3 (colonies and war) were inserted, for older saves. */
export const WAR_GOALS = { at: 15, count: 5 };

/** Objectives inserted since, in order: the save version that brought them, and where. */
export const NEW_GOALS = [
  { v: 4, at: 23, count: 1 },
  { v: 5, at: 13, count: 1 },
  { v: 6, at: 25, count: 1 },
  { v: 7, at: 14, count: 1 },
] as const;

/** One objective at a time: the first ones teach the game, the last ones give it a direction. */
export const GOALS: readonly Goal[] = [
  level("warehouse", 1, "Tes réserves débordent vite : agrandis-les.", { wood: 60 }),
  level("winepress", 1, "Le vin rendra tes habitants heureux.", { wood: 60 }),
  {
    text: "Affecter 6 vignerons",
    hint: "Choisis le pressoir et déplace le curseur.",
    now: (s) => s.workers.wine,
    target: 6,
    reward: { wine: 60 },
    where: "winepress",
  },
  level("tavern", 1, "Elle sert le vin et fait monter le bonheur.", { wood: 80 }),
  level("palace", 2, "Il limite le niveau de tous les autres bâtiments.", { wood: 100, gold: 40 }),
  level("market", 1, "Chaque habitant sans travail rapporte plus d’or.", { gold: 60 }),
  level("academy", 1, "Tes savants y feront des découvertes.", { science: 30 }),
  {
    text: "Faire une première découverte",
    hint: "Affecte des savants, puis ouvre la recherche.",
    now: (s) => total(s.research),
    target: 1,
    reward: { wood: 150, gold: 40 },
    where: "research",
  },
  level("harbor", 1, "La mer s’ouvre : un navire t’attend.", { wood: 120 }),
  {
    text: "Terminer un premier voyage",
    hint: "Dans l’archipel, échange du vin ou du bois.",
    now: (s) => total(s.trips),
    target: 1,
    reward: { gold: 80 },
    where: "archipelago",
  },
  {
    text: "Atteindre 60 habitants",
    hint: "Améliore le palais, puis garde le bonheur au-dessus de 50.",
    now: (s) => s.population,
    target: 60,
    reward: { wood: 200, wine: 80 },
    where: "palace",
  },
  level("harbor", 2, "Naxos et son marbre deviennent accessibles.", { marble: 40 }),
  level("palace", 5, "Il faut du marbre, à chercher à Naxos.", { gold: 200, crystal: 20 }),
  {
    text: "Choisir un dieu protecteur",
    hint: "Construis le temple, puis choisis qui la cité honore.",
    now: (s) => (s.god ? 1 : 0),
    target: 1,
    reward: { marble: 40, wine: 200 },
    where: "temple",
  },
  {
    text: "Recevoir un visiteur",
    hint: "Une voile pourpre entrera bientôt dans la baie. Elle attendra ta réponse.",
    now: (s) => s.visits - (s.visitor ? 1 : 0),
    target: 1,
    reward: { crystal: 40, wood: 600 },
    where: "visitor",
  },
  level("temple", 3, "Le temple rend heureux sans dépenser de vin.", { wine: 300, sulphur: 30 }),
  {
    text: "Terminer 10 voyages",
    hint: "Chaque voyage améliore les prix de l’île.",
    now: (s) => total(s.trips),
    target: 10,
    reward: { marble: 120, crystal: 60 },
    where: "archipelago",
  },
  {
    text: "Fonder une colonie",
    hint: "Une île accepte tes colons après trois voyages.",
    now: colonyCount,
    target: 1,
    reward: { wood: 1500, gold: 400 },
    where: "archipelago",
  },
  level("barracks", 1, "Des pirates rôdent : il te faut des soldats.", { gold: 200 }),
  {
    text: "Réunir 10 hoplites",
    hint: "Ils se forment depuis l’écran Armée.",
    now: (s) => s.army.hoplite + (s.expedition?.army.hoplite ?? 0),
    target: 10,
    reward: { sulphur: 80, gold: 200 },
    where: "army",
  },
  level("shipyard", 1, "Les trières défendent la baie et portent tes soldats.", { sulphur: 80, wood: 800 }),
  {
    text: "Prendre un repaire de pirates",
    hint: "Ajoute quelques archers à tes hoplites. Une trière porte huit soldats.",
    now: (s) => s.lair - 1,
    target: 1,
    reward: { crystal: 80, marble: 80 },
    where: "army",
  },
  {
    text: "Faire 6 découvertes",
    hint: "Une académie plus haute accueille plus de savants.",
    now: (s) => total(s.research),
    target: 6,
    reward: { crystal: 120, gold: 500 },
    where: "research",
  },
  {
    text: "Atteindre 200 habitants",
    hint: "Palais, taverne et temple avancent ensemble.",
    now: (s) => s.population,
    target: 200,
    reward: { wood: 4000, wine: 1500 },
    where: "palace",
  },
  level("palace", 10, "Une vraie cité, visible de toute la mer.", { gold: 5000, marble: 800 }),
  {
    text: "Rapporter une relique",
    hint: "Un navire peut maintenant entrer dans la brume, au nord-est de la carte.",
    now: (s) => s.relics.length,
    target: 1,
    reward: { crystal: 600, science: 2000 },
    where: "mist",
  },
  {
    text: "Élever un bâtiment unique",
    hint: "Trois terrains, six bâtiments : tu ne pourras pas tout avoir.",
    now: (s) => Math.max(...UNIQUE_IDS.map((k) => s.levels[k])),
    target: 1,
    reward: { wood: 8000, marble: 600 },
    where: "plot",
  },
  {
    text: "Faire 12 découvertes",
    hint: "Kéa vend aussi son savoir.",
    now: (s) => total(s.research),
    target: 12,
    reward: { crystal: 1500, sulphur: 1000 },
    where: "research",
  },
  {
    text: "Prendre 8 repaires de pirates",
    hint: "Regarde qui t’attend avant de choisir tes soldats.",
    now: (s) => s.lair - 1,
    target: 8,
    reward: { gold: 8000, sulphur: 1500 },
    where: "army",
  },
  {
    text: "Gouverner 4 colonies",
    hint: "Le palais fixe leur nombre et limite la corruption.",
    now: colonyCount,
    target: 4,
    reward: { wood: 60_000, wine: 20_000 },
    where: "archipelago",
  },
  level("palace", 15, "Le sommet : ta cité domine les Cyclades.", { gold: 50_000 }),
  {
    text: "Poser le socle du Colosse",
    hint: "Sur le rocher de la baie. Apporte les biens petit à petit.",
    now: (s) => s.wonder.stage,
    target: 1,
    reward: { sulphur: 60_000, wine: 60_000 },
    where: "wonder",
  },
  {
    text: "Achever le Colosse",
    hint: "Cinq étapes, et la mer entière pour témoin.",
    now: (s) => s.wonder.stage,
    target: STAGES.length,
    reward: { science: 100_000 },
    where: "wonder",
  },
  {
    text: "Fonder une nouvelle cité",
    hint: "Le Colosse veille ici. Une autre île attend tes navires.",
    now: (s) => s.lineage.length,
    target: 1,
    reward: { gold: 100_000 },
    where: "wonder",
  },
];
