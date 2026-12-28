import type { Cost } from "./balance.ts";
import type { Slot } from "./city.ts";
import type { Perks } from "./research.ts";

/** The wonder: a colossus on a rock in the bay, raised in five stages. The last great work of a city. */

/** Palace level that opens the site. */
export const WONDER_FROM = 15;

export interface Stage {
  name: string;
  text: string;
  /** More than a warehouse holds: it is brought little by little. */
  cost: Cost;
  /** Hours of work once everything is there. */
  hours: number;
}

export const STAGES: readonly Stage[] = [
  {
    name: "Le socle",
    text: "Avant le géant, il faut un rocher qui ne bouge pas.",
    cost: { wood: 500_000, marble: 150_000 },
    hours: 4,
  },
  {
    name: "Les jambes",
    text: "On coule le bronze sur place. La nuit, la baie rougeoie.",
    cost: { marble: 250_000, sulphur: 120_000, wine: 150_000 },
    hours: 8,
  },
  {
    name: "Le torse",
    text: "Les pêcheurs s’en servent déjà pour retrouver le port.",
    cost: { sulphur: 280_000, marble: 200_000, gold: 1_000_000 },
    hours: 12,
  },
  {
    name: "La tête et les bras",
    text: "Tout le monde a un avis sur le nez.",
    cost: { wood: 900_000, crystal: 160_000, sulphur: 250_000, science: 200_000 },
    hours: 16,
  },
  {
    name: "La couronne et la flamme",
    text: "Encore un feu, le plus haut de la mer.",
    cost: { crystal: 320_000, marble: 220_000, gold: 2_000_000, wine: 400_000 },
    hours: 20,
  },
];

/** What each finished stage brings, then the whole. */
export const STAGE_PERKS: Partial<Perks> = { mood: 4 };
export const WONDER_PERKS: Partial<Perks> = { sailTime: -0.15, gold: 0.15 };

/** Its rock in the bay. Not one of the slots: the ground of the city does not change for it. */
export const WONDER_SLOT: Slot = { id: "wonder", x: 18.5, z: 20.5, y: 0.9, r: 3.8, turn: 0, kind: null };
