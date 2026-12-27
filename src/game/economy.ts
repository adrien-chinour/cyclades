import {
  capacity,
  GOLD_PER_CITIZEN,
  GOLD_PER_SCHOLAR,
  HAPPINESS,
  JOBS,
  marketBonus,
  maxPopulation,
  migration,
  MIN_POPULATION,
  tavernDemand,
  yieldBonus,
  type Job,
  type Resource,
} from "../data/balance.ts";
import type { GameState } from "./state.ts";

export const HOUR = 3_600_000;

/** What the current state produces, until the next event. Rates are per hour. */
export interface Economy {
  rates: Record<Resource, number>;
  /** Citizens without a job: they pay the taxes. */
  idle: number;
  /** Share of the tavern's demand, then of the scholars' wages, that is met (0 to 1). */
  served: number;
  paid: number;
  /** May leave 0–100; the screen clamps it. */
  happiness: number;
  /** Citizens per hour, negative when they leave. */
  migration: number;
}

export const idleCitizens = (s: GameState): number =>
  s.population - s.workers.wood - s.workers.wine - s.workers.science;

const output = (s: GameState, job: Job): number =>
  s.workers[job] * JOBS[job].perWorker * yieldBonus(s.levels[JOBS[job].building]);

/** An empty stock cannot go down: what is missing is simply not served. */
const met = (stock: number, income: number, need: number): number =>
  need === 0 || stock > 0 || income >= need ? 1 : income / need;

export function economy(s: GameState): Economy {
  const idle = idleCitizens(s);
  const wine = output(s, "wine");
  const demand = tavernDemand(s.levels.tavern);
  const served = met(s.stocks.wine, wine, demand);
  const taxes = idle * GOLD_PER_CITIZEN * marketBonus(s.levels.market);
  const wages = s.workers.science * GOLD_PER_SCHOLAR;
  const paid = met(s.stocks.gold, taxes, wages);

  const mood = (citizens: number): number =>
    HAPPINESS.base +
    HAPPINESS.perTavern * s.levels.tavern * served +
    HAPPINESS.perTemple * s.levels.temple +
    HAPPINESS.perCitizen * citizens;
  const happiness = mood(s.population);
  const max = maxPopulation(s.levels.palace);
  // The next citizen only comes if the city stays happy with them: no back and forth around the balance.
  let direction = 0;
  if (s.population < max && mood(s.population + 1) >= HAPPINESS.balance) direction = 1;
  else if (happiness < HAPPINESS.balance && s.population > MIN_POPULATION) direction = -1;

  return {
    rates: {
      wood: output(s, "wood"),
      wine: served < 1 ? 0 : wine - demand,
      gold: paid < 1 ? 0 : taxes - wages,
      science: output(s, "science") * paid,
    },
    idle,
    served: s.levels.tavern ? served : 1,
    paid,
    happiness,
    migration: direction ? direction * migration(happiness - HAPPINESS.balance, max) : 0,
  };
}

export const capOf = (s: GameState, resource: Resource): number =>
  resource === "wood" || resource === "wine" ? capacity(s.levels.warehouse) : Infinity;

/** Stock at `now`, between two events. */
export function stockAt(s: GameState, resource: Resource, now: number, e: Economy = economy(s)): number {
  const value = s.stocks[resource] + (e.rates[resource] * Math.max(0, now - s.at)) / HOUR;
  return Math.min(capOf(s, resource), Math.max(0, value));
}
