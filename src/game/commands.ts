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
import type { BuildingKind } from "../data/city.ts";
import { clamp } from "../core/math.ts";
import { advance, settle, steer } from "./advance.ts";
import { capOf, idleCitizens, stockAt } from "./economy.ts";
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
  const cost = costOf(kind, level);
  const missing: Offer["missing"] = {};
  let tooBig = false;
  for (const [resource, price] of Object.entries(cost) as [Resource, number][]) {
    const lack = price - stockAt(s, resource, now);
    if (lack > 0) missing[resource] = lack;
    if (price > capOf(s, resource)) tooBig = true;
  }
  let refusal: Refusal | null = null;
  if (!SPECS[kind].ready) refusal = "later";
  else if (level > MAX_LEVEL) refusal = "max";
  else if (kind !== "palace" && level > s.levels.palace) refusal = "palace";
  else if (s.queue.length >= QUEUE_SIZE) refusal = "queue";
  else if (tooBig) refusal = "warehouse";
  else if (Object.keys(missing).length) refusal = "cost";
  return { level, cost, time: buildTime(level), refusal, missing };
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
    s.queue.push({ kind, level, duration: time * 1000 });
    if (s.queue.length === 1) s.siteEnds = now + time * 1000;
  });
}

/** Drops a site, and the later ones of the same building; everything paid comes back, within the warehouse. */
export function cancel(state: GameState, index: number, now: number): GameState {
  const ready = advance(state, now);
  const target = ready.queue[index];
  if (!target) return ready;
  return command(ready, now, (s) => {
    const gone = s.queue.filter((q, i) => i >= index && q.kind === target.kind);
    s.queue = s.queue.filter((q) => !gone.includes(q));
    for (const site of gone)
      for (const [resource, price] of Object.entries(costOf(site.kind, site.level)) as [Resource, number][])
        s.stocks[resource] = Math.min(capOf(s, resource), s.stocks[resource] + price);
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
