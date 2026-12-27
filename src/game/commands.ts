import {
  buildTime,
  costOf,
  JOBS,
  MAX_LEVEL,
  QUEUE_SIZE,
  SPECS,
  type Cost,
  type Job,
  type Resource,
} from "../data/balance.ts";
import { FIRST_PRICE, FRIENDSHIP, holdSize, ISLANDS, shipCount, WORTH, type IslandId } from "../data/archipelago.ts";
import type { BuildingKind } from "../data/city.ts";
import { BRANCHES, perksOf, TECH_COST, type Branch } from "../data/research.ts";
import { clamp } from "../core/math.ts";
import { advance, settle, steer } from "./advance.ts";
import { capOf, economy, idleCitizens, stockAt } from "./economy.ts";
import { GOALS } from "./goals.ts";
import type { GameState } from "./state.ts";

export type Refusal = "later" | "max" | "queue" | "palace" | "warehouse" | "cost";

export interface Offer {
  level: number;
  cost: Cost;
  /** Seconds. */
  time: number;
  /** Why it cannot start now, or null. */
  refusal: Refusal | null;
  /** What the stocks lack. */
  missing: Partial<Record<Resource, number>>;
}

/** Next level of a building, counting the ones already in the queue. */
export function offer(s: GameState, kind: BuildingKind, now: number): Offer {
  const level = s.levels[kind] + s.queue.filter((q) => q.kind === kind).length + 1;
  const perks = perksOf(s.research);
  const cost = costOf(kind, level);
  for (const r of Object.keys(cost) as Resource[]) cost[r] = Math.round(cost[r]! * perks.cost);
  const missing: Offer["missing"] = {};
  let tooBig = false;
  const e = economy(s);
  for (const [resource, price] of Object.entries(cost) as [Resource, number][]) {
    const lack = price - stockAt(s, resource, now, e);
    if (lack > 0) missing[resource] = lack;
    if (price > capOf(s, resource)) tooBig = true;
  }
  let refusal: Refusal | null = null;
  if (!SPECS[kind].ready) refusal = "later";
  else if (level > MAX_LEVEL) refusal = "max";
  else if (kind !== "palace" && level > s.levels.palace) refusal = "palace";
  else if (s.queue.length >= QUEUE_SIZE + perks.sites) refusal = "queue";
  else if (tooBig) refusal = "warehouse";
  else if (Object.keys(missing).length) refusal = "cost";
  return { level, cost, time: Math.round(buildTime(level) * perks.buildTime), refusal, missing };
}

/** Runs `change` on a copy settled at `now`, so the new rates only count from there. */
function command(state: GameState, now: number, change: (s: GameState) => void): GameState {
  const s = structuredClone(advance(state, now));
  settle(s, now);
  change(s);
  steer(s);
  return s;
}

/** Pays and queues the next level. Returns `state` unchanged when it is refused. */
export function build(state: GameState, kind: BuildingKind, now: number): GameState {
  const ready = advance(state, now);
  const { level, cost, time, refusal } = offer(ready, kind, now);
  if (refusal) return ready;
  return command(ready, now, (s) => {
    for (const [resource, price] of Object.entries(cost) as [Resource, number][]) s.stocks[resource] -= price;
    s.queue.push({ kind, level, duration: time * 1000, paid: cost });
    if (s.queue.length === 1) s.siteEnds = now + time * 1000;
  });
}

/** Drops a site, and the later ones of the same building; everything paid comes back. */
export function cancel(state: GameState, index: number, now: number): GameState {
  const ready = advance(state, now);
  const target = ready.queue[index];
  if (!target) return ready;
  return command(ready, now, (s) => {
    const gone = s.queue.filter((q, i) => i >= index && q.kind === target.kind);
    s.queue = s.queue.filter((q) => !gone.includes(q));
    for (const site of gone)
      for (const [resource, price] of Object.entries(site.paid) as [Resource, number][]) s.stocks[resource] += price;
    if (index === 0 && s.queue.length) s.siteEnds = now + s.queue[0].duration;
  });
}

/** Most workers a job can take right now. */
export const maxWorkers = (s: GameState, job: Job): number =>
  Math.min(JOBS[job].posts(s.levels[JOBS[job].building]), s.workers[job] + idleCitizens(s));

export function assign(state: GameState, job: Job, count: number, now: number): GameState {
  return command(state, now, (s) => {
    s.workers[job] = clamp(Math.round(count), 0, maxWorkers(s, job));
  });
}

/** Makes the next discovery of a branch, if there is enough science. */
export function learn(state: GameState, branch: Branch, now: number): GameState {
  const ready = advance(state, now);
  const step = ready.research[branch];
  if (step >= BRANCHES[branch].techs.length || stockAt(ready, "science", now) < TECH_COST[step]) return ready;
  return command(ready, now, (s) => {
    s.stocks.science -= TECH_COST[step];
    s.research[branch]++;
  });
}

export const fleet = (s: GameState): number =>
  s.levels.harbor ? shipCount(s.levels.harbor) + perksOf(s.research).ships : 0;
export const holdOf = (s: GameState): number =>
  s.levels.harbor ? Math.round(holdSize(s.levels.harbor) * perksOf(s.research).hold) : 0;

export interface Deal {
  /** Units received for one unit given. */
  price: number;
  /** Most that can be given: stock, and hold both ways. */
  most: number;
  /** Milliseconds there and back. */
  time: number;
  refusal: "harbor" | "ships" | null;
}

export function deal(s: GameState, id: IslandId, gives: Resource, now: number): Deal {
  const island = ISLANDS[id];
  const perks = perksOf(s.research);
  const trust = Math.min(FRIENDSHIP.most, FRIENDSHIP.perTrip * s.trips[id]);
  const price = (WORTH[gives] / WORTH[island.sells]) * (FIRST_PRICE + trust) * perks.price;
  const hold = holdOf(s);
  return {
    price,
    most: Math.floor(Math.min(stockAt(s, gives, now), hold, hold / price)),
    time: Math.round(island.minutes * 60_000 * perks.sailTime),
    refusal: s.levels.harbor < island.harbor ? "harbor" : s.voyages.length >= fleet(s) ? "ships" : null,
  };
}

/** Sends a ship with `amount` of `gives`; it comes back with what the island sells. */
export function sail(state: GameState, id: IslandId, gives: Resource, amount: number, now: number): GameState {
  const ready = advance(state, now);
  const { price, most, time, refusal } = deal(ready, id, gives, now);
  const loaded = clamp(Math.floor(amount), 0, most);
  const bought = Math.floor(loaded * price);
  if (refusal || bought < 1 || !ISLANDS[id].takes.includes(gives)) return ready;
  return command(ready, now, (s) => {
    s.stocks[gives] -= loaded;
    s.voyages.push({ island: id, leaves: now, returns: now + time, resource: ISLANDS[id].sells, amount: bought });
  });
}

/** Takes the reward of the current objective, once it is reached. */
export function claim(state: GameState, now: number): GameState {
  const ready = advance(state, now);
  const goal = GOALS[ready.goals];
  if (!goal || goal.now(ready) < goal.target) return ready;
  return command(ready, now, (s) => {
    for (const [resource, gift] of Object.entries(goal.reward) as [Resource, number][]) s.stocks[resource] += gift;
    s.goals++;
  });
}
