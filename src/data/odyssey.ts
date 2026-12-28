import type { Cost, Resource } from "./balance.ts";
import type { Perks } from "./research.ts";

/** Odysseys: one ship sails into the mist, stop after stop, for as long as the player dares. */

/** Palace level that opens the mist. */
export const ODYSSEY_FROM = 10;
/** Beyond this stop the sea ends: the ship can only come home. */
export const LAST_STOP = 7;
/** Relics shown in the city at once: only those act. */
export const PEDESTALS = 3;
/** Share of the cargo a storm takes. */
export const STORM_SHARE = 0.5;

export type Heading = "calm" | "wild";

export interface HeadingInfo {
  name: string;
  /** Chance of a storm on the way, before the distance. */
  danger: number;
  /** Richness of the stop. */
  worth: number;
  /** Chance of a relic. */
  relic: number;
}

export const HEADINGS: Record<Heading, HeadingInfo> = {
  calm: { name: "Longer les côtes", danger: 0.08, worth: 1, relic: 0.12 },
  wild: { name: "Fendre la brume", danger: 0.26, worth: 1.9, relic: 0.34 },
};
/** Each stop makes the next leg riskier. */
export const DANGER_PER_STOP = 0.03;

/** Minutes to reach stop `n` (from 1), then to come home from it. */
export const legMinutes = (n: number): number => 10 + 10 * n;
export const homeMinutes = (n: number): number => 10 + 8 * n;

/** Worth of the goods found at stop `n`, for a hold of `hold`. */
export const stopWorth = (n: number, hold: number): number => hold * 1.2 * (1 + 0.45 * (n - 1));

export const provisions = (hold: number): Cost => ({ wine: Math.round(hold * 0.5), gold: Math.round(hold * 0.15) });

export interface Stop {
  name: string;
  text: string;
  /** What is found there. */
  goods: readonly Resource[];
}

/** Thirteen stops: a prime number, so that a voyage never sees one twice. */
export const STOPS: readonly Stop[] = [
  {
    name: "L’île aux cyclopes",
    text: "Des blocs grands comme des maisons, et personne pour les garder.",
    goods: ["marble"],
  },
  {
    name: "Le jardin des nymphes",
    text: "Des treilles sans maître courent jusqu’à la plage.",
    goods: ["wine", "crystal"],
  },
  { name: "La forge éteinte", text: "Sous la cendre, le soufre et l’or attendent.", goods: ["sulphur", "gold"] },
  { name: "Le phare noyé", text: "Sa lentille brille encore à deux brasses de fond.", goods: ["crystal"] },
  {
    name: "Le port des oubliés",
    text: "Une ville vide. Les entrepôts, eux, ne le sont pas.",
    goods: ["wood", "wine", "gold"],
  },
  {
    name: "La bibliothèque des vents",
    text: "Des rouleaux par milliers, secs comme au premier jour.",
    goods: ["science"],
  },
  {
    name: "L’archipel qui dérive",
    text: "Des îles de bois flotté. Il suffit de se servir.",
    goods: ["wood", "wood", "marble"],
  },
  { name: "La table des géants", text: "Un banquet abandonné, vaisselle d’or comprise.", goods: ["gold", "wine"] },
  {
    name: "Les falaises qui chantent",
    text: "L’équipage se bouche les oreilles et charge en silence.",
    goods: ["crystal", "gold"],
  },
  {
    name: "L’épave aux cent rames",
    text: "Sa cargaison est intacte. Son équipage a disparu.",
    goods: ["wood", "sulphur"],
  },
  { name: "Le temple sans dieu", text: "Personne ne se souvient de qui on y priait.", goods: ["marble", "gold"] },
  {
    name: "La baie de verre",
    text: "La foudre a frappé le sable jusqu’à le rendre clair.",
    goods: ["crystal", "sulphur"],
  },
  {
    name: "L’ermite des récifs",
    text: "En échange de nouvelles, il raconte tout ce qu’il sait.",
    goods: ["science", "wine"],
  },
];

export type RelicId =
  | "oar"
  | "amber"
  | "axe"
  | "cup"
  | "scales"
  | "tablet"
  | "helmet"
  | "astrolabe"
  | "anchor"
  | "thread"
  | "square"
  | "trident";

export interface Relic {
  name: string;
  effect: string;
  perks: Partial<Perks>;
}

export const RELICS: Record<RelicId, Relic> = {
  oar: { name: "Rame du vieux héros", effect: "Voyages 10 % plus courts", perks: { sailTime: -0.1 } },
  amber: { name: "Miel d’ambre", effect: "Bonheur +8", perks: { mood: 8 } },
  axe: { name: "Hache à deux lames", effect: "Bois +12 %", perks: { wood: 0.12 } },
  cup: { name: "Coupe sans fond", effect: "Vin +15 %", perks: { wine: 0.15 } },
  scales: { name: "Balance du roi", effect: "Or +15 %", perks: { gold: 0.15 } },
  tablet: { name: "Tablette muette", effect: "Science +15 %", perks: { science: 0.15 } },
  helmet: { name: "Casque ailé", effect: "Force de l’armée +10 %", perks: { power: 0.1 } },
  astrolabe: { name: "Cercle des étoiles", effect: "Tempêtes 30 % moins fréquentes", perks: { danger: -0.3 } },
  anchor: { name: "Ancre de pierre", effect: "Cales +20 %", perks: { hold: 0.2 } },
  thread: { name: "Fil d’or", effect: "Chantiers 8 % plus courts", perks: { buildTime: -0.08 } },
  square: { name: "Équerre d’ivoire", effect: "Constructions 5 % moins chères", perks: { cost: -0.05 } },
  trident: { name: "Trident brisé", effect: "Échanges 10 % plus avantageux", perks: { price: 0.1 } },
};
export const RELIC_IDS = Object.keys(RELICS) as RelicId[];
