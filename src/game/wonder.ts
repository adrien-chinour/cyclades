import { RESOURCES, type Cost } from "../data/balance.ts";
import { STAGES, WONDER_FROM } from "../data/wonder.ts";
import { HOUR, stockAt } from "./economy.ts";
import type { GameState } from "./state.ts";

export const wonderOpen = (s: GameState): boolean => s.levels.palace >= WONDER_FROM && s.wonder.stage < STAGES.length;

/** What the current stage still needs. Empty while it is being built, and once all is done. */
export function wanting(s: GameState): Cost {
  const out: Cost = {};
  if (!wonderOpen(s) || s.wonder.ends) return out;
  const { cost } = STAGES[s.wonder.stage];
  for (const r of RESOURCES) {
    const left = (cost[r] ?? 0) - (s.wonder.given[r] ?? 0);
    if (left > 0) out[r] = left;
  }
  return out;
}

/** What `share` of the stocks would bring to the site now. */
export function gift(s: GameState, share: number, now: number): Cost {
  const out: Cost = {};
  const need = wanting(s);
  for (const r of RESOURCES) {
    const n = Math.floor(Math.min(need[r] ?? 0, stockAt(s, r, now) * share));
    if (n > 0) out[r] = n;
  }
  return out;
}

/** Brings goods to the site; the work starts by itself with the last of them. Mutates `s`, whose stocks are settled. */
export function carry(s: GameState, goods: Cost, now: number): void {
  for (const r of RESOURCES) {
    const n = goods[r] ?? 0;
    if (!n) continue;
    s.stocks[r] -= n;
    s.wonder.given[r] = (s.wonder.given[r] ?? 0) + n;
  }
  if (!Object.keys(wanting(s)).length) s.wonder.ends = now + STAGES[s.wonder.stage].hours * HOUR;
}

/** A stage is finished. Mutates `s`. */
export function raised(s: GameState): void {
  s.wonder = { stage: s.wonder.stage + 1, given: {}, ends: 0 };
}
