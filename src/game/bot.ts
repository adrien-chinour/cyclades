import { JOBS, MAX_LEVEL, type Job } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";
import { advance } from "./advance.ts";
import { assign, build, maxWorkers, offer } from "./commands.ts";
import { economy } from "./economy.ts";
import { newGame, type GameState } from "./state.ts";

const ORDER: BuildingKind[] = ["sawmill", "warehouse", "winepress", "tavern", "market", "temple", "academy", "palace"];

function staff(s: GameState, now: number): GameState {
  let next = s;
  for (const job of ["wood", "wine", "science"] as Job[]) next = assign(next, job, 0, now);
  const share: Record<Job, number> = { wood: 0.55, wine: 0.4, science: 0.1 };
  for (const job of ["wood", "wine", "science"] as Job[])
    if (next.levels[JOBS[job].building])
      next = assign(next, job, Math.min(maxWorkers(next, job), Math.round(next.population * share[job])), now);
  return next;
}

export interface Run {
  state: GameState;
  /** Palace levels with the time they were reached, in milliseconds. */
  palace: [number, number][];
  /** Share of the time without any site, until the palace is finished. */
  idle: number;
}

/** A sensible player who comes back every `every` minutes for `total` minutes: the lowest building first. */
export function play(every: number, total: number): Run {
  let s = newGame(0);
  const palace: [number, number][] = [];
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
    s = staff(s, now);
    for (let i = 0; i < 3; i++) {
      const kind = ORDER.toSorted((a, b) => offer(s, a, now).level - offer(s, b, now).level).find(
        (k) => offer(s, k, now).refusal === null,
      );
      if (kind) s = build(s, kind, now);
    }
  }
  if (!Number.isFinite(economy(s).happiness)) throw new Error("bonheur non fini");
  return { state: s, palace, idle: idle / Math.max(1, visits) };
}
