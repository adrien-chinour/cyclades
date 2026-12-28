import { GODS } from "../data/ages.ts";
import type { Perks } from "../data/research.ts";
import { BRANCH_IDS, perksOf } from "../data/research.ts";
import { UNIQUE_IDS, UNIQUES } from "../data/unique.ts";
import { HERITAGES, SITES } from "../data/sites.ts";
import { RELICS } from "../data/odyssey.ts";
import { RENOWN_MOST } from "../data/visitors.ts";
import { STAGE_PERKS, STAGES, WONDER_PERKS } from "../data/wonder.ts";
import type { GameState } from "./state.ts";

/** However many bonuses add up, nothing becomes free or instant. */
const FLOOR: Partial<Perks> = { cost: 0.5, buildTime: 0.4, sailTime: 0.4, upkeep: 0.3, danger: 0.2 };

export const scaled = (perks: Partial<Perks>, by: number): Partial<Perks> =>
  Object.fromEntries(Object.entries(perks).map(([name, value]) => [name, value * by]));

/** Everything that changes the rules of a city, beyond its research. */
const sources = (s: GameState): Partial<Perks>[] => [
  ...s.shown.map((id) => RELICS[id].perks),
  ...UNIQUE_IDS.filter((k) => s.levels[k]).map((k) => scaled(UNIQUES[k].perks, s.levels[k])),
  SITES[s.site].perks,
  ...s.lineage.map((elder) => HERITAGES[elder.heritage].perks),
  { mood: Math.min(RENOWN_MOST, s.renown) },
  scaled(STAGE_PERKS, s.wonder.stage),
  ...(s.wonder.stage === STAGES.length ? [WONDER_PERKS] : []),
  ...(s.god ? [GODS[s.god].perks] : []),
];
const keyOf = (s: GameState): string =>
  `${BRANCH_IDS.map((b) => s.research[b]).join("")}|${s.shown.join()}|${s.god}|${UNIQUE_IDS.map((k) => s.levels[k]).join("")}|${s.renown}|${s.wonder.stage}|${s.site}|${s.lineage.map((l) => l.heritage).join()}`;

const known = new Map<string, Perks>();

/** Sum of all the bonuses of the city. Read many times per second, so each combination is computed once. */
export function perksFor(s: GameState): Perks {
  const key = keyOf(s);
  const cached = known.get(key);
  if (cached) return cached;
  const out = { ...perksOf(s.research) };
  for (const perks of sources(s))
    for (const [name, value] of Object.entries(perks) as [keyof Perks, number][]) out[name] += value;
  for (const [name, least] of Object.entries(FLOOR) as [keyof Perks, number][]) out[name] = Math.max(least, out[name]);
  known.set(key, out);
  return out;
}
