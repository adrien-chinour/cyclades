import { mulberry32 } from "../core/rng.ts";
import { WORTH } from "../data/archipelago.ts";
import { capacity, type Cost, type Resource } from "../data/balance.ts";
import {
  FIRST_VISIT,
  VISIT_FROM,
  VISIT_GAP,
  VISIT_UNIT,
  VISITOR_IDS,
  visitOf,
  type Answer,
  type SequelId,
} from "../data/visitors.ts";
import { UNIT_IDS, type Unit } from "../data/war.ts";
import { HOUR, roomFor, stockAt } from "./economy.ts";
import type { GameState } from "./state.ts";

/** What an answer really gives and takes in this city. */
export interface Outcome {
  give: Cost;
  get: Cost;
  citizens: number;
  troops: [Unit, number][];
  renown: number;
  /** What the stocks lack: the visitor waits for it. */
  missing: Cost;
}

const goods = (s: GameState, units: Cost = {}): Cost =>
  Object.fromEntries(
    (Object.entries(units) as [Resource, number][]).map(([r, n]) => [
      r,
      Math.round((n * VISIT_UNIT * capacity(s.levels.palace)) / WORTH[r]),
    ]),
  );

export function outcome(s: GameState, answer: Answer, now: number): Outcome {
  const give = goods(s, answer.give);
  const missing: Cost = {};
  for (const [r, price] of Object.entries(give) as [Resource, number][]) {
    const lack = price - stockAt(s, r, now);
    if (lack > 0) missing[r] = lack;
  }
  return {
    give,
    get: goods(s, answer.get),
    citizens: Math.max(0, Math.min(roomFor(s) - s.population, Math.round(s.population * (answer.citizens ?? 0)))),
    troops: UNIT_IDS.filter((u) => answer.troops?.[u]).map((u) => [
      u,
      Math.max(1, Math.round(answer.troops![u]! * s.levels.palace)),
    ]),
    renown: answer.renown ?? 0,
    missing,
  };
}

/** The sea learns the name of the city once its palace is high enough. Mutates `s`. */
export function beckon(s: GameState, at: number): void {
  // While someone waits there is no next visit either: only a city nobody ever called at has neither.
  if (s.levels.palace >= VISIT_FROM && !s.visitor && !s.nextVisit) s.nextVisit = at + FIRST_VISIT * 60_000;
}

/** When someone next enters the bay. Nobody does while a visitor waits. */
export const nextCall = (s: GameState): number =>
  s.visitor ? Infinity : Math.min(s.nextVisit || Infinity, ...s.later.map((l) => l.at));

/** A ship drops anchor: a sequel that is due, or somebody new. Mutates `s`. */
export function moor(s: GameState, at: number): void {
  const due = s.later.findIndex((l) => l.at === at);
  if (due >= 0) {
    [{ id: s.visitor }] = s.later.splice(due, 1);
    return;
  }
  // Five is prime with the number of visitors: they all come once before one comes back.
  s.visitor = VISITOR_IDS[(s.visits * 5) % VISITOR_IDS.length];
  s.visits++;
  s.nextVisit = 0;
}

/** Applies the answer. The caller has settled the stocks and checked the price. Mutates `s`. */
export function reply(s: GameState, index: number, now: number): void {
  const answer = visitOf(s.visitor!).answers[index];
  const { give, get, citizens, troops, renown } = outcome(s, answer, now);
  for (const [r, n] of Object.entries(give) as [Resource, number][]) s.stocks[r] -= n;
  for (const [r, n] of Object.entries(get) as [Resource, number][]) s.stocks[r] += n;
  for (const [unit, n] of troops) s.army[unit] += n;
  s.population += citizens;
  s.renown += renown;
  s.visitor = null;
  const rng = mulberry32(s.visits * 6151 + s.later.length * 97 + index);
  const [least, most] = VISIT_GAP;
  // Never two ships in a row: the bay stays quiet for an hour at least.
  s.nextVisit = s.nextVisit
    ? Math.max(s.nextVisit, now + HOUR)
    : now + Math.round((least + rng() * (most - least)) * HOUR);
  s.later = s.later.map((l) => ({ ...l, at: Math.max(l.at, now + HOUR) }));
  if (answer.later) {
    const id: SequelId = answer.later[Math.floor(rng() * answer.later.length)];
    s.later.push({ id, at: now + Math.round((24 + rng() * 48) * HOUR) });
  }
}
