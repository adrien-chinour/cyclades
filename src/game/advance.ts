import { RESOURCES, type Job, type Resource } from "../data/balance.ts";
import { economy, HOUR, idleCitizens, stockAt, type Economy } from "./economy.ts";
import type { GameState } from "./state.ts";
import { berth, landfall } from "./odyssey.ts";
import { raised } from "./wonder.ts";
import { beckon, moor, nextCall } from "./visitors.ts";
import { assault, raid } from "./war.ts";
import { ISLAND_IDS, type IslandId } from "../data/archipelago.ts";
import { UNIT_IDS } from "../data/war.ts";

type Event = {
  at: number;
  what:
    | "built"
    | "citizen"
    | "empty"
    | "landed"
    | "colony"
    | "trained"
    | "raid"
    | "assault"
    | "home"
    | "landfall"
    | "berth"
    | "visitor"
    | "wonder";
  resource?: Resource;
  island?: IslandId;
};

function nextEvent(s: GameState, e: Economy): Event {
  let next: Event = { at: Infinity, what: "built" };
  const offer = (event: Event): void => {
    if (event.at < next.at) next = event;
  };
  if (s.queue.length) offer({ at: s.siteEnds, what: "built" });
  for (const voyage of s.voyages) offer({ at: voyage.returns, what: "landed" });
  for (const island of ISLAND_IDS)
    if (s.colonies[island].ends) offer({ at: s.colonies[island].ends, what: "colony", island });
  for (const batch of s.training) offer({ at: batch.ends, what: "trained" });
  if (s.raidAt) offer({ at: s.raidAt, what: "raid" });
  // Off the lair the ships wait: the battle has no hour.
  if (s.expedition && !s.expedition.battle)
    offer(
      s.expedition.fought ? { at: s.expedition.returns, what: "home" } : { at: s.expedition.strikes, what: "assault" },
    );
  if (s.odyssey && s.odyssey.phase !== "stop")
    offer({ at: s.odyssey.arrives, what: s.odyssey.phase === "out" ? "landfall" : "berth" });
  offer({ at: nextCall(s), what: "visitor" });
  if (s.wonder.ends) offer({ at: s.wonder.ends, what: "wonder" });
  for (const resource of ["wine", "gold"] as const)
    if (e.rates[resource] < 0)
      offer({ at: s.at + (s.stocks[resource] / -e.rates[resource]) * HOUR, what: "empty", resource });
  if (e.migration) {
    const left = e.migration > 0 ? 1 - s.growth : 1 + s.growth;
    offer({ at: s.at + (left / Math.abs(e.migration)) * HOUR, what: "citizen" });
  }
  return next;
}

/** Writes stocks and growth down at `t`, before something changes their rates. Mutates `s`. */
export function settle(s: GameState, t: number, e: Economy = economy(s)): void {
  const stocks = { ...s.stocks };
  for (const r of RESOURCES) stocks[r] = stockAt(s, r, t, e);
  s.stocks = stocks;
  s.growth += (e.migration * Math.max(0, t - s.at)) / HOUR;
  s.at = Math.max(s.at, t);
}

/** Growth restarts from zero when the flow stops or turns round. */
export function steer(s: GameState): void {
  if (s.growth * economy(s).migration <= 0) s.growth = 0;
}

/** Departures empty the jobs only when nobody is idle: scholars first, woodcutters last. */
function relieve(s: GameState): void {
  for (const job of ["science", "wine", "wood"] as Job[]) {
    const extra = -idleCitizens(s);
    if (extra <= 0) return;
    s.workers[job] -= Math.min(extra, s.workers[job]);
  }
}

function apply(s: GameState, event: Event, e: Economy): void {
  settle(s, event.at, e);
  if (event.what === "empty") s.stocks[event.resource!] = 0;
  else if (event.what === "citizen") {
    s.population += Math.sign(e.migration);
    s.growth = 0;
    relieve(s);
  } else if (event.what === "landed") {
    const voyage = s.voyages.splice(
      s.voyages.findIndex((v) => v.returns === event.at),
      1,
    )[0];
    s.stocks[voyage.resource] += voyage.amount;
    s.trips[voyage.island]++;
  } else if (event.what === "colony") {
    s.colonies[event.island!].level++;
    s.colonies[event.island!].ends = 0;
  } else if (event.what === "trained") {
    const i = s.training.findIndex((b) => b.ends === event.at);
    const [batch] = s.training.splice(i, 1);
    s.army[batch.unit] += batch.count;
  } else if (event.what === "raid") raid(s, event.at, e.paid);
  else if (event.what === "assault") assault(s, e.paid);
  else if (event.what === "landfall") landfall(s);
  else if (event.what === "berth") berth(s);
  else if (event.what === "visitor") moor(s, event.at);
  else if (event.what === "wonder") raised(s);
  else if (event.what === "home") {
    const { army, loot } = s.expedition!;
    for (const unit of UNIT_IDS) s.army[unit] += army[unit];
    for (const [resource, gain] of Object.entries(loot) as [Resource, number][]) s.stocks[resource] += gain;
    s.expedition = null;
  } else {
    const site = s.queue.shift()!;
    s.levels[site.kind] = site.level;
    beckon(s, event.at);
    if (s.queue.length) s.siteEnds = event.at + s.queue[0].duration;
  }
  steer(s);
}

/**
 * The game at `now`: jumps from event to event, so ten hours away or a thousand small steps give the same state,
 * to the last bit. Returns `state` itself when nothing happened.
 */
export function advance(state: GameState, now: number): GameState {
  let e = economy(state);
  let event = nextEvent(state, e);
  if (event.at > now) return state;
  const s = structuredClone(state);
  while (event.at <= now) {
    apply(s, event, e);
    e = economy(s);
    event = nextEvent(s, e);
  }
  return s;
}

/** Moves the whole game in time, for a device clock that was wrong when it was saved. */
export function shift(state: GameState, by: number): GameState {
  const { expedition, odyssey } = state;
  const later = (t: number): number => (t ? t + by : 0);
  return {
    ...state,
    at: state.at + by,
    siteEnds: state.siteEnds + by,
    voyages: state.voyages.map((v) => ({ ...v, leaves: v.leaves + by, returns: v.returns + by })),
    colonies: Object.fromEntries(
      ISLAND_IDS.map((id) => [id, { level: state.colonies[id].level, ends: later(state.colonies[id].ends) }]),
    ) as GameState["colonies"],
    training: state.training.map((b) => ({ ...b, starts: b.starts + by, ends: b.ends + by })),
    expedition: expedition && {
      ...expedition,
      leaves: expedition.leaves + by,
      strikes: expedition.strikes + by,
      returns: expedition.returns + by,
    },
    odyssey: odyssey && { ...odyssey, leaves: odyssey.leaves + by, arrives: odyssey.arrives + by },
    raidAt: later(state.raidAt),
    nextVisit: later(state.nextVisit),
    wonder: { ...state.wonder, ends: later(state.wonder.ends) },
    later: state.later.map((l) => ({ ...l, at: l.at + by })),
    reports: state.reports.map((r) => ({ ...r, at: r.at + by })),
  };
}
