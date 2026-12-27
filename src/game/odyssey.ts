import { mulberry32 } from "../core/rng.ts";
import { WORTH } from "../data/archipelago.ts";
import type { Cost, Resource } from "../data/balance.ts";
import { DANGER_PER_STOP, HEADINGS, RELIC_IDS, STOPS, stopWorth, STORM_SHARE, type Heading } from "../data/odyssey.ts";
import { perksFor } from "./perks.ts";
import type { GameState } from "./state.ts";

/** Chance of a storm on the way to stop `n`. */
export const dangerOf = (s: GameState, heading: Heading, n: number): number =>
  n === 1 ? 0 : Math.min(0.9, (HEADINGS[heading].danger + DANGER_PER_STOP * (n - 1)) * perksFor(s).danger);

const add = (to: Cost, r: Resource, n: number): void => {
  to[r] = (to[r] ?? 0) + n;
};

/** The ship reaches its next stop: a storm on the way, or goods and perhaps a relic. Mutates `s`. */
export function landfall(s: GameState): void {
  const trip = s.odyssey!;
  const n = trip.stops + 1;
  const { worth, relic } = HEADINGS[trip.heading];
  // The same voyage always meets the same fate: closing the page changes nothing.
  const rng = mulberry32(s.odysseys * 7919 + n * 131 + (trip.heading === "wild" ? 17 : 0));
  const place = (s.odysseys * 5 + n * 3) % STOPS.length;
  const found: Cost = {};
  const lost: Cost = {};
  const storm = rng() < dangerOf(s, trip.heading, n);
  const luck = 0.8 + rng() * 0.4;
  const wanted = rng() < relic;
  const pick = rng();
  let treasure = null;
  if (storm)
    for (const [r, held] of Object.entries(trip.loot) as [Resource, number][]) {
      const gone = Math.round(held * STORM_SHARE);
      trip.loot[r] = held - gone;
      if (gone) lost[r] = gone;
    }
  else {
    const { goods } = STOPS[place];
    for (const r of goods)
      add(found, r, Math.round((stopWorth(n, trip.hold) * worth * luck) / goods.length / WORTH[r]));
    for (const [r, gain] of Object.entries(found) as [Resource, number][]) add(trip.loot, r, gain);
    const left = RELIC_IDS.filter((id) => !s.relics.includes(id) && !trip.relics.includes(id));
    if (wanted && left.length) {
      treasure = left[Math.floor(pick * left.length)];
      trip.relics.push(treasure);
    }
  }
  trip.stops = n;
  trip.phase = "stop";
  trip.last = { place, storm, found, lost, relic: treasure };
}

/** The ship is back: its cargo and its relics are ours. Mutates `s`. */
export function berth(s: GameState): void {
  const { loot, relics } = s.odyssey!;
  for (const [r, gain] of Object.entries(loot) as [Resource, number][]) s.stocks[r] += gain;
  s.relics.push(...relics);
  s.odyssey = null;
}
