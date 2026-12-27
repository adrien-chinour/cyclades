import { ISLAND_IDS, ISLANDS, WORTH } from "../data/archipelago.ts";
import { JOBS, MAX_LEVEL, type Job } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";
import { BRANCH_IDS } from "../data/research.ts";
import { advance } from "./advance.ts";
import { assign, build, claim, deal, fleet, learn, maxWorkers, offer, sail } from "./commands.ts";
import { stockAt } from "./economy.ts";
import { GOALS } from "./goals.ts";
import { newGame, type GameState } from "./state.ts";

const ORDER: BuildingKind[] = [
  "sawmill",
  "warehouse",
  "winepress",
  "tavern",
  "market",
  "academy",
  "harbor",
  "temple",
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

/** Sends every idle ship for what the coming levels lack most. */
function trade(s: GameState, now: number): GameState {
  let next = s;
  const free = fleet(s) - s.voyages.length;
  if (free <= 0) return s;
  const costs = ORDER.map((k) => offer(s, k, now).cost);
  const open = ISLAND_IDS.filter((k) => ISLANDS[k].harbor <= s.levels.harbor && ISLANDS[k].sells !== "wood");
  for (let i = 0; i < free; i++) {
    const need = open.map((id) => {
      const r = ISLANDS[id].sells;
      const due = costs.reduce((sum, cost) => sum + (cost[r] ?? 0), 0);
      const coming = next.voyages.reduce((sum, v) => sum + (v.resource === r ? v.amount : 0), 0);
      return { id, value: (due - stockAt(next, r, now) - coming) * WORTH[r] };
    });
    const best = need.toSorted((a, b) => b.value - a.value)[0];
    if (!best || best.value <= 0) return next;
    const [a, b] = ISLANDS[best.id].takes;
    const gives = stockAt(next, a, now) * WORTH[a] > stockAt(next, b, now) * WORTH[b] ? a : b;
    next = sail(next, best.id, gives, deal(next, best.id, gives, now).most * 0.5, now);
  }
  return next;
}

export interface Run {
  state: GameState;
  /** Palace levels with the time they were reached, in milliseconds. */
  palace: [number, number][];
  /** Objectives with the time they were rewarded. */
  goals: [string, number][];
  /** Share of the visits that found no site at work, until the palace is finished. */
  idle: number;
}

/** A sensible player who comes back every `every` minutes for `total` minutes: the lowest building first. */
export function play(every: number, total: number): Run {
  let s = newGame(0);
  const palace: [number, number][] = [];
  const goals: [string, number][] = [];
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
    s = staff(s, now);
    for (const branch of BRANCH_IDS.toSorted((a, b) => s.research[a] - s.research[b])) s = learn(s, branch, now);
    for (let i = 0; i < 6; i++) {
      const next = ORDER.map((kind) => ({ kind, ...offer(s, kind, now) }))
        .filter((o) => o.refusal === null)
        .toSorted((a, b) => a.level - b.level)[0];
      if (!next) break;
      s = build(s, next.kind, now);
    }
    s = trade(s, now);
  }
  return { state: s, palace, goals, idle: idle / Math.max(1, visits) };
}
