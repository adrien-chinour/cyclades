import type { BuildingKind, Tier } from "./city.ts";

/** Every number of the economy. Rates are per hour, durations in seconds (docs/game-design.md). */

export type Resource = "wood" | "wine" | "gold" | "science" | "marble" | "crystal" | "sulphur";
export const RESOURCES: readonly Resource[] = ["wood", "wine", "gold", "science", "marble", "crystal", "sulphur"];
export type Job = "wood" | "wine" | "science";
export type Cost = Partial<Record<Resource, number>>;

export const MAX_LEVEL = 15;
/** One building site at work, two more waiting. */
export const QUEUE_SIZE = 3;
const COST_GROWTH = 1.75;
const TIME_GROWTH = 1.6;
const FIRST_BUILD = 20;
const LONGEST_BUILD = 6 * 3600;
/** Level from which a resource enters the costs: once the winepress, then the harbour, can follow. */
const COST_FROM: Partial<Record<Resource, number>> = { wine: 3, marble: 5, crystal: 5, sulphur: 5 };

interface Spec {
  cost: Cost;
  /** False: announced, but not in the game yet. */
  ready: boolean;
}

export const SPECS: Record<BuildingKind, Spec> = {
  palace: { cost: { wood: 70, wine: 12, marble: 4 }, ready: true },
  warehouse: { cost: { wood: 40 }, ready: true },
  sawmill: { cost: { wood: 45 }, ready: true },
  winepress: { cost: { wood: 50, sulphur: 2.5 }, ready: true },
  tavern: { cost: { wood: 60 }, ready: true },
  market: { cost: { wood: 55, wine: 8 }, ready: true },
  temple: { cost: { wood: 65, wine: 10, gold: 20, marble: 4 }, ready: true },
  academy: { cost: { wood: 60, wine: 10, gold: 25, crystal: 3 }, ready: true },
  harbor: { cost: { wood: 70, gold: 15 }, ready: true },
  shipyard: { cost: {}, ready: false },
  barracks: { cost: {}, ready: false },
};

/** Price of reaching `level`. */
export function costOf(kind: BuildingKind, level: number): Cost {
  const out: Cost = {};
  for (const [resource, base] of Object.entries(SPECS[kind].cost) as [Resource, number][])
    if (level >= (COST_FROM[resource] ?? 1)) out[resource] = Math.round(base * COST_GROWTH ** (level - 1));
  return out;
}

/** Seconds of work to reach `level`. */
export const buildTime = (level: number): number =>
  Math.round(Math.min(LONGEST_BUILD, FIRST_BUILD * TIME_GROWTH ** (level - 1)));

/** Largest stock of each good. Gold and science are not limited. */
export const capacity = (warehouse: number): number => Math.round(300 * 1.6 ** warehouse);

export const maxPopulation = (palace: number): number => Math.round(40 + 18 * (palace - 1) + 2.4 * (palace - 1) ** 2);
/** The city never empties below this. */
export const MIN_POPULATION = 20;

export const JOBS: Record<Job, { building: BuildingKind; perWorker: number; posts: (level: number) => number }> = {
  wood: { building: "sawmill", perWorker: 140, posts: (l) => (l ? 14 + 12 * (l - 1) : 0) },
  wine: { building: "winepress", perWorker: 40, posts: (l) => (l ? 8 + 8 * (l - 1) : 0) },
  science: { building: "academy", perWorker: 10, posts: (l) => (l ? 6 + 7 * (l - 1) : 0) },
};

/** Yield bonus of a workplace. */
export const yieldBonus = (level: number): number => 1 + 0.1 * Math.max(0, level - 1);

export const GOLD_PER_CITIZEN = 10;
export const GOLD_PER_SCHOLAR = 10;
export const marketBonus = (level: number): number => 1 + 0.15 * level;

export const tavernDemand = (level: number): number => Math.round(45 * level ** 1.5);
export const HAPPINESS = { base: 60, perTavern: 8, perTemple: 4, perCitizen: -0.25, balance: 50 };

/** Citizens gained (or lost) per hour, `gap` points away from the balanced happiness. */
export const migration = (gap: number, max: number): number =>
  (60 * (Math.min(30, Math.abs(gap)) + 5) * (0.5 + max / 80)) / 5;

export const tierOf = (level: number): Tier => (level === 0 ? 0 : level < 5 ? 1 : level < 10 ? 2 : 3);
