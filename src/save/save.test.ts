import { describe, expect, it } from "vite-plus/test";
import { setOut } from "../game/commands.ts";
import { GOALS } from "../game/goals.ts";
import { advance } from "../game/advance.ts";
import { newGame, type GameState } from "../game/state.ts";
import { load, newer, save, SAVE_KEY, SAVE_VERSION } from "./save.ts";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("la sauvegarde", () => {
  it("relit ce qu’elle a écrit", () => {
    const store = memory();
    const state = { ...newGame(1000), population: 33 };
    expect(save(store, state, 5000)).toBe(true);
    expect(load(store, 9000)).toEqual({ state, savedAt: 5000 });
  });

  it("relit une cité dont tous les champs facultatifs sont remplis", () => {
    const store = memory();
    let state: GameState = { ...newGame(1000), god: "hermes", relics: ["oar"], shown: ["oar"] };
    state.levels = { ...state.levels, palace: 10, harbor: 8 };
    state.stocks = { ...state.stocks, wine: 90_000, gold: 90_000 };
    state = setOut(state, 1000);
    expect(state.odyssey).not.toBeNull();
    save(store, state, 5000);
    expect(load(store, 9000)).toEqual({ state, savedAt: 5000 });
  });

  it("reprend une partie de la version 1, chantiers compris", () => {
    const { research, voyages, trips, goals, ...rest } = newGame(1000);
    const { marble, crystal, sulphur, ...stocks } = rest.stocks;
    expect([research, voyages, trips, goals, marble, crystal, sulphur]).toHaveLength(7);
    const site = { kind: "palace", level: 5, duration: 9 };
    const old = { ...rest, stocks: { ...stocks, wood: 77 }, population: 51, queue: [site], siteEnds: 1009 };
    const { state } = load(memory({ [SAVE_KEY]: JSON.stringify({ v: 1, savedAt: 1000, state: old }) }), 1000);
    expect(state).toMatchObject({ population: 51, goals: 0, stocks: { wood: 77, marble: 0 }, trips: { naxos: 0 } });
    expect(state.queue[0]).toEqual({ ...site, paid: { wood: 657, wine: 113 } });
  });

  it("reprend une cité d’avant les colonies, à l’objectif suivant", () => {
    const s = { ...newGame(0), goals: 16 } as Record<string, unknown>;
    const { war: _, ...research } = newGame(0).research;
    for (const key of [
      "colonies",
      "army",
      "training",
      "expedition",
      "raidAt",
      "raidLevel",
      "repelled",
      "lair",
      "battles",
      "reports",
    ])
      delete s[key];
    const store = memory({ [SAVE_KEY]: JSON.stringify({ v: 2, savedAt: 1, state: { ...s, research } }) });
    expect(load(store, 1).state).toEqual({ ...newGame(0), goals: 23 });
  });

  it("reprend une cité d’avant les odyssées, sans lui faire sauter d’objectif", () => {
    const old = newGame(0) as Partial<GameState>;
    for (const key of [
      "odyssey",
      "odysseys",
      "relics",
      "shown",
      "age",
      "god",
      "godAge",
      "plots",
      "visitor",
      "nextVisit",
      "visits",
      "later",
      "renown",
      "wonder",
      "site",
      "lineage",
    ] as const)
      delete old[key];
    const { palace, sawmill, harbor, ...rest } = newGame(0).levels;
    expect(Object.values(rest).every((l) => l === 0)).toBe(true);
    old.levels = { palace, sawmill, harbor } as GameState["levels"];
    const read = (goals: number) =>
      load(memory({ [SAVE_KEY]: JSON.stringify({ v: 3, savedAt: 1, state: { ...old, goals } }) }), 1).state;
    expect(read(5)).toEqual({ ...newGame(0), goals: 5 });
    expect(GOALS[read(23).goals].text).toBe("Rapporter une relique");
    expect(GOALS[read(24).goals].text).toBe("Prendre 8 repaires de pirates");
  });

  it("promet un visiteur à une cité déjà connue en mer", () => {
    const { visitor, nextVisit, visits, later, renown, ...old } = newGame(1000);
    expect([visitor, nextVisit, visits, later, renown]).toHaveLength(5);
    old.levels = { ...old.levels, palace: 8 };
    const { state } = load(memory({ [SAVE_KEY]: JSON.stringify({ v: 6, savedAt: 1000, state: old }) }), 1000);
    expect(state).toMatchObject({ visitor: null, nextVisit: 1000 + 20 * 60_000 });
  });

  it("donne des cavaliers et une bataille à une expédition partie avant eux", () => {
    const store = memory();
    const { rider: _, ...army } = newGame(0).army;
    const trip = {
      army: { ...army, hoplite: 9, trireme: 2 },
      level: 3,
      leaves: 0,
      strikes: 3e5,
      returns: 6e5,
      fought: false,
      loot: {},
    };
    const report = { at: 1, kind: "raid", level: 1, won: true, ours: 9, theirs: 4, lost: army, goods: {} };
    const state = { ...newGame(0), army: { ...army, hoplite: 4 }, expedition: trip, reports: [report] };
    store.setItem(SAVE_KEY, JSON.stringify({ v: 9, savedAt: 0, state }));
    const { state: read } = load(store, 10);
    expect(read.army).toEqual({ hoplite: 4, archer: 0, rider: 0, trireme: 0 });
    expect(read.reports[0].lost.rider).toBe(0);
    expect(advance(read, 1e9).expedition!.battle!.troops.length).toBeGreaterThan(2);
  });

  it("relit une deuxième cité", () => {
    const store = memory();
    const state = { ...newGame(1000), site: 2, lineage: [{ site: 0, population: 700, heritage: "sages" as const }] };
    save(store, state, 5000);
    expect(load(store, 9000)).toEqual({ state, savedAt: 5000 });
  });

  it("commence une partie quand il n’y en a pas", () => {
    expect(load(memory(), 7)).toEqual({ state: newGame(7), savedAt: null });
  });

  it("met de côté une sauvegarde illisible ou plus récente que le jeu", () => {
    const broken = JSON.stringify({ v: SAVE_VERSION, savedAt: 1, state: { ...newGame(0), population: null } });
    const newer = JSON.stringify({ v: SAVE_VERSION + 1, savedAt: 1, state: newGame(0) });
    for (const text of ["{oups", "null", broken, newer]) {
      const store = memory({ [SAVE_KEY]: text });
      expect(load(store, 50).savedAt).toBeNull();
      expect([...store.data.values()]).toContain(text);
      expect(store.data.size).toBe(2);
    }
  });

  it("reprend sans gel quand l’horloge avait de l’avance", () => {
    const store = memory();
    save(store, { ...newGame(900_000), siteEnds: 960_000 }, 1_000_000);
    const { state } = load(store, 400_000);
    expect(state.at).toBe(300_000);
    expect(state.siteEnds).toBe(360_000);
  });

  it("ne suit un autre onglet que s’il a joué plus récemment", () => {
    const store = memory();
    const state = { ...newGame(1000), population: 33 };
    save(store, state, 5000);
    expect(newer(store, 4000, 9000)).toEqual({ state, savedAt: 5000 });
    expect(newer(store, 5000, 9000)).toBeNull();
    expect(newer(memory(), 0, 9000)).toBeNull();
  });

  it("dit quand le navigateur refuse d’écrire", () => {
    const full = {
      ...memory(),
      setItem: () => {
        throw new Error("plein");
      },
    };
    expect(save(full, newGame(0), 0)).toBe(false);
  });
});
