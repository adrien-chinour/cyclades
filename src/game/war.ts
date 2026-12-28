import { mulberry32 } from "../core/rng.ts";
import type { Cost, Resource } from "../data/balance.ts";
import {
  battle,
  forceOf,
  LAIR_MAX,
  lairFleet,
  HEALED,
  NO_ARMY,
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
import { KIND_IDS, lairBands, terrainOf } from "../data/tactics.ts";
import { autoPlay, fallen, muster, newBattle, survivors, type Battle } from "./tactics.ts";
import { perksFor } from "./perks.ts";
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
  scaled(forceOf(army), perksFor(s).power * morale(paid));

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

const landBattle = (s: GameState, army: Army, level: number, paid: number): Battle => {
  const groups = muster(army);
  const { sea } = strength(s, army, paid);
  const ashore = Math.max(1, Math.round(groups.length * Math.min(1, sea / lairFleet(level))));
  return newBattle(terrainOf(level), groups, lairBands(level), { power: perksFor(s).power * morale(paid), ashore });
};

export interface Outlook {
  forecast: Forecast;
  /** Groups that land on the first turn, out of how many. */
  ashore: number;
  groups: number;
}
let seen: { key: string; outlook: Outlook } | null = null;
/** How `army` would do against the lair if the machine led it. Remembered: the screen asks all the time. */
export function outlook(s: GameState, army: Army, paid: number): Outlook {
  const battle = landBattle(s, army, s.lair, paid);
  const key = JSON.stringify([battle, s.lair]);
  if (seen?.key === key) return seen.outlook;
  const ours = battle.troops.filter((t) => t.side === "us");
  let forecast: Forecast = "lose";
  if (ours.length) {
    const end = autoPlay(battle);
    const beaten = fallen(end, "them") / battle.troops.reduce((n, t) => n + (t.side === "them" ? t.start : 0), 0);
    forecast = end.over === "won" ? "win" : beaten > 0.5 ? "unsure" : "lose";
  }
  seen = { key, outlook: { forecast, ashore: ours.filter((t) => t.lands === 1).length, groups: ours.length } };
  return seen.outlook;
}

function decimate(army: Army, share: number): Army {
  const lost: Army = { ...NO_ARMY };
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

/** Our expedition reaches the lair: the battle waits for orders, for as long as it takes. Mutates `s`. */
export function assault(s: GameState, paid: number): void {
  const trip = s.expedition!;
  trip.battle = landBattle(s, trip.army, trip.level, paid);
}

/** The battle of the lair is over, or given up: count the fallen and sail home. Mutates `s`. */
export function conclude(s: GameState, battle: Battle, at: number): void {
  const trip = s.expedition!;
  const won = battle.over === "won";
  const left = survivors(battle);
  const lost: Army = { ...NO_ARMY };
  for (const kind of KIND_IDS) {
    lost[kind] = Math.ceil((trip.army[kind] - left[kind]) * (1 - HEALED));
    trip.army[kind] -= lost[kind];
  }
  const goods: Cost = {};
  if (won) {
    for (const [r, n] of Object.entries(lairLoot(trip.level)) as [Resource, number][])
      goods[r] = Math.round(n * perksFor(s).loot);
    s.lair = Math.min(LAIR_MAX + 1, trip.level + 1);
  }
  const count = (side: "us" | "them"): number => battle.troops.reduce((n, t) => n + (t.side === side ? t.start : 0), 0);
  file(s, { at, kind: "lair", level: trip.level, won, ours: count("us"), theirs: count("them"), lost, goods });
  const way = trip.returns - trip.strikes;
  Object.assign(trip, { battle: null, fought: true, loot: goods, leaves: at - way, returns: at + way });
}

/** Any order given to a city worth plundering draws the pirates, unless they are already on their way. */
export function wakePirates(s: GameState, now: number): void {
  if (s.raidAt || s.levels.palace < RAID_FROM) return;
  s.raidLevel = s.levels.palace - RAID_FROM + 1;
  s.raidAt = now + Math.round((RAID_DELAY[0] + RAID_DELAY[1] * chance(s)) * HOUR);
}
