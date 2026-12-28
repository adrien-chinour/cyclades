import {
  CELLS,
  CHARGE,
  CLUMSY,
  COVER,
  distance,
  GROUPS,
  GUARD,
  HILL_RANGE,
  KINDS,
  LANDING,
  LAST_TURN,
  NEIGHBOURS,
  STRONG,
  WEAK,
  TERRAINS,
  type Band,
  type Kind,
  type Terrain,
} from "../data/tactics.ts";

/** Rules of a turn-based battle. Pure: every order returns a new battle and what happened, in order. */

export type Side = "us" | "them";
export interface Troop {
  id: number;
  side: Side;
  kind: Kind;
  /** Health left in the whole group. */
  health: number;
  /** Soldiers at the start. */
  start: number;
  at: number;
  /** Cells walked this turn; a group walks once. */
  steps: number;
  walked: boolean;
  /** Has struck or stands guard: nothing left to do this turn. */
  done: boolean;
  guard: boolean;
  /** Has already struck back since its last turn. */
  answered: boolean;
  holds: boolean;
  /** Turn it lands on. */
  lands: number;
}
export interface Battle {
  /** Index in TERRAINS. */
  terrain: number;
  /** The groups are ashore; before that they can still change places. */
  landed: boolean;
  /** What discoveries, relics and unpaid wages make of our blows. */
  power: number;
  turn: number;
  side: Side;
  troops: Troop[];
  over: "won" | "lost" | null;
}

export type Happening =
  | { type: "walk"; id: number; path: number[] }
  | { type: "hit"; id: number; target: number; killed: number; left: number; shot: boolean; back: boolean }
  | { type: "guard"; id: number }
  | { type: "land"; id: number };
export interface Result {
  battle: Battle;
  happened: Happening[];
}

export const fieldOf = (b: Battle): Terrain => TERRAINS[b.terrain];
export const soldiers = (t: Troop): number => Math.ceil(t.health / KINDS[t.kind].health - 1e-6);
export const present = (b: Battle, side?: Side): Troop[] =>
  b.troops.filter((t) => t.health > 0 && t.lands <= b.turn && (!side || t.side === side));
export const troopAt = (b: Battle, at: number): Troop | undefined => present(b).find((t) => t.at === at);
const byId = (b: Battle, id: number): Troop => b.troops.find((t) => t.id === id)!;

export interface Muster {
  kind: Kind;
  count: number;
}

const KIND_ORDER: readonly Kind[] = ["hoplite", "archer", "rider"];
/** Splits an army into groups of about the same size, at most five. */
export function muster(army: Record<Kind, number>): Muster[] {
  const kinds = KIND_ORDER.filter((k) => army[k] > 0);
  const total = kinds.reduce((sum, k) => sum + army[k], 0);
  const wanted = Math.min(total, GROUPS, Math.max(kinds.length, Math.round(total / 4)));
  const split = new Map(kinds.map((k) => [k, 1]));
  for (let n = kinds.length; n < wanted; n++) {
    const largest = kinds.reduce((x, y) => (army[y] / split.get(y)! > army[x] / split.get(x)! ? y : x));
    split.set(largest, split.get(largest)! + 1);
  }
  return kinds.flatMap((kind) => {
    const n = split.get(kind)!;
    return Array.from({ length: n }, (_, i) => ({ kind, count: Math.floor((army[kind] + i) / n) }));
  });
}

/** `ashore`: groups that land on the first turn; the others follow on the second. */
export function newBattle(
  terrain: number,
  ours: readonly Muster[],
  theirs: readonly Band[],
  { power = 1, ashore = GROUPS }: { power?: number; ashore?: number } = {},
): Battle {
  const troop = (id: number, side: Side, { kind, count }: Muster, at: number): Troop => ({
    id,
    side,
    kind,
    health: count * KINDS[kind].health,
    start: count,
    at,
    steps: 0,
    walked: false,
    done: false,
    guard: false,
    answered: false,
    holds: false,
    lands: 1,
  });
  return {
    terrain,
    landed: false,
    power,
    turn: 1,
    side: "us",
    troops: [
      ...ours.map((g, i) => ({ ...troop(i, "us", g, LANDING[i]), lands: i < ashore ? 1 : 2 })),
      ...theirs.map((f, i) => ({ ...troop(100 + i, "them", f, f.at), holds: f.holds })),
    ],
    over: null,
  };
}

/** Before landing: two groups change places, and with them the turn they land on. */
export function swap(b: Battle, one: number, other: number): Battle {
  const [x, y] = [byId(b, one), byId(b, other)];
  if (b.landed || x.side !== "us" || y.side !== "us") return b;
  return edit(
    b,
    new Map([
      [one, { at: y.at, lands: y.lands }],
      [other, { at: x.at, lands: x.lands }],
    ]),
  );
}
export const land = (b: Battle): Battle => ({ ...b, landed: true });

/** Cells a group can walk to, with the way there. Its own cell is included. */
export function reach(b: Battle, t: Troop): Map<number, number[]> {
  const ways = new Map<number, number[]>([[t.at, [t.at]]]);
  if (t.walked || t.done) return ways;
  const { rocks } = fieldOf(b);
  const others = present(b).filter((o) => o.id !== t.id);
  const foes = new Set(others.filter((o) => o.side !== t.side).map((o) => o.at));
  // Hoplites hold whoever comes next to them.
  const held = new Set(
    others.filter((o) => o.side !== t.side && o.kind === "hoplite").flatMap((o) => NEIGHBOURS[o.at]),
  );
  let edge = [t.at];
  for (let step = 0; step < KINDS[t.kind].move; step++) {
    const next: number[] = [];
    for (const from of edge) {
      if (from !== t.at && held.has(from)) continue;
      for (const to of NEIGHBOURS[from]) {
        if (ways.has(to) || rocks.includes(to) || foes.has(to)) continue;
        ways.set(to, [...ways.get(from)!, to]);
        next.push(to);
      }
    }
    edge = next;
  }
  for (const o of others) if (o.side === t.side) ways.delete(o.at);
  return ways;
}

const onHill = (b: Battle, at: number): boolean => fieldOf(b).hills.includes(at);
export const rangeOf = (b: Battle, t: Troop, at = t.at): number =>
  KINDS[t.kind].range + (t.kind === "archer" && onHill(b, at) ? HILL_RANGE : 0);

export const matchup = (a: Kind, b: Kind): number => (KINDS[a].beats === b ? STRONG : KINDS[b].beats === a ? WEAK : 1);

function damage(b: Battle, from: Troop, to: Troop, shot: boolean): number {
  let d = soldiers(from) * KINDS[from.kind].damage * matchup(from.kind, to.kind);
  if (from.side === "us") d *= b.power;
  if (from.kind === "archer" && !shot) d *= CLUMSY;
  if (from.kind === "rider") d *= 1 + CHARGE * from.steps;
  if (onHill(b, to.at)) d *= COVER;
  if (to.guard) d *= GUARD;
  return Math.min(to.health, d);
}

export interface Forecast {
  shot: boolean;
  /** Soldiers lost by the target, then by the attacker. */
  killed: number;
  lost: number;
  dealt: number;
  taken: number;
  /** The target strikes back. */
  answered: boolean;
}

/** What a strike would do, exactly. `at` and `steps`: where the attacker would strike from. */
export function forecast(
  b: Battle,
  attacker: Troop,
  target: Troop,
  at = attacker.at,
  steps = attacker.steps,
): Forecast {
  const from = { ...attacker, at, steps };
  const shot = from.kind === "archer" && distance(at, target.at) > 1;
  const dealt = damage(b, from, target, shot);
  const hurt = { ...target, health: target.health - dealt, steps: 0 };
  const answered = !shot && hurt.health > 0 && !target.answered;
  const taken = answered ? damage(b, hurt, from, false) : 0;
  return {
    shot,
    dealt,
    taken,
    answered,
    killed: soldiers(target) - soldiers(hurt),
    lost: soldiers(from) - soldiers({ ...from, health: from.health - taken }),
  };
}

export interface Strike {
  target: number;
  /** Cell it is struck from. */
  from: number;
  path: number[];
}

/** Every strike a group can make this turn, walking first if need be. */
export function strikes(b: Battle, t: Troop): Strike[] {
  if (t.done) return [];
  const foes = present(b).filter((o) => o.side !== t.side);
  return [...reach(b, t)].flatMap(([from, path]) =>
    foes.filter((o) => distance(from, o.at) <= rangeOf(b, t, from)).map((o) => ({ target: o.id, from, path })),
  );
}

/** How good a strike looks: soldiers lost on each side, and what the group leaves itself open to. */
function worth(b: Battle, t: Troop, s: Strike): number {
  const target = byId(b, s.target);
  const f = forecast(b, t, target, s.from, s.path.length > 1 ? s.path.length - 1 : t.steps);
  const near = present(b).filter((o) => o.side !== t.side && o.id !== s.target && distance(o.at, s.from) === 1).length;
  return (
    (f.dealt / KINDS[target.kind].health) * (target.kind === "archer" ? 1.2 : 1) +
    (f.dealt >= target.health ? 5 : 0) -
    (f.taken / KINDS[t.kind].health) * 0.8 -
    near * (t.kind === "archer" ? 4 : 1) +
    (t.kind === "archer" ? distance(s.from, target.at) * 0.8 : 0) +
    (onHill(b, s.from) ? 2 : 0) -
    s.path.length * 0.05
  );
}

/** Best way for a group to strike one target. */
export function bestStrike(b: Battle, t: Troop, target: number): Strike | null {
  const all = strikes(b, t).filter((s) => s.target === target);
  return all.length ? all.reduce((x, y) => (worth(b, t, y) > worth(b, t, x) ? y : x)) : null;
}

const edit = (b: Battle, changes: Map<number, Partial<Troop>>): Battle => ({
  ...b,
  troops: b.troops.map((t) => (changes.has(t.id) ? { ...t, ...changes.get(t.id) } : t)),
});

export function walk(b: Battle, id: number, to: number): Result {
  const t = byId(b, id);
  const path = reach(b, t).get(to);
  if (b.over || t.side !== b.side || !path || path.length < 2) return { battle: b, happened: [] };
  return {
    battle: edit(b, new Map([[id, { at: to, steps: path.length - 1, walked: true }]])),
    happened: [{ type: "walk", id, path }],
  };
}

export function guard(b: Battle, id: number): Result {
  const t = byId(b, id);
  if (b.over || t.side !== b.side || t.done) return { battle: b, happened: [] };
  return { battle: edit(b, new Map([[id, { guard: true, done: true }]])), happened: [{ type: "guard", id }] };
}

export function strike(b: Battle, id: number, s: Strike): Result {
  const moved = s.from === byId(b, id).at ? { battle: b, happened: [] } : walk(b, id, s.from);
  const t = byId(moved.battle, id);
  const target = byId(moved.battle, s.target);
  if (b.over || t.side !== b.side || t.done || t.at !== s.from || target.health <= 0)
    return { battle: b, happened: [] };
  if (distance(t.at, target.at) > rangeOf(moved.battle, t)) return { battle: b, happened: [] };
  const f = forecast(moved.battle, t, target);
  const after = edit(
    moved.battle,
    new Map<number, Partial<Troop>>([
      [id, { health: t.health - f.taken, done: true, walked: true }],
      [target.id, { health: target.health - f.dealt, answered: target.answered || f.answered }],
    ]),
  );
  const happened: Happening[] = [
    ...moved.happened,
    {
      type: "hit",
      id,
      target: target.id,
      killed: f.killed,
      left: soldiers(byId(after, target.id)),
      shot: f.shot,
      back: false,
    },
  ];
  if (f.answered)
    happened.push({
      type: "hit",
      id: target.id,
      target: id,
      killed: f.lost,
      left: soldiers(byId(after, id)),
      shot: false,
      back: true,
    });
  return { battle: settle(after), happened };
}

function settle(b: Battle): Battle {
  const alive = (side: Side): boolean => b.troops.some((t) => t.side === side && t.health > 0);
  if (!alive("them")) return { ...b, over: "won" };
  return alive("us") ? b : { ...b, over: "lost" };
}

/** Hands over to the other side. The new turn begins with the player's. */
export function endTurn(b: Battle): Result {
  if (b.over) return { battle: b, happened: [] };
  const side: Side = b.side === "us" ? "them" : "us";
  const turn = b.turn + (side === "us" ? 1 : 0);
  if (turn > LAST_TURN) return { battle: { ...b, over: "lost" }, happened: [] };
  const next: Battle = {
    ...b,
    side,
    turn,
    troops: b.troops.map((t) =>
      t.side === side ? { ...t, steps: 0, walked: false, done: false, guard: false, answered: false } : t,
    ),
  };
  const happened: Happening[] = [];
  if (side === "us")
    for (const t of next.troops)
      if (t.side === "us" && t.lands === turn && turn > 1) {
        // Its place on the beach may be taken: the nearest free cell will do.
        const taken = new Set(
          present(next)
            .filter((o) => o.id !== t.id)
            .map((o) => o.at),
        );
        const free = Array.from({ length: CELLS }, (_, i) => i).filter(
          (c) => !taken.has(c) && !fieldOf(b).rocks.includes(c),
        );
        t.at = free.reduce((x, y) => (distance(y, t.at) < distance(x, t.at) ? y : x));
        happened.push({ type: "land", id: t.id });
      }
  return { battle: next, happened };
}

/** Steps to every cell around rocks, whoever stands there. */
function walkFrom(b: Battle, start: number): number[] {
  const steps = Array.from({ length: CELLS }, () => 99);
  steps[start] = 0;
  const queue = [start];
  for (const from of queue)
    for (const to of NEIGHBOURS[from])
      if (steps[to] === 99 && !fieldOf(b).rocks.includes(to)) {
        steps[to] = steps[from] + 1;
        queue.push(to);
      }
  return steps;
}

const ORDER: Record<Kind, number> = { archer: 0, rider: 1, hoplite: 2 };
/** Pirates who hold their ground come out when someone is this near, or after this turn. */
const ALERT = 3;
const PATIENCE = 4;

/** Plays one group of the side whose turn it is, or ends the turn. Used by the pirates and by automatic battles. */
export function autoStep(b: Battle): Result {
  const waiting = present(b, b.side).filter((t) => !t.done);
  if (b.over || !waiting.length) return endTurn(b);
  const t = waiting.reduce((x, y) => (ORDER[y.kind] < ORDER[x.kind] ? y : x));
  const options = strikes(b, t).map((s) => ({ s, w: worth(b, t, s) }));
  const best = options.length ? options.reduce((x, y) => (y.w > x.w ? y : x)) : null;
  if (best && best.w > 0) return strike(b, t.id, best.s);
  const foes = present(b).filter((o) => o.side !== t.side);
  const nearest = Math.min(...foes.map((o) => distance(o.at, t.at)));
  if (t.walked || !foes.length || (t.holds && nearest > ALERT && b.turn < PATIENCE)) return guard(b, t.id);
  // Nothing to strike: towards the foe it handles best.
  const goal = foes
    .map((o) => ({ steps: walkFrom(b, o.at), bias: (1 - matchup(t.kind, o.kind)) * 4 }))
    .reduce((x, y) => (y.steps[t.at] + y.bias < x.steps[t.at] + x.bias ? y : x));
  const [to] = [...reach(b, t)].reduce((x, y) => (goal.steps[y[0]] < goal.steps[x[0]] ? y : x));
  if (to === t.at) return guard(b, t.id);
  const moved = walk(b, t.id, to);
  const stop = guard(moved.battle, t.id);
  return { battle: stop.battle, happened: moved.happened };
}

/** The whole battle, both sides played by the machine. */
export function autoPlay(b: Battle): Battle {
  let now = land(b);
  for (let i = 0; i < 1000 && !now.over; i++) now = autoStep(now).battle;
  return now;
}

/** Soldiers a side has lost. */
export const fallen = (b: Battle, side: Side): number =>
  b.troops.filter((t) => t.side === side).reduce((n, t) => n + t.start - Math.max(0, soldiers(t)), 0);

/** Soldiers of ours still standing, by kind. */
export function survivors(b: Battle): Record<Kind, number> {
  const left: Record<Kind, number> = { hoplite: 0, archer: 0, rider: 0 };
  for (const t of b.troops) if (t.side === "us") left[t.kind] += Math.max(0, soldiers(t));
  return left;
}
