import { describe, expect, it } from "vite-plus/test";
import { UNIQUE_IDS } from "../data/unique.ts";
import { advance } from "./advance.ts";
import { build, cancel, offer, raze } from "./commands.ts";
import { HOUR } from "./economy.ts";
import { perksFor } from "./perks.ts";
import { newGame, type GameState } from "./state.ts";

const city = (palace: number): GameState => {
  const s = newGame(0);
  const stocks = Object.fromEntries(Object.keys(s.stocks).map((r) => [r, 200_000])) as GameState["stocks"];
  return { ...s, stocks, levels: { ...s.levels, palace, warehouse: 15 } };
};

describe("les bâtiments uniques", () => {
  it("attendent le palais 10, puis un niveau de palais chacun", () => {
    expect(offer(city(9), "theatre", 0)).toMatchObject({ refusal: "palace", palace: 10 });
    const s = advance(build(city(10), "theatre", 0), 10 * HOUR);
    expect(s.levels.theatre).toBe(1);
    expect(offer(s, "theatre", 10 * HOUR)).toMatchObject({ refusal: "palace", palace: 11 });
  });

  it("ne sont que trois, chacun sur son terrain", () => {
    let s = build(city(15), "gardens", 0, "free-hill");
    expect(s.plots["free-hill"]).toBe("gardens");
    expect(build(s, "oracle", 0, "free-hill")).toEqual(s);
    s = build(build(s, "oracle", 0), "theatre", 0);
    expect(Object.values(s.plots).filter(Boolean)).toHaveLength(3);
    s = advance(s, 20 * HOUR);
    expect(offer(s, "arsenal", 20 * HOUR).refusal).toBe("plot");
    expect(UNIQUE_IDS.filter((k) => s.levels[k])).toHaveLength(3);
  });

  it("annulés avant d’être bâtis, rendent leur terrain et leur prix", () => {
    const start = city(12);
    const s = cancel(build(start, "exchange", 0), 0, 0);
    expect(s.plots).toEqual(start.plots);
    expect(s.stocks).toEqual(start.stocks);
  });

  it("démolis, rendent la moitié et leur terrain", () => {
    const start = city(12);
    const built = advance(build(start, "arsenal", 0), 5 * HOUR);
    expect(perksFor(built).power).toBeCloseTo(1.05);
    const s = raze(built, "arsenal", 5 * HOUR);
    const paid = start.stocks.sulphur - built.stocks.sulphur;
    expect(s.stocks.sulphur - built.stocks.sulphur).toBeCloseTo(paid / 2, -1);
    expect(s.plots).toEqual(start.plots);
    expect(perksFor(s).power).toBe(1);
  });
});
