import { describe, expect, it } from "vite-plus/test";
import { cell, distance, FIELDS, KIND_IDS, LANDING, LAST_TURN, NEIGHBOURS } from "../data/tactics.ts";
import {
  autoPlay,
  autoStep,
  endTurn,
  forecast,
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
  const base = newBattle(0, ["hoplite"]);
  return {
    ...base,
    troops: troops.map((t, id) => {
      const kind = t.kind ?? "hoplite";
      const one = newBattle(0, [kind]).troops[0];
      return { ...one, id, ...t };
    }),
  };
};

describe("le terrain", () => {
  it("chaque case du milieu a six voisines, dans les deux sens", () => {
    expect(NEIGHBOURS[cell(3, 3)]).toHaveLength(6);
    for (const [a, list] of NEIGHBOURS.entries()) for (const b of list) expect(NEIGHBOURS[b]).toContain(a);
    expect(distance(cell(0, 0), cell(0, 6))).toBe(6);
  });

  it.each(FIELDS)("$name : personne ne commence sur un rocher ni sur un autre", ({ foes, rocks }) => {
    const places = [...LANDING, ...foes.map((f) => f.at)];
    expect(new Set(places).size).toBe(places.length);
    for (const p of places) expect(rocks).not.toContain(p);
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
    const b = newBattle(1, ["hoplite", "hoplite", "hoplite", "hoplite", "archer"]);
    const taken = { ...b, troops: b.troops.map((t) => (t.id === 3 ? { ...t, at: LANDING[4] } : t)) };
    const { battle, happened } = endTurn(endTurn(taken).battle);
    expect(happened).toEqual([{ type: "land", id: 4 }]);
    expect(battle.troops[4].at).not.toBe(LANDING[4]);
  });
});

describe("les batailles", () => {
  it("se terminent toujours, sans changer la bataille de départ", () => {
    for (const field of FIELDS.keys())
      for (const a of KIND_IDS)
        for (const c of KIND_IDS) {
          const b = newBattle(field, [a, c, a, c, a]);
          const before = structuredClone(b);
          const end = autoPlay(b);
          expect(end.over).not.toBeNull();
          expect(end.turn).toBeLessThanOrEqual(LAST_TURN);
          expect(b).toEqual(before);
        }
  });

  it("deux groupes ne finissent jamais sur la même case", () => {
    let b = newBattle(2, ["rider", "hoplite", "archer", "hoplite", "rider"]);
    while (!b.over) {
      b = autoStep(b).battle;
      const places = b.troops.filter((t) => t.health > 0 && t.lands <= b.turn).map((t) => t.at);
      expect(new Set(places).size).toBe(places.length);
    }
  });
});
