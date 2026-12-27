import type { IslandId } from "../data/archipelago.ts";
import type { Cost, Job, Resource } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";
import type { Branch } from "../data/research.ts";

export interface Site {
  kind: BuildingKind;
  /** Level reached once built. */
  level: number;
  /** Milliseconds of work. */
  duration: number;
  /** Given back in full when the site is cancelled. */
  paid: Cost;
}

export interface Voyage {
  island: IslandId;
  leaves: number;
  returns: number;
  resource: Resource;
  amount: number;
}

/**
 * The whole game. Stocks and growth are only written down at `at`, the last time their rates changed; in between
 * they follow a straight line, read with `stockAt`. That is what makes a long absence exact.
 */
export interface GameState {
  /** Epoch milliseconds of the last change of rates. */
  at: number;
  stocks: Record<Resource, number>;
  /** Whole citizens. */
  population: number;
  /** Progress to the next arrival (up to 1) or departure (down to -1). */
  growth: number;
  workers: Record<Job, number>;
  levels: Record<BuildingKind, number>;
  /** The first site is at work, the others wait. */
  queue: Site[];
  /** When the first site ends. */
  siteEnds: number;
  /** Discoveries made in each branch. */
  research: Record<Branch, number>;
  /** Ships at sea, each with what it brings back. */
  voyages: Voyage[];
  /** Voyages completed with each island. */
  trips: Record<IslandId, number>;
  /** Objectives already rewarded. */
  goals: number;
}

export function newGame(now: number): GameState {
  return {
    at: now,
    stocks: { wood: 250, wine: 0, gold: 50, science: 0, marble: 0, crystal: 0, sulphur: 0 },
    population: 24,
    growth: 0,
    workers: { wood: 12, wine: 0, science: 0 },
    levels: {
      palace: 1,
      sawmill: 1,
      warehouse: 0,
      winepress: 0,
      tavern: 0,
      market: 0,
      temple: 0,
      academy: 0,
      harbor: 0,
      shipyard: 0,
      barracks: 0,
    },
    queue: [],
    siteEnds: 0,
    research: { economy: 0, city: 0, knowledge: 0, sea: 0 },
    voyages: [],
    trips: { syros: 0, delos: 0, naxos: 0, milos: 0, thera: 0, kea: 0 },
    goals: 0,
  };
}
