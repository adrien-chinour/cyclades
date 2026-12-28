import { ISLAND_IDS, ISLANDS, WORTH } from "../data/archipelago.ts";
import { JOBS, MAX_LEVEL, palaceFor, type Job } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";
import { COLONY_TRIPS } from "../data/colonies.ts";
import { BRANCH_IDS } from "../data/research.ts";
import { advance } from "./advance.ts";
import {
  assign,
  attack,
  build,
  claim,
  colonyOffer,
  deal,
  delegate,
  drill,
  fleet,
  honour,
  learn,
  maxWorkers,
  offer,
  exhibit,
  sail,
  setOut,
  settleColony,
  shipsOut,
  steerOdyssey,
  train,
  offerWonder,
  answer,
} from "./commands.ts";
import { economy, stockAt } from "./economy.ts";
import { GOALS } from "./goals.ts";
import { UNIT_IDS } from "../data/war.ts";
import { newGame, type GameState } from "./state.ts";
import { gift } from "./wonder.ts";
import { outlook } from "./war.ts";

/** The army waits for the objective before the barracks. */
const WAR_FROM = GOALS.findIndex((g) => g.where === "barracks") - 1;

const UNIQUE_PLAN: BuildingKind[] = ["gardens", "theatre", "oracle"];
const ORDER: BuildingKind[] = [
  "sawmill",
  "warehouse",
  "winepress",
  "tavern",
  "market",
  "academy",
  "harbor",
  "temple",
  "barracks",
  "shipyard",
  "palace",
];

function staff(s: GameState, now: number): GameState {
  let next = s;
  for (const job of ["wood", "wine", "science"] as Job[]) next = assign(next, job, 0, now);
  const share: Record<Job, number> = { wood: 0.45, wine: 0.3, science: 0.12 };
  for (const job of ["wood", "wine", "science"] as Job[])
    if (next.levels[JOBS[job].building])
      next = assign(next, job, Math.min(maxWorkers(next, job), Math.round(next.population * share[job])), now);
  return next;
}

/** Colonies first, then a balanced army, which attacks as soon as it is sure to win. */
function conquer(s: GameState, now: number): GameState {
  let next = s;
  // Jobs are given back by `staff` right after: until then everyone can leave.
  for (const job of ["wood", "wine", "science"] as Job[]) next = assign(next, job, 0, now);
  for (const id of ISLAND_IDS) if (!colonyOffer(next, id, now).refusal) next = settleColony(next, id, now);
  // Gold must keep paying the scholars.
  if (economy(next).upkeep < next.population * 2)
    for (const unit of UNIT_IDS.toSorted((a, b) => next.army[a] - next.army[b]))
      next = train(next, unit, Math.min(5, drill(next, unit, now).most), now);
  next = delegate(next, now);
  return outlook(next, next.army, economy(next).paid).forecast === "win" ? attack(next, next.army, now) : next;
}

/** Sends every idle ship for what the coming levels lack most. */
function trade(s: GameState, now: number): GameState {
  let next = s;
  const free = fleet(s) - shipsOut(s);
  if (free <= 0) return s;
  const costs = ORDER.map((k) => offer(s, k, now).cost);
  const open = ISLAND_IDS.filter((k) => ISLANDS[k].harbor <= s.levels.harbor && ISLANDS[k].sells !== "wood");
  for (let i = 0; i < free; i++) {
    const need = open.map((id) => {
      const r = ISLANDS[id].sells;
      const due = costs.reduce((sum, cost) => sum + (cost[r] ?? 0), 0);
      const coming = next.voyages.reduce((sum, v) => sum + (v.resource === r ? v.amount : 0), 0);
      const value = (due - stockAt(next, r, now) - coming) * WORTH[r];
      // An island only takes settlers once it knows us.
      return { id, value: value > 0 ? value : next.trips[id] < COLONY_TRIPS ? 1 : 0 };
    });
    const best = need.toSorted((a, b) => b.value - a.value)[0];
    if (!best || best.value <= 0) return next;
    const [a, b] = ISLANDS[best.id].takes;
    const gives = stockAt(next, a, now) * WORTH[a] > stockAt(next, b, now) * WORTH[b] ? a : b;
    next = sail(next, best.id, gives, deal(next, best.id, gives, now).most * 0.5, now);
  }
  return next;
}

/** Hugs the coast for a few stops, then comes home. */
function explore(s: GameState, now: number): GameState {
  let next = setOut(s, now);
  const trip = next.odyssey;
  if (trip?.phase === "stop")
    next = steerOdyssey(next, trip.stops < 4 ? (trip.stops < 2 ? "wild" : "calm") : null, now);
  for (const id of next.relics) if (!next.shown.includes(id)) next = exhibit(next, id, now);
  return next;
}

export interface Run {
  state: GameState;
  /** Palace levels with the time they were reached, in milliseconds. */
  palace: [number, number][];
  /** Objectives with the time they were rewarded. */
  goals: [string, number][];
  /** When each stage of the wonder was finished. */
  wonder: number[];
  /** Share of the visits that found no site at work, until the palace is finished. */
  idle: number;
}

/** A sensible player who comes back every `every` minutes for `total` minutes: the lowest building first. */
export function play(every: number, total: number): Run {
  let s = newGame(0);
  const palace: [number, number][] = [];
  const goals: [string, number][] = [];
  const wonder: number[] = [];
  let idle = 0;
  let visits = 0;
  for (let t = 0; t <= total; t += every) {
    const now = t * 60_000;
    s = advance(s, now);
    if (s.levels.palace > 1 && palace.at(-1)?.[0] !== s.levels.palace) palace.push([s.levels.palace, now]);
    if (s.levels.palace < MAX_LEVEL) {
      visits++;
      if (!s.queue.length) idle++;
    }
    for (let before = -1; before !== s.goals;) {
      before = s.goals;
      s = claim(s, now);
      if (s.goals > before) goals.push([GOALS[before].text, now]);
    }
    for (let i = 0; s.visitor && i < 2; i++) s = answer(s, i, now);
    if (s.visitor) s = answer(s, 2, now);
    if (!s.god) s = honour(s, "demeter", now);
    s = staff(conquer(s, now), now);
    for (const branch of BRANCH_IDS.toSorted((a, b) => s.research[a] - s.research[b])) s = learn(s, branch, now);
    for (let i = 0; i < 6; i++) {
      // The army waits for the objectives to speak of it.
      const next = ORDER.filter((k) => s.goals >= WAR_FROM || (k !== "barracks" && k !== "shipyard"))
        .concat(UNIQUE_PLAN)
        .map((kind) => ({ kind, ...offer(s, kind, now) }))
        .filter((o) => o.refusal === null)
        .toSorted((a, b) => palaceFor(a.kind, a.level) - palaceFor(b.kind, b.level))[0];
      if (!next) break;
      s = build(s, next.kind, now);
    }
    s = trade(explore(s, now), now);
    if (s.queue.length || s.levels.warehouse === MAX_LEVEL) s = offerWonder(s, gift(s, 0.8, now), now);
    if (s.wonder.stage > wonder.length) wonder.push(now);
  }
  return { state: s, palace, goals, wonder, idle: idle / Math.max(1, visits) };
}
