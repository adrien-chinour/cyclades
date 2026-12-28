import { costOf, type Cost } from "../data/balance.ts";
import { newGame, type GameState, type Site } from "../game/state.ts";
import { NEW_GOALS, WAR_GOALS } from "../game/goals.ts";
import { beckon } from "../game/visitors.ts";
import { NO_ARMY } from "../data/war.ts";
import { shift } from "../game/advance.ts";

export const SAVE_KEY = "cyclades.save";
export const SAVE_VERSION = 10;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Doc = { v: number; savedAt: number; state: unknown };

/** Version 1 had neither discount nor goods from other islands. */
const V1_COST = ({ kind, level }: Site): Cost => {
  const { wood, wine, gold } = costOf(kind, level);
  return Object.fromEntries(Object.entries({ wood, wine, gold }).filter(([, price]) => price !== undefined));
};

/** Fields a new version adds, taken from a new game, and the objectives it inserts before the current one. */
const adding =
  (from: number, ...keys: (keyof GameState)[]) =>
  (old: unknown): unknown => {
    const s = old as GameState;
    const fresh = newGame(0);
    const more = NEW_GOALS.filter((g) => g.v === from + 1 && s.goals > g.at).reduce((n, g) => n + g.count, 0);
    return { ...s, ...Object.fromEntries(keys.map((k) => [k, fresh[k]])), goals: s.goals + more };
  };

/** `MIGRATIONS[n]` turns the state of version n into version n + 1. */
const MIGRATIONS: Record<number, (state: unknown) => unknown> = {
  // Research, voyages, objectives, three more goods; a site remembers what was paid.
  1: (old) => {
    const s = old as GameState;
    const { stocks, research, voyages, trips, goals } = newGame(0);
    return {
      ...s,
      stocks: { ...stocks, ...s.stocks },
      queue: s.queue.map((site) => ({ ...site, paid: V1_COST(site) })),
      research,
      voyages,
      trips,
      goals,
    };
  },
  // Colonies and war: a fifth branch, and five objectives inserted before the last ones.
  2: (old) => {
    const s = old as GameState;
    const { colonies, army, training, expedition, raidAt, raidLevel, repelled, lair, battles, reports } = newGame(0);
    return {
      ...s,
      research: {
        ...s.research,
        war: 0,
      },
      goals: s.goals > WAR_GOALS.at ? s.goals + WAR_GOALS.count : s.goals,
      colonies,
      army,
      training,
      expedition,
      raidAt,
      raidLevel,
      repelled,
      lair,
      battles,
      reports,
    };
  },
  3: adding(3, "odyssey", "odysseys", "relics", "shown"),
  4: adding(4, "age", "god", "godAge"),
  // Six more kinds of buildings.
  5: (old) => {
    const s = adding(5, "plots")(old) as GameState;
    return { ...s, levels: { ...newGame(0).levels, ...s.levels } };
  },
  // Visitors: a city already known at sea gets its first one soon.
  6: (old) => {
    const s = adding(6, "visitor", "nextVisit", "visits", "later", "renown")(old) as GameState;
    beckon(s, s.at);
    return s;
  },
  7: adding(7, "wonder"),
  8: adding(8, "site", "lineage"),
  // Riders, and lairs fought turn by turn: an expedition on its way will find its battle waiting.
  9: (old) => {
    const s = old as GameState;
    return {
      ...s,
      army: { ...NO_ARMY, ...s.army },
      expedition: s.expedition && { ...s.expedition, army: { ...NO_ARMY, ...s.expedition.army }, battle: null },
      reports: s.reports.map((r) => ({ ...r, lost: { ...NO_ARMY, ...r.lost } })),
    };
  },
};

export interface Loaded {
  state: GameState;
  /** Last time the game was seen, or null for a new game. */
  savedAt: number | null;
}

/** Same shape as a new game, with finite numbers everywhere: enough to never start on a broken state. */
function looksRight(value: unknown, model: unknown): boolean {
  // Empty at the start: an object or a name later on.
  if (model === null) return value === null || typeof value === "object" || typeof value === "string";
  if (Array.isArray(model)) return Array.isArray(value);
  if (typeof model === "number") return typeof value === "number" && Number.isFinite(value);
  if (typeof model !== "object") return typeof value === typeof model;
  if (typeof value !== "object" || value === null) return false;
  return Object.entries(model).every(([key, m]) => looksRight((value as Record<string, unknown>)[key], m));
}

function parse(text: string, now: number): Loaded | null {
  try {
    return readDoc(JSON.parse(text) as Doc, now);
  } catch {
    return null;
  }
}

/** Reads a saved document. Null when it is damaged or comes from a newer game. */
export function readDoc(doc: Doc, now: number): Loaded | null {
  try {
    if (!(doc.v <= SAVE_VERSION)) return null;
    let state = doc.state;
    for (let v = doc.v; v < SAVE_VERSION; v++) state = MIGRATIONS[v](state);
    if (!looksRight(state, newGame(0))) return null;
    const game = state as GameState;
    // The clock went back since: resume from the save instead of freezing until it catches up.
    const ahead = doc.savedAt - now;
    return ahead > 0 ? { state: shift(game, -ahead), savedAt: now } : { state: game, savedAt: doc.savedAt };
  } catch {
    return null;
  }
}

/** Loads the game, or starts one. An unreadable save is set aside, never erased. */
export function load(store: Store, now: number): Loaded {
  const text = store.getItem(SAVE_KEY);
  if (text === null) return { state: newGame(now), savedAt: null };
  const loaded = parse(text, now);
  if (loaded) return loaded;
  store.setItem(`${SAVE_KEY}.illisible.${now}`, text);
  return { state: newGame(now), savedAt: null };
}

/**
 * The save in the store, if it is newer than `known`. Storage events may arrive late (the page that was just
 * reloaded still announces its last write), so what they carry is never trusted.
 */
export function newer(store: Store, known: number, now: number): Loaded | null {
  const text = store.getItem(SAVE_KEY);
  const loaded = text === null ? null : parse(text, now);
  return loaded?.savedAt && loaded.savedAt > known ? loaded : null;
}

/** False when the browser refuses to store (private mode, full disk). */
export function save(store: Store, state: GameState, now: number): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, savedAt: now, state } satisfies Doc));
    return true;
  } catch {
    return false;
  }
}
