import {
  buildTime,
  costOf,
  JOBS,
  maxLevel,
  palaceFor,
  MIN_POPULATION,
  QUEUE_SIZE,
  type Cost,
  type Job,
  type Resource,
} from "../data/balance.ts";
import {
  FIRST_PRICE,
  FRIENDSHIP,
  holdSize,
  ISLAND_IDS,
  ISLANDS,
  shipCount,
  WORTH,
  type IslandId,
} from "../data/archipelago.ts";
import { COLONY_MAX, COLONY_TRIPS, colonyCost, colonySlots, colonyTime, SETTLERS } from "../data/colonies.ts";
import {
  garrison,
  LAIR_MINUTES,
  NO_ARMY,
  SEATS,
  trainingSpeed,
  UNITS,
  type Army,
  type Unit,
  soldiersIn,
} from "../data/war.ts";
import { KIND_IDS } from "../data/tactics.ts";
import { autoPlay, type Battle } from "./tactics.ts";
import { conclude } from "./war.ts";
import { ageAt, type GodId } from "../data/ages.ts";
import { PLOT_IDS, type BuildingKind, type PlotId, type UniqueKind } from "../data/city.ts";
import { isUnique, RAZE_SHARE } from "../data/unique.ts";
import { BRANCHES, TECH_COST, type Branch } from "../data/research.ts";
import {
  homeMinutes,
  LAST_STOP,
  legMinutes,
  ODYSSEY_FROM,
  PEDESTALS,
  provisions,
  type Heading,
  type RelicId,
} from "../data/odyssey.ts";
import { clamp } from "../core/math.ts";
import { advance, settle, steer } from "./advance.ts";
import { capOf, economy, idleCitizens, stockAt } from "./economy.ts";
import { GOALS } from "./goals.ts";
import { carry, gift } from "./wonder.ts";
import { outcome, reply } from "./visitors.ts";
import { DOWRY, SITES, type HeritageId } from "../data/sites.ts";
import { STAGES } from "../data/wonder.ts";
import { visitOf } from "../data/visitors.ts";
import { wakePirates } from "./war.ts";
import { perksFor } from "./perks.ts";
import { newGame, slotOf, type GameState } from "./state.ts";

export type Refusal = "plot" | "max" | "queue" | "palace" | "warehouse" | "cost";

export interface Offer {
  level: number;
  /** Palace level it asks for. */
  palace: number;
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
  const perks = perksFor(s);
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
  if (level > maxLevel(kind)) refusal = "max";
  else if (kind !== "palace" && palaceFor(kind, level) > s.levels.palace) refusal = "palace";
  else if (isUnique(kind) && !slotOf(s.plots, kind) && !PLOT_IDS.some((id) => !s.plots[id])) refusal = "plot";
  else if (s.queue.length >= QUEUE_SIZE + perks.sites) refusal = "queue";
  else if (tooBig) refusal = "warehouse";
  else if (Object.keys(missing).length) refusal = "cost";
  return {
    level,
    palace: palaceFor(kind, level),
    cost,
    time: Math.round(buildTime(kind, level) * perks.buildTime),
    refusal,
    missing,
  };
}

/** Runs `change` on a copy settled at `now`, so the new rates only count from there. */
function command(state: GameState, now: number, change: (s: GameState) => void): GameState {
  const s = structuredClone(advance(state, now));
  settle(s, now);
  change(s);
  wakePirates(s, now);
  steer(s);
  return s;
}

/**
 * Pays and queues the next level. Returns `state` unchanged when it is refused. A unique building takes `plot`, or the
 * first free one, when it is founded.
 */
export function build(state: GameState, kind: BuildingKind, now: number, plot?: PlotId): GameState {
  const ready = advance(state, now);
  const { level, cost, time, refusal } = offer(ready, kind, now);
  if (refusal) return ready;
  const ground = isUnique(kind) && !slotOf(ready.plots, kind) && (plot ?? PLOT_IDS.find((id) => !ready.plots[id])!);
  if (ground && ready.plots[ground]) return ready;
  return command(ready, now, (s) => {
    if (ground) s.plots[ground] = kind;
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
    clear(s);
  });
}

/** Frees the plots whose building was never begun, or no longer stands. */
function clear(s: GameState): void {
  for (const id of PLOT_IDS) {
    const kind = s.plots[id];
    if (kind && !s.levels[kind] && !s.queue.some((q) => q.kind === kind)) s.plots[id] = null;
  }
}

/** What pulling down a unique building gives back. */
export function rubble(s: GameState, kind: UniqueKind): Cost {
  const out: Cost = {};
  for (let level = 1; level <= s.levels[kind]; level++)
    for (const [r, price] of Object.entries(costOf(kind, level)) as [Resource, number][])
      out[r] = (out[r] ?? 0) + Math.round(price * perksFor(s).cost * RAZE_SHARE);
  return out;
}

/** Pulls down a unique building, to choose another. Not while it is being worked on. */
export function raze(state: GameState, kind: UniqueKind, now: number): GameState {
  const ready = advance(state, now);
  if (!ready.levels[kind] || ready.queue.some((q) => q.kind === kind)) return ready;
  return command(ready, now, (s) => {
    pay(s, rubble(s, kind), -1);
    s.levels[kind] = 0;
    clear(s);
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

export const fleet = (s: GameState): number => (s.levels.harbor ? shipCount(s.levels.harbor) + perksFor(s).ships : 0);
/** Ships away from the harbour, the one in the mist included. */
export const shipsOut = (s: GameState): number => s.voyages.length + (s.odyssey ? 1 : 0);
export const holdOf = (s: GameState): number =>
  s.levels.harbor ? Math.round(holdSize(s.levels.harbor) * perksFor(s).hold) : 0;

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
  const perks = perksFor(s);
  const trust = Math.min(FRIENDSHIP.most, FRIENDSHIP.perTrip * s.trips[id]);
  const price = (WORTH[gives] / WORTH[island.sells]) * (FIRST_PRICE + trust) * perks.price;
  const hold = holdOf(s);
  return {
    price,
    most: Math.floor(Math.min(stockAt(s, gives, now), hold, hold / price)),
    time: Math.round(island.minutes * 60_000 * perks.sailTime),
    refusal: s.levels.harbor < island.harbor ? "harbor" : shipsOut(s) >= fleet(s) ? "ships" : null,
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

const pay = (s: GameState, cost: Cost, times = 1): void => {
  for (const [resource, price] of Object.entries(cost) as [Resource, number][]) s.stocks[resource] -= price * times;
};

/** What the stocks lack to pay `cost`. */
function lacks(s: GameState, cost: Cost, now: number): Cost {
  const e = economy(s);
  const out: Cost = {};
  for (const [resource, price] of Object.entries(cost) as [Resource, number][]) {
    const lack = price - stockAt(s, resource, now, e);
    if (lack > 0) out[resource] = lack;
  }
  return out;
}

/** Citizens free to leave the city. */
export const volunteers = (s: GameState): number =>
  Math.max(0, Math.min(idleCitizens(s), s.population - MIN_POPULATION));

export interface ColonyOffer {
  level: number;
  cost: Cost;
  /** Seconds. */
  time: number;
  refusal: "max" | "busy" | "harbor" | "trips" | "palace" | "warehouse" | "citizens" | "cost" | null;
  missing: Cost;
}

/** Foundation or next level of a colony. */
export function colonyOffer(s: GameState, id: IslandId, now: number): ColonyOffer {
  const colony = s.colonies[id];
  const level = colony.level + 1;
  const cost = colonyCost(level);
  const missing = lacks(s, cost, now);
  // Foundations under way count: they take their place at once.
  const taken = ISLAND_IDS.filter((k) => s.colonies[k].level || s.colonies[k].ends).length;
  let refusal: ColonyOffer["refusal"] = null;
  if (level > COLONY_MAX) refusal = "max";
  else if (colony.ends) refusal = "busy";
  else if (s.levels.harbor < ISLANDS[id].harbor) refusal = "harbor";
  else if (level === 1 && s.trips[id] < COLONY_TRIPS) refusal = "trips";
  else if (level === 1 && taken >= colonySlots(s.levels.palace)) refusal = "palace";
  else if ((Object.entries(cost) as [Resource, number][]).some(([r, price]) => price > capOf(s, r)))
    refusal = "warehouse";
  else if (Object.keys(missing).length) refusal = "cost";
  else if (level === 1 && volunteers(s) < SETTLERS) refusal = "citizens";
  return { level, cost, time: colonyTime(level), refusal, missing };
}

export function settleColony(state: GameState, id: IslandId, now: number): GameState {
  const ready = advance(state, now);
  const { level, cost, time, refusal } = colonyOffer(ready, id, now);
  if (refusal) return ready;
  return command(ready, now, (s) => {
    pay(s, cost);
    if (level === 1) s.population -= SETTLERS;
    s.colonies[id].ends = now + time * 1000;
  });
}

export interface Drill {
  /** Most units that can start now. */
  most: number;
  /** Milliseconds for one. */
  time: number;
  /** Units that can still be housed. */
  room: number;
  refusal: "building" | "busy" | "full" | "citizens" | "cost" | null;
}

export function drill(s: GameState, unit: Unit, now: number): Drill {
  const { building, cost, crew, time } = UNITS[unit];
  const level = s.levels[building];
  const same = (Object.keys(UNITS) as Unit[]).filter((u) => UNITS[u].building === building);
  const busy = s.training.some((b) => same.includes(b.unit));
  const kept = same.reduce((sum, u) => sum + s.army[u] + (s.expedition?.army[u] ?? 0), 0);
  const training = s.training.reduce((sum, b) => sum + (same.includes(b.unit) ? b.count : 0), 0);
  const room = Math.max(0, garrison(building, level) - kept - training);
  const e = economy(s);
  const affordable = Math.min(
    ...(Object.entries(cost) as [Resource, number][]).map(([r, price]) => Math.floor(stockAt(s, r, now, e) / price)),
  );
  const crews = Math.floor(volunteers(s) / crew);
  const most = level && !busy ? Math.min(room, affordable, crews) : 0;
  let refusal: Drill["refusal"] = null;
  if (!level) refusal = "building";
  else if (busy) refusal = "busy";
  else if (!room) refusal = "full";
  else if (!affordable) refusal = "cost";
  else if (!crews) refusal = "citizens";
  return { most, time: Math.round((time * 1000) / trainingSpeed(level)), room, refusal };
}

export function train(state: GameState, unit: Unit, count: number, now: number): GameState {
  const ready = advance(state, now);
  const { most, time } = drill(ready, unit, now);
  const n = clamp(Math.floor(count), 0, most);
  if (!n) return ready;
  return command(ready, now, (s) => {
    pay(s, UNITS[unit].cost, n);
    s.population -= UNITS[unit].crew * n;
    s.training.push({ unit, count: n, starts: now, ends: now + time * n });
  });
}

/** The part of `wanted` that can board: what is at home, within the seats of its triremes. */
export function boarding(s: GameState, wanted: Army): Army {
  const trireme = clamp(Math.floor(wanted.trireme), 0, s.army.trireme);
  const army: Army = { ...NO_ARMY, trireme };
  let seats = trireme * SEATS;
  for (const kind of KIND_IDS) {
    army[kind] = clamp(Math.floor(wanted[kind]), 0, Math.min(s.army[kind], seats));
    seats -= army[kind];
  }
  return army;
}

/** Sends an army to the pirates' lair. One expedition at a time. */
export function attack(state: GameState, wanted: Army, now: number): GameState {
  const ready = advance(state, now);
  const army = { ...NO_ARMY, ...boarding(ready, wanted) };
  if (ready.expedition || !army.trireme || !soldiersIn(army)) return ready;
  const way = Math.round(LAIR_MINUTES * 60_000 * perksFor(ready).sailTime);
  return command(ready, now, (s) => {
    for (const unit of Object.keys(army) as Unit[]) s.army[unit] -= army[unit];
    s.expedition = {
      army,
      level: s.lair,
      leaves: now,
      strikes: now + way,
      returns: now + 2 * way,
      battle: null,
      fought: false,
      loot: {},
    };
  });
}

/** The battle at the lair, one order later. Once over, the ships sail home. */
export function fight(state: GameState, battle: Battle, now: number): GameState {
  const ready = advance(state, now);
  if (!ready.expedition?.battle) return ready;
  return command(ready, now, (s) => {
    if (battle.over) conclude(s, battle, now);
    else s.expedition!.battle = battle;
  });
}
/** Lets the officers finish the battle. */
export function delegate(state: GameState, now: number): GameState {
  const { battle } = state.expedition ?? {};
  return battle ? fight(state, autoPlay(battle), now) : advance(state, now);
}

export interface Outfit {
  cost: Cost;
  missing: Cost;
  refusal: "palace" | "ships" | "cost" | null;
}

/** What it takes to send a ship into the mist. */
export function outfit(s: GameState, now: number): Outfit {
  const cost = provisions(holdOf(s));
  const missing = lacks(s, cost, now);
  let refusal: Outfit["refusal"] = null;
  if (s.levels.palace < ODYSSEY_FROM) refusal = "palace";
  else if (shipsOut(s) >= fleet(s)) refusal = "ships";
  else if (Object.keys(missing).length) refusal = "cost";
  return { cost, missing, refusal };
}

const legTime = (s: GameState, minutes: number): number => Math.round(minutes * 60_000 * perksFor(s).sailTime);
export const nextLeg = (s: GameState): number => legTime(s, legMinutes((s.odyssey?.stops ?? 0) + 1));
export const wayHome = (s: GameState): number => legTime(s, homeMinutes(s.odyssey?.stops ?? 0));

export function setOut(state: GameState, now: number): GameState {
  const ready = advance(state, now);
  const { cost, refusal } = outfit(ready, now);
  if (refusal || ready.odyssey) return ready;
  return command(ready, now, (s) => {
    pay(s, cost);
    s.odysseys++;
    s.odyssey = {
      phase: "out",
      heading: "calm",
      stops: 0,
      hold: holdOf(s),
      leaves: now,
      arrives: now + nextLeg(s),
      loot: {},
      relics: [],
      last: null,
    };
  });
}

/** Leaves a stop for the next one, or for home when `heading` is null. */
export function steerOdyssey(state: GameState, heading: Heading | null, now: number): GameState {
  const ready = advance(state, now);
  const trip = ready.odyssey;
  if (trip?.phase !== "stop" || (heading && trip.stops >= LAST_STOP)) return ready;
  return command(ready, now, (s) => {
    const arrives = now + (heading ? nextLeg(s) : wayHome(s));
    s.odyssey = {
      ...s.odyssey!,
      phase: heading ? "out" : "home",
      heading: heading ?? trip.heading,
      leaves: now,
      arrives,
    };
  });
}

/** Shows a relic in the city, or puts it away. */
export function exhibit(state: GameState, id: RelicId, now: number): GameState {
  const ready = advance(state, now);
  const shown = ready.shown.includes(id);
  if (!ready.relics.includes(id) || (!shown && ready.shown.length >= PEDESTALS)) return ready;
  return command(ready, now, (s) => {
    s.shown = shown ? s.shown.filter((r) => r !== id) : [...s.shown, id];
  });
}

/** Why the city cannot choose its god now: too young, or it already did in this age. */
export const honourRefusal = (s: GameState): "age" | "temple" | "wait" | null => {
  const age = ageAt(s.levels.palace);
  return age < 2 ? "age" : !s.levels.temple ? "temple" : s.god && s.godAge >= age ? "wait" : null;
};

export function honour(state: GameState, god: GodId, now: number): GameState {
  const ready = advance(state, now);
  if (honourRefusal(ready) || ready.god === god) return ready;
  return command(ready, now, (s) => {
    s.god = god;
    s.godAge = ageAt(s.levels.palace);
  });
}

/** The player has read about the current age. */
export const greetAge = (state: GameState, now: number): GameState =>
  command(state, now, (s) => {
    s.age = ageAt(s.levels.palace);
  });

/** Answers the visitor who waits in the bay. */
export function answer(state: GameState, index: number, now: number): GameState {
  const ready = advance(state, now);
  const said = ready.visitor && visitOf(ready.visitor).answers[index];
  if (!said || Object.keys(outcome(ready, said, now).missing).length) return ready;
  return command(ready, now, (s) => reply(s, index, now));
}

/** Brings goods to the wonder, never more than it needs nor than the city has. */
export function offerWonder(state: GameState, goods: Cost, now: number): GameState {
  const ready = advance(state, now);
  const most = gift(ready, 1, now);
  const taken: Cost = {};
  for (const [r, n] of Object.entries(goods) as [Resource, number][]) {
    const count = Math.min(Math.floor(n), most[r] ?? 0);
    if (count > 0) taken[r] = count;
  }
  if (!Object.keys(taken).length) return ready;
  return command(ready, now, (s) => carry(s, taken, now));
}

/** The wonder is up: the city may send its people elsewhere. */
export const canRefound = (s: GameState): boolean => s.wonder.stage >= STAGES.length;

/** Leaves the city for another island. It joins the lineage; relics, renown and heritages come along. */
export function refound(state: GameState, site: number, heritage: HeritageId, now: number): GameState {
  const old = advance(state, now);
  if (!canRefound(old) || site === old.site || !SITES[site]) return old;
  const fresh = newGame(now);
  const stocks = { ...fresh.stocks };
  for (const [r, n] of Object.entries(DOWRY) as [keyof typeof DOWRY, number][]) stocks[r] += n;
  return {
    ...fresh,
    stocks,
    site,
    lineage: [...old.lineage, { site: old.site, population: old.population, heritage }],
    // What a ship still in the mist has found is not lost.
    relics: [...old.relics, ...(old.odyssey?.relics ?? [])],
    shown: old.shown,
    odysseys: old.odysseys,
    renown: old.renown,
    visits: old.visits,
  };
}
