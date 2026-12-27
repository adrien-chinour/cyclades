import type { Job, Resource } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";

export interface Site {
  kind: BuildingKind;
  /** Level reached once built. */
  level: number;
  /** Milliseconds of work. */
  duration: number;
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
}

export function newGame(now: number): GameState {
  return {
    at: now,
    stocks: { wood: 250, wine: 0, gold: 50, science: 0 },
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
  };
}
