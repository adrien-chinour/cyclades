import { describe, expect, it } from "vite-plus/test";
import { LAIR_MAX } from "../data/war.ts";
import {
  cell,
  distance,
  GROUPS,
  KIND_IDS,
  lairBands,
  LANDING,
  LAST_TURN,
  NEIGHBOURS,
  terrainOf,
  TERRAINS,
  type Kind,
} from "../data/tactics.ts";
import {
  autoPlay,
  autoStep,
  endTurn,
  forecast,
  land,
  muster,
  swap,
  newBattle,
  reach,
  soldiers,
  strike,
  strikes,
  walk,
  type Battle,
  type Troop,
} from "./tactics.ts";

/** A battle with only these groups, on the first field. */
const with_ = (...troops: Partial<Troop>[]): Battle => {
  const base = newBattle(0, [], []);
  return {
    ...base,
    troops: troops.map((t, id) => {
      const kind = t.kind ?? "hoplite";
      const one = newBattle(0, [{ kind, count: 20 }], []).troops[0];
      return { ...one, id, ...t };
    }),
  };
};

/** `size` soldiers in each group, against a lair. */
const against = (lair: number, kinds: Kind[], size = 20, ashore = GROUPS): Battle =>
  newBattle(
    terrainOf(lair),
    kinds.map((kind) => ({ kind, count: size })),
    lairBands(lair),
    { ashore },
  );

describe("le terrain", () => {
  it("chaque case du milieu a six voisines, dans les deux sens", () => {
    expect(NEIGHBOURS[cell(3, 3)]).toHaveLength(6);
    for (const [a, list] of NEIGHBOURS.entries()) for (const b of list) expect(NEIGHBOURS[b]).toContain(a);
    expect(distance(cell(0, 0), cell(0, 6))).toBe(6);
  });

  it.each(TERRAINS)("$name : personne ne commence sur un rocher ni sur un autre", ({ foes, rocks }) => {
    const places = [...LANDING, ...foes.map((f) => f.at)];
    expect(new Set(places).size).toBe(places.length);
    for (const p of places) expect(rocks).not.toContain(p);
  });
});

describe("l’armée", () => {
  it("se répartit en cinq groupes au plus, sans perdre personne", () => {
    for (const army of [
      { hoplite: 1, archer: 0, rider: 0 },
      { hoplite: 7, archer: 2, rider: 0 },
      { hoplite: 60, archer: 45, rider: 31 },
    ]) {
      const groups = muster(army);
      expect(groups.length).toBeLessThanOrEqual(GROUPS);
      for (const kind of KIND_IDS)
        expect(groups.filter((g) => g.kind === kind).reduce((n, g) => n + g.count, 0)).toBe(army[kind]);
      expect(groups.every((g) => g.count > 0)).toBe(true);
    }
  });

  it("change l’ordre de ses groupes avant de débarquer, plus après", () => {
    const b = against(12, ["hoplite", "archer"], 20, 1);
    const other = swap(b, 0, 1);
    expect(other.troops.slice(0, 2).map((t) => [t.at, t.lands])).toEqual([
      [LANDING[1], 2],
      [LANDING[0], 1],
    ]);
    const ashore = land(b);
    expect(swap(ashore, 0, 1)).toBe(ashore);
  });
});

describe("les ordres", () => {
  it("les hoplites arrêtent qui arrive à leur contact", () => {
    const rider = { kind: "rider" as const, at: cell(3, 0) };
    const free = with_(rider, { side: "them", kind: "archer", at: cell(3, 2) });
    const held = with_(rider, { side: "them", kind: "hoplite", at: cell(3, 2) });
    expect(reach(held, held.troops[0]).size).toBeLessThan(reach(free, free.troops[0]).size);
  });

  it("l’issue annoncée est exactement celle qui arrive", () => {
    const b = with_({ at: cell(3, 2) }, { side: "them", kind: "rider", at: cell(3, 3) });
    const f = forecast(b, b.troops[0], b.troops[1]);
    const { battle, happened } = strike(
      b,
      0,
      strikes(b, b.troops[0]).find((s) => s.from === cell(3, 2))!,
    );
    expect(battle.troops.map(soldiers)).toEqual([20 - f.lost, 20 - f.killed]);
    expect(f.killed).toBeGreaterThan(f.lost);
    expect(happened.map((h) => h.type)).toEqual(["hit", "hit"]);
  });

  it("une flèche ne reçoit pas de riposte, et chaque groupe riposte une seule fois", () => {
    const b = with_(
      { kind: "archer", at: cell(3, 0) },
      { at: cell(3, 2) },
      { at: cell(4, 2) },
      { side: "them", at: cell(3, 3), health: 400 },
    );
    expect(forecast(b, b.troops[0], b.troops[3]).answered).toBe(false);
    const target = 3;
    const first = strike(b, 1, { target, from: cell(3, 2), path: [cell(3, 2)] }).battle;
    const again = first.troops[2];
    const near = strikes(first, again).find((s) => s.target === target)!;
    expect(forecast(first, again, first.troops[target], near.from).answered).toBe(false);
  });

  it("un groupe marche une fois et frappe une fois par tour", () => {
    const b = with_({ at: cell(3, 0) }, { side: "them", at: cell(3, 6) });
    const moved = walk(b, 0, cell(3, 1)).battle;
    expect(walk(moved, 0, cell(3, 2)).battle).toBe(moved);
    const back = endTurn(endTurn(moved).battle).battle;
    expect(back.turn).toBe(2);
    expect(walk(back, 0, cell(3, 2)).battle).not.toBe(back);
  });

  it("les derniers groupes débarquent au deuxième tour, sur une case libre", () => {
    const b = against(2, ["hoplite", "hoplite", "hoplite", "hoplite", "archer"], 20, 4);
    const taken = { ...b, troops: b.troops.map((t) => (t.id === 3 ? { ...t, at: LANDING[4] } : t)) };
    const { battle, happened } = endTurn(endTurn(taken).battle);
    expect(happened).toEqual([{ type: "land", id: 4 }]);
    expect(battle.troops[4].at).not.toBe(LANDING[4]);
  });
});

describe("les batailles", () => {
  it("se terminent toujours, sans changer la bataille de départ", () => {
    for (let lair = 1; lair <= LAIR_MAX; lair++)
      for (const a of KIND_IDS)
        for (const c of KIND_IDS) {
          const b = against(lair, [a, c, a, c, a]);
          const before = structuredClone(b);
          const end = autoPlay(b);
          expect(end.over).not.toBeNull();
          expect(end.turn).toBeLessThanOrEqual(LAST_TURN);
          expect(b).toEqual(before);
        }
  });

  it("deux groupes ne finissent jamais sur la même case", () => {
    let b = against(12, ["rider", "hoplite", "archer", "hoplite", "rider"]);
    while (!b.over) {
      b = autoStep(b).battle;
      const places = b.troops.filter((t) => t.health > 0 && t.lands <= b.turn).map((t) => t.at);
      expect(new Set(places).size).toBe(places.length);
    }
  });
});
