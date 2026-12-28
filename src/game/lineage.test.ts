import { describe, expect, it } from "vite-plus/test";
import { SITES, tribute } from "../data/sites.ts";
import { STAGES } from "../data/wonder.ts";
import { advance } from "./advance.ts";
import { build, refound } from "./commands.ts";
import { economy, HOUR } from "./economy.ts";
import { perksFor } from "./perks.ts";
import { newGame, type GameState } from "./state.ts";

const great = (extra: Partial<GameState> = {}): GameState => {
  const s = newGame(0);
  return {
    ...s,
    levels: { ...s.levels, palace: 15, warehouse: 15 },
    population: 700,
    renown: 6,
    relics: ["oar", "cup"],
    shown: ["cup"],
    wonder: { stage: STAGES.length, given: {}, ends: 0 },
    ...extra,
  };
};

describe("la nouvelle cité", () => {
  it("attend que la merveille soit achevée, sur une autre île", () => {
    const early = great({ wonder: { stage: 4, given: {}, ends: 0 } });
    expect(refound(early, 1, "sages", 0)).toBe(early);
    const s = great();
    expect(refound(s, 0, "sages", 0)).toBe(s);
    expect(refound(s, 9, "sages", 0)).toBe(s);
  });

  it("repart de zéro avec ses reliques, son renom et son héritage", () => {
    const s = refound(great({ at: 5000 }), 2, "sailors", 5000);
    expect(s).toMatchObject({ at: 5000, site: 2, population: 24, renown: 6, relics: ["oar", "cup"], shown: ["cup"] });
    expect(s.levels.palace).toBe(1);
    expect(s.lineage).toEqual([{ site: 0, population: 700, heritage: "sailors" }]);
    expect(perksFor(s).ships).toBe(1);
    expect(perksFor(s).wine).toBeCloseTo(1 + 0.15 - 0.15);
  });

  it("garde les reliques du navire encore dans la brume", () => {
    const odyssey = {
      phase: "stop" as const,
      heading: "calm" as const,
      stops: 2,
      hold: 10,
      leaves: 0,
      arrives: 0,
      loot: {},
      relics: ["axe" as const],
      last: null,
    };
    expect(refound(great({ odyssey }), 1, "sages", 0).relics).toEqual(["oar", "cup", "axe"]);
  });

  it("trouve son gisement sur place et reçoit un tribut de chaque aînée", () => {
    const one = refound(great(), 1, "sages", 0);
    expect(economy(one).rates.marble).toBeCloseTo(90);
    const idle = { ...one, workers: { wood: 0, wine: 0, science: 0 } };
    expect(economy(idle).rates.wood).toBeCloseTo(tribute(1).wood);
    const twice = { ...idle, lineage: [...one.lineage, ...one.lineage] };
    expect(economy(twice).rates.wood).toBeCloseTo(tribute(1).wood * 2);
  });

  it("ajoute les héritages les uns aux autres", () => {
    const s = refound({ ...refound(great(), 1, "sages", 0), wonder: great().wonder }, 3, "sages", 0);
    expect(s.lineage).toHaveLength(2);
    expect(perksFor(s).science).toBeCloseTo(1.4);
  });

  it("une longue absence donne le même état que des petits pas", () => {
    const s = build(refound(great(), 3, "families", 0), "warehouse", 0);
    let small = s;
    for (let t = 0; t < 30; t += 0.37) small = advance(small, t * HOUR);
    const late = advance(s, 30 * HOUR);
    expect(advance(small, 30 * HOUR)).toEqual(late);
    expect(late.levels.warehouse).toBe(1);
  });

  it("laisse une île au choix à chaque départ", () => {
    for (const site of SITES.keys()) expect(SITES.filter((_, i) => i && i !== site).length).toBeGreaterThanOrEqual(2);
  });
});
