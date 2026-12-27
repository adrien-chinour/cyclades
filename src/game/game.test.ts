import { describe, expect, it } from "vite-plus/test";
import { capacity, costOf, MAX_LEVEL, SPECS, type Resource } from "../data/balance.ts";
import type { BuildingKind } from "../data/city.ts";
import { mulberry32 } from "../core/rng.ts";
import { advance } from "./advance.ts";
import { play } from "./bot.ts";
import { assign, build, cancel, offer } from "./commands.ts";
import { economy, HOUR, stockAt } from "./economy.ts";
import { newGame, type GameState } from "./state.ts";

const MIN = 60_000;
/** A game some way in, with everything running. */
function town(extra: Partial<GameState> = {}): GameState {
  const s = newGame(0);
  return {
    ...s,
    population: 90,
    stocks: { wood: 3000, wine: 400, gold: 800, science: 0 },
    levels: {
      ...s.levels,
      palace: 5,
      sawmill: 4,
      warehouse: 5,
      winepress: 3,
      tavern: 4,
      market: 2,
      temple: 2,
      academy: 3,
    },
    workers: { wood: 30, wine: 4, science: 18 },
    ...extra,
  };
}

describe("le temps", () => {
  it("une longue absence donne exactement le même état que des petits pas", () => {
    const rng = mulberry32(1);
    let queued = build(build(build(town(), "palace", 0), "tavern", 0), "sawmill", 0);
    expect(queued.queue).toHaveLength(3);
    for (const start of [newGame(0), town(), town({ workers: { wood: 10, wine: 0, science: 20 } }), queued]) {
      const end = 60 * HOUR;
      let small = start;
      for (let t = 0; t < end; t += rng() * 20 * MIN) small = advance(small, t);
      small = advance(small, end);
      expect(small).toEqual(advance(start, end));
    }
  });

  it("ne bouge pas quand l’horloge recule", () => {
    const s = advance(town(), 5 * HOUR);
    expect(advance(s, HOUR)).toBe(s);
    expect(stockAt(s, "wood", 0)).toBe(s.stocks.wood);
  });

  it("les réserves s’arrêtent à la capacité de l’entrepôt", () => {
    const s = advance(newGame(0), 1000 * HOUR);
    expect(stockAt(s, "wood", 1000 * HOUR)).toBe(capacity(0));
  });
});

describe("les chantiers", () => {
  it("se paient au départ et se suivent sans trou, même hors ligne", () => {
    let s = town();
    const wood = s.stocks.wood;
    s = build(s, "winepress", 0);
    expect(s.stocks.wood).toBe(wood - costOf("winepress", 4).wood!);
    const first = s.siteEnds;
    s = build(s, "market", 0);
    const second = s.queue[1].duration;
    expect(advance(s, first - 1).levels.winepress).toBe(3);
    expect(advance(s, first).levels.winepress).toBe(4);
    expect(advance(s, first + second - 1).levels.market).toBe(2);
    expect(advance(s, first + second)).toMatchObject({ queue: [], levels: { market: 3 } });
  });

  it("refuse et dit pourquoi", () => {
    const poor = newGame(0);
    poor.stocks.wood = 5;
    expect(offer(poor, "palace", 0)).toMatchObject({ refusal: "cost", missing: { wood: 118 } });
    expect(build(poor, "palace", 0).queue).toEqual([]);
    expect(offer(newGame(0), "sawmill", 0).refusal).toBe("palace");
    expect(offer(newGame(0), "harbor", 0).refusal).toBe("later");
    const full = build(build(build(town(), "palace", 0), "tavern", 0), "market", 0);
    expect(offer(full, "temple", 0).refusal).toBe("queue");
    expect(offer(town({ levels: { ...town().levels, warehouse: 0 } }), "palace", 0).refusal).toBe("warehouse");
  });

  it("annuler rend tout et retire les niveaux suivants du même bâtiment", () => {
    const start = town();
    let s = build(build(build(start, "market", 0), "tavern", 0), "market", 0);
    s = cancel(s, 0, 0);
    expect(s.queue.map((q) => q.kind)).toEqual(["tavern"]);
    expect(s.siteEnds).toBe(s.queue[0].duration);
    s = cancel(s, 0, 0);
    expect(s.stocks).toEqual(start.stocks);
  });

  it("chaque niveau reste payable avec l’entrepôt du niveau précédent", () => {
    for (const kind of Object.keys(SPECS) as BuildingKind[])
      for (let level = 2; level <= MAX_LEVEL; level++) {
        const cost = costOf(kind, level);
        for (const r of ["wood", "wine"] as Resource[])
          expect(cost[r] ?? 0, `${kind} ${level}`).toBeLessThanOrEqual(capacity(level - 1));
      }
  });
});

describe("les habitants", () => {
  it("n’occupent que les postes qui existent, et jamais plus qu’ils ne sont", () => {
    const s = newGame(0);
    expect(assign(s, "wood", 999, 0).workers.wood).toBe(14);
    expect(assign(s, "wine", 5, 0).workers.wine).toBe(0);
    expect(assign(s, "wood", -3, 0).workers.wood).toBe(0);
    const busy = town({ population: 60 });
    expect(assign(busy, "wood", 999, 0).workers.wood).toBe(38);
  });

  it("arrivent quand la cité est heureuse, jusqu’à la limite du palais ou du bonheur", () => {
    expect(advance(newGame(0), 24 * HOUR).population).toBe(40);
    const s = advance(town({ workers: { wood: 30, wine: 24, science: 0 } }), 48 * HOUR);
    expect(s.population).toBeGreaterThan(90);
    expect(economy(s).happiness).toBeGreaterThanOrEqual(50);
    expect(economy(s).migration).toBe(0);
  });

  it("sans vin, la cité se tasse mais ne s’effondre pas", () => {
    const dry = town({ workers: { wood: 60, wine: 0, science: 30 } });
    const s = advance(dry, 100 * HOUR);
    expect(stockAt(s, "wine", 100 * HOUR)).toBe(0);
    expect(economy(s).served).toBe(0);
    expect(s.population).toBe(72);
    expect(s.workers.wood + s.workers.wine + s.workers.science).toBeLessThanOrEqual(s.population);
    expect(s.workers.wood).toBe(60);
  });

  it("sans or, les savants ralentissent au prorata de leurs gages", () => {
    const s = advance(town({ population: 50, workers: { wood: 30, wine: 2, science: 18 } }), 100 * HOUR);
    const e = economy(s);
    expect(e.rates.gold).toBeGreaterThanOrEqual(0);
    expect(e.paid).toBeLessThanOrEqual(1);
    expect(stockAt(s, "gold", 100 * HOUR)).toBeGreaterThanOrEqual(0);
  });
});

describe("l’équilibrage", () => {
  it("une partie suivie de près avance vite au début, sans se finir en un jour", () => {
    const run = play(1, 24 * 60);
    const reached = new Map(run.palace);
    expect(reached.get(3)!).toBeLessThan(30 * MIN);
    expect(run.state.levels.palace).toBeGreaterThanOrEqual(8);
    expect(run.state.levels.palace).toBeLessThan(MAX_LEVEL);
  });

  it("deux visites par jour font aussi progresser la cité", () => {
    expect(play(720, 14 * 24 * 60).state.levels.palace).toBeGreaterThanOrEqual(4);
  });
});
