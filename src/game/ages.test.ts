import { describe, expect, it } from "vite-plus/test";
import { ageAt, GOD_IDS, GODS } from "../data/ages.ts";
import { NO_PERKS, type Perks } from "../data/research.ts";
import { advance } from "./advance.ts";
import { greetAge, honour, honourRefusal } from "./commands.ts";
import { economy, HOUR } from "./economy.ts";
import { perksFor } from "./perks.ts";
import { newGame, type GameState } from "./state.ts";

const city = (palace: number, extra: Partial<GameState> = {}): GameState => {
  const s = newGame(0);
  return { ...s, levels: { ...s.levels, palace, temple: 3, winepress: 3, warehouse: 10 }, population: 90, ...extra };
};

describe("les âges", () => {
  it("suivent le palais", () => {
    expect([1, 4, 5, 9, 10, 14, 15].map(ageAt)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });

  it("s’annoncent une fois", () => {
    expect(greetAge(city(10), 0).age).toBe(3);
  });
});

describe("le dieu protecteur", () => {
  it("se choisit au temple, une fois par âge", () => {
    expect(honourRefusal(city(4))).toBe("age");
    expect(honourRefusal(city(5, { levels: { ...city(5).levels, temple: 0 } }))).toBe("temple");
    let s = honour(city(5), "athena", 0);
    expect(s).toMatchObject({ god: "athena", godAge: 2 });
    expect(honour(s, "ares", 0).god).toBe("athena");
    s = honour({ ...s, levels: { ...s.levels, palace: 10 } }, "ares", 0);
    expect(s).toMatchObject({ god: "ares", godAge: 3 });
  });

  it("change les débits à partir du choix seulement, même après une longue absence", () => {
    const s = city(5, { workers: { wood: 0, wine: 10, science: 0 } });
    const before = economy(s).rates.wine;
    const late = honour(s, "dionysos", 2 * HOUR);
    expect(late.stocks.wine).toBeCloseTo(before * 2, 5);
    expect(economy(late).rates.wine).toBeCloseTo(before * 1.25, 5);
    let small = late;
    for (let t = 2; t <= 40; t += 0.37) small = advance(small, t * HOUR);
    expect(advance(small, 41 * HOUR)).toEqual(advance(late, 41 * HOUR));
  });

  it("donne et prend toujours", () => {
    const better: Partial<Record<keyof Perks, number>> = {
      cost: -1,
      buildTime: -1,
      sailTime: -1,
      upkeep: -1,
      danger: -1,
    };
    for (const id of GOD_IDS) {
      const signs = Object.entries(GODS[id].perks).map(([k, v]) => Math.sign(v * (better[k as keyof Perks] ?? 1)));
      expect(new Set(signs)).toEqual(new Set([1, -1]));
      expect(perksFor(city(5, { god: id }))).not.toEqual(NO_PERKS);
    }
  });
});
