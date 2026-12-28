import { describe, expect, it } from "vite-plus/test";
import { RESOURCES } from "../data/balance.ts";
import { STAGES } from "../data/wonder.ts";
import { advance } from "./advance.ts";
import { offerWonder } from "./commands.ts";
import { economy, HOUR } from "./economy.ts";
import { newGame, type GameState } from "./state.ts";
import { wanting } from "./wonder.ts";

const city = (extra: Partial<GameState> = {}): GameState => {
  const s = newGame(0);
  const stocks = Object.fromEntries(RESOURCES.map((r) => [r, 5_000_000])) as GameState["stocks"];
  const levels = { ...s.levels, palace: 15, warehouse: 15, temple: 15, winepress: 10 };
  return { ...s, stocks, levels, population: 200, workers: { wood: 10, wine: 10, science: 0 }, ...extra };
};

describe("la merveille", () => {
  it("attend le palais 15", () => {
    const young = city();
    young.levels.palace = 14;
    expect(offerWonder(young, { wood: 1000 }, 0)).toBe(young);
  });

  it("reçoit peu à peu, jamais plus que son dû ni que la réserve", () => {
    const { cost, hours } = STAGES[0];
    let s = offerWonder(city(), { wood: 1000.7, crystal: 500 }, 0);
    expect(s.wonder).toEqual({ stage: 0, given: { wood: 1000 }, ends: 0 });
    expect(s.stocks.crystal).toBe(5_000_000);
    s = offerWonder(s, { wood: 9e9 }, 0);
    expect(s.stocks.wood).toBe(5_000_000 - cost.wood!);
    expect(wanting(s)).toEqual({ marble: cost.marble });
    s = offerWonder(s, { marble: 9e9 }, 0);
    expect(s.wonder.ends).toBe(hours * HOUR);
    // Nothing more to bring while they work.
    expect(offerWonder(s, { marble: 10 }, 0)).toBe(s);
    const poor = city({ stocks: { ...newGame(0).stocks, wood: 10 } });
    expect(offerWonder(poor, { wood: 100 }, 0).stocks.wood).toBe(0);
  });

  it("s’achève en cinq étapes, et chacune rend plus heureux", () => {
    let s = city();
    const glad = economy(s).happiness;
    let t = 0;
    for (const [i, { cost, hours }] of STAGES.entries()) {
      s = offerWonder(s, cost, t);
      t += hours * HOUR;
      expect(advance(s, t - 1).wonder.stage).toBe(i);
      s = advance(s, t);
      expect(s.wonder).toEqual({ stage: i + 1, given: {}, ends: 0 });
    }
    s = { ...s, population: 200 };
    expect(economy(s).happiness - glad).toBeCloseTo(20);
    expect(offerWonder(s, { wood: 100 }, t)).toBe(s);
  });

  it("une longue absence donne le même état que des petits pas", () => {
    const s = offerWonder(city(), STAGES[0].cost, 0);
    let small = s;
    for (let t = 0; t < 9; t += 0.37) small = advance(small, t * HOUR);
    expect(advance(small, 9 * HOUR)).toEqual(advance(s, 9 * HOUR));
  });
});
