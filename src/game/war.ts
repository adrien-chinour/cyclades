import { mulberry32 } from "../core/rng.ts";
import type { Cost, Resource } from "../data/balance.ts";
import { perksOf } from "../data/research.ts";
import {
  battle,
  forceOf,
  LAIR_MAX,
  lairForce,
  lairLoot,
  militia,
  RAID_DELAY,
  RAID_FROM,
  RAID_SHARE,
  raidForce,
  raidPrize,
  UNIT_IDS,
  WALLS,
  type Army,
  type Force,
} from "../data/war.ts";
import type { GameState, Report } from "./state.ts";

const HOUR = 3_600_000;
const REPORTS_KEPT = 12;
/** Battles swing by this much either way. */
export const LUCK = 0.1;

/** From 0 to 1, the same for the same game: an absence and an open page see the same battle. */
const chance = (s: GameState): number => mulberry32(s.battles * 7919 + 17)();
const luck = (s: GameState): number => 1 - LUCK + 2 * LUCK * chance(s);

const scaled = (f: Force, k: number): Force => ({ land: f.land * k, sea: f.sea * k });
/** Unpaid soldiers fight at half strength. */
const morale = (paid: number): number => 0.5 + 0.5 * paid;

/** Strength of an army that attacks. */
export const strength = (s: GameState, army: Army, paid: number): Force =>
  scaled(forceOf(army), perksOf(s.research).power * morale(paid));

/** Strength of the city if it were attacked now. */
export function defence(s: GameState, paid: number): Force {
  const { land, sea } = strength(s, s.army, paid);
  return { land: (land + militia(s.population)) * (1 + WALLS * s.levels.barracks), sea };
}

export type Forecast = "win" | "unsure" | "lose";
const forecast = (wins: (luck: number) => boolean): Forecast => {
  const [worst, best] = [wins(1 - LUCK), wins(1 + LUCK)];
  return worst ? "win" : best ? "unsure" : "lose";
};

/** How the next raid would end for the city if it came now. */
export const raidForecast = (s: GameState, paid: number, level = s.raidLevel): Forecast =>
  forecast((k) => !battle(raidForce(level), scaled(defence(s, paid), k)).won);

/** How `army` would fare against the pirates' lair. */
export const assaultForecast = (s: GameState, army: Army, paid: number): Forecast =>
  forecast((k) => battle(scaled(strength(s, army, paid), k), lairForce(s.lair)).won);

function decimate(army: Army, share: number): Army {
  const lost: Army = { hoplite: 0, archer: 0, trireme: 0 };
  for (const unit of UNIT_IDS) {
    lost[unit] = Math.round(army[unit] * share);
    army[unit] -= lost[unit];
  }
  return lost;
}

function file(s: GameState, report: Report): void {
  s.battles++;
  s.reports = [report, ...s.reports].slice(0, REPORTS_KEPT);
}

/** The pirates attack the city: stocks are already settled at `at`. Mutates `s`. */
export function raid(s: GameState, at: number, paid: number): void {
  const level = s.raidLevel;
  const result = battle(raidForce(level), scaled(defence(s, paid), luck(s)));
  const goods: Cost = {};
  if (result.won)
    for (const r of ["wood", "wine", "gold"] as const) {
      goods[r] = Math.floor(s.stocks[r] * RAID_SHARE);
      s.stocks[r] -= goods[r];
    }
  else {
    Object.assign(goods, raidPrize(level));
    for (const [r, gain] of Object.entries(goods) as [Resource, number][]) s.stocks[r] += gain;
    s.repelled++;
  }
  const lost = decimate(s.army, result.defenderLoss);
  file(s, { at, kind: "raid", level, won: !result.won, ours: result.defence, theirs: result.attack, lost, goods });
  s.raidAt = 0;
}

/** Our expedition reaches the lair. Mutates `s`. */
export function assault(s: GameState, at: number, paid: number): void {
  const trip = s.expedition!;
  const result = battle(scaled(strength(s, trip.army, paid), luck(s)), lairForce(trip.level));
  const goods: Cost = {};
  if (result.won) {
    for (const [r, n] of Object.entries(lairLoot(trip.level)) as [Resource, number][])
      goods[r] = Math.round(n * perksOf(s.research).loot);
    s.lair = Math.min(LAIR_MAX + 1, trip.level + 1);
  }
  const lost = decimate(trip.army, result.attackerLoss);
  trip.loot = goods;
  trip.fought = true;
  file(s, {
    at,
    kind: "lair",
    level: trip.level,
    won: result.won,
    ours: result.attack,
    theirs: result.defence,
    lost,
    goods,
  });
  if (UNIT_IDS.every((unit) => trip.army[unit] === 0)) s.expedition = null;
}

/** Any order given to a city worth plundering draws the pirates, unless they are already on their way. */
export function wakePirates(s: GameState, now: number): void {
  if (s.raidAt || s.levels.palace < RAID_FROM) return;
  s.raidLevel = s.levels.palace - RAID_FROM + 1;
  s.raidAt = now + Math.round((RAID_DELAY[0] + RAID_DELAY[1] * chance(s)) * HOUR);
}
