import { describe, expect, it } from "vite-plus/test";
import { mulberry32 } from "../core/rng.ts";
import { LAST_STOP, PEDESTALS, RELIC_IDS } from "../data/odyssey.ts";
import { advance, shift } from "./advance.ts";
import { deal, exhibit, outfit, sail, setOut, steerOdyssey } from "./commands.ts";
import { HOUR } from "./economy.ts";
import { perksFor } from "./perks.ts";
import { newGame, type GameState } from "./state.ts";

const port = (extra: Partial<GameState> = {}): GameState => {
  const s = newGame(0);
  return {
    ...s,
    population: 300,
    stocks: { ...s.stocks, wood: 20_000, wine: 20_000, gold: 20_000 },
    levels: { ...s.levels, palace: 10, warehouse: 10, harbor: 10, winepress: 5 },
    workers: { wood: 10, wine: 20, science: 0 },
    ...extra,
  };
};
/** Sails on until the voyage number `odysseys` meets `wanted`. */
const until = (wanted: (s: GameState) => boolean): GameState => {
  for (let odysseys = 0; odysseys < 200; odysseys++) {
    let s = advance(setOut(port({ odysseys }), 0), HOUR);
    for (let n = 1; n < LAST_STOP; n++) {
      s = advance(steerOdyssey(s, "wild", s.odyssey!.arrives), 100 * HOUR);
      if (wanted(s)) return s;
    }
  }
  throw new Error("jamais vu");
};

describe("les odyssées", () => {
  it("attendent un palais de niveau 10, un navire et des vivres", () => {
    expect(outfit(port({ levels: { ...port().levels, palace: 9 } }), 0).refusal).toBe("palace");
    expect(outfit(port({ stocks: newGame(0).stocks }), 0).refusal).toBe("cost");
    const s = setOut(port(), 0);
    expect(s.odyssey).toMatchObject({ phase: "out", stops: 0 });
    expect(s.stocks.wine).toBeLessThan(20_000);
    expect(setOut(s, 0)).toBe(s);
  });

  it("prennent un navire au commerce", () => {
    let s = port({ levels: { ...port().levels, harbor: 1 } });
    s = setOut(s, 0);
    expect(deal(s, "syros", "wine", 0).refusal).toBe("ships");
    expect(sail(s, "syros", "wine", 10, 0).voyages).toHaveLength(0);
  });

  it("une longue absence donne le même état que des petits pas, à chaque étape", () => {
    const rng = mulberry32(4);
    const same = (start: GameState, from: number, to: number): GameState => {
      let small = start;
      for (let t = from; t < to; t += rng() * HOUR) small = advance(small, t);
      small = advance(small, to);
      expect(small).toEqual(advance(start, to));
      return small;
    };
    let s = same(setOut(port(), 0), 0, 50 * HOUR);
    expect(s.odyssey!.phase).toBe("stop");
    s = same(steerOdyssey(s, "wild", 50 * HOUR), 50 * HOUR, 90 * HOUR);
    s = same(steerOdyssey(s, null, 90 * HOUR), 90 * HOUR, 130 * HOUR);
    expect(s.odyssey).toBeNull();
  });

  it("rapportent tout ce qui est dans la cale", () => {
    const found = until((s) => s.odyssey!.relics.length > 0);
    const t = found.odyssey!.arrives;
    const home = steerOdyssey(found, null, t);
    const back = advance(home, home.odyssey!.arrives);
    expect(back.relics).toEqual(found.odyssey!.relics);
    for (const [r, n] of Object.entries(found.odyssey!.loot))
      expect(back.stocks[r as "gold"]).toBeGreaterThanOrEqual(home.stocks[r as "gold"] + n);
  });

  it("une tempête prend la moitié des biens, jamais le navire ni les reliques", () => {
    const hit = until((s) => s.odyssey!.last!.storm && Object.keys(s.odyssey!.last!.lost).length > 0);
    const { last, loot } = hit.odyssey!;
    for (const [r, gone] of Object.entries(last!.lost))
      expect(Math.abs(loot[r as "gold"]! - gone)).toBeLessThanOrEqual(1);
    expect(hit.odyssey!.phase).toBe("stop");
  });

  it("s’arrêtent au bout de la mer", () => {
    let s = advance(setOut(port(), 0), HOUR);
    for (let i = 0; i < 20; i++) s = advance(steerOdyssey(s, "calm", s.odyssey!.arrives), 500 * HOUR);
    expect(s.odyssey).toMatchObject({ phase: "stop", stops: LAST_STOP });
  });

  it("n’exposent que trois reliques, et seules celles-là agissent", () => {
    let s = port({ relics: [...RELIC_IDS] });
    expect(perksFor(s)).toEqual(perksFor(port()));
    for (const id of RELIC_IDS) s = exhibit(s, id, 0);
    expect(s.shown).toEqual(RELIC_IDS.slice(0, PEDESTALS));
    expect(perksFor(s)).toMatchObject({ sailTime: 0.9, mood: 8, wood: 1.12 });
    expect(exhibit(s, "oar", 0).shown).toHaveLength(PEDESTALS - 1);
    expect(exhibit(port(), "oar", 0).shown).toEqual([]);
  });

  it("suivent la partie quand l’horloge est décalée", () => {
    const s = shift(setOut(port(), 0), 5000);
    expect(s.odyssey!.leaves).toBe(5000);
  });
});
