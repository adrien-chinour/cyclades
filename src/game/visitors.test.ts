import { describe, expect, it } from "vite-plus/test";
import { SEQUEL_IDS, VISITOR_IDS, visitOf, type VisitId } from "../data/visitors.ts";
import { advance, shift } from "./advance.ts";
import { answer } from "./commands.ts";
import { HOUR } from "./economy.ts";
import { perksFor } from "./perks.ts";
import { newGame, type GameState } from "./state.ts";
import { beckon, outcome } from "./visitors.ts";

const city = (extra: Partial<GameState> = {}): GameState => {
  const s = newGame(0);
  const stocks = Object.fromEntries(Object.keys(s.stocks).map((r) => [r, 50_000])) as GameState["stocks"];
  return { ...s, stocks, levels: { ...s.levels, palace: 8, warehouse: 12, temple: 8 }, population: 100, ...extra };
};
const waiting = (visitor: VisitId, extra: Partial<GameState> = {}): GameState => city({ visitor, visits: 1, ...extra });

describe("les visiteurs", () => {
  it("viennent une fois la cité connue, puis attendent, même un mois", () => {
    const young = {
      ...newGame(0),
      queue: [{ kind: "palace" as const, level: 5, duration: HOUR, paid: {} }],
      siteEnds: HOUR,
    };
    const s = advance(young, 2 * HOUR);
    expect(s.visitor).toBe(VISITOR_IDS[0]);
    const late = advance(s, 720 * HOUR);
    expect(late).toMatchObject({ visitor: VISITOR_IDS[0], visits: 1, nextVisit: 0 });
  });

  it("laissent la baie au calme six heures au moins, et ne reviennent qu’après tous les autres", () => {
    let s = city();
    beckon(s, 0);
    const seen: VisitId[] = [];
    let answered = -Infinity;
    for (let t = 0; seen.length < VISITOR_IDS.length; t += HOUR / 4) {
      s = advance(s, t);
      if (!s.visitor) continue;
      expect(t - answered).toBeGreaterThanOrEqual(6 * HOUR);
      seen.push(s.visitor);
      // The last answer never has a sequel.
      s = answer(s, 2, t);
      expect(s.visitor).toBeNull();
      answered = t;
    }
    expect(new Set(seen).size).toBe(VISITOR_IDS.length);
  });

  it("donnent et prennent ce qui est écrit", () => {
    const s = waiting("merchant");
    const { give, get } = outcome(s, visitOf("merchant").answers[0], 0);
    const after = answer(s, 0, 0);
    expect(s.stocks.gold - after.stocks.gold).toBe(give.gold);
    expect(after.stocks.crystal - s.stocks.crystal).toBe(get.crystal);
    expect(answer(after, 0, 0)).toBe(after);
  });

  it("patientent quand la réserve ne suffit pas", () => {
    const poor = waiting("merchant", { stocks: newGame(0).stocks });
    expect(answer(poor, 0, 0).visitor).toBe("merchant");
    expect(answer(poor, 2, 0).visitor).toBeNull();
  });

  it("n’amènent jamais plus de monde que la cité n’en loge", () => {
    const full = waiting("castaways", { population: 10_000 });
    expect(outcome(full, visitOf("castaways").answers[0], 0).citizens).toBe(0);
  });

  it("reviennent avec la suite, un à trois jours plus tard", () => {
    const s = answer(waiting("castaways"), 1, 0);
    const [{ id, at }] = s.later;
    expect(id).toBe("rebuilt");
    expect(at).toBeGreaterThanOrEqual(24 * HOUR);
    expect(at).toBeLessThanOrEqual(72 * HOUR);
    const calm = { ...s, nextVisit: at + HOUR };
    expect(advance(calm, at).visitor).toBe("rebuilt");
    // Nobody else enters the bay meanwhile, and the next one still comes later.
    const done = answer(advance(calm, at + 5 * HOUR), 1, at + 5 * HOUR);
    expect(done).toMatchObject({ visitor: null, nextVisit: at + 6 * HOUR });
  });

  it("une longue absence donne le même état que des petits pas", () => {
    const s = answer(waiting("mapper"), 0, 0);
    let small = s;
    for (let t = 0; t < 90; t += 0.37) small = advance(small, t * HOUR);
    expect(advance(small, 90 * HOUR)).toEqual(advance(s, 90 * HOUR));
  });

  it("suivent l’horloge quand elle est corrigée", () => {
    const s = shift(answer(waiting("mapper"), 0, HOUR), -HOUR);
    const still = answer(waiting("mapper"), 0, HOUR);
    expect(s.nextVisit).toBe(still.nextVisit - HOUR);
    expect(s.later[0].at).toBe(still.later[0].at - HOUR);
  });

  it("le renom rend heureux, jusqu’à dix points", () => {
    expect(perksFor(city({ renown: 4 })).mood).toBe(4);
    expect(perksFor(city({ renown: 40 })).mood).toBe(10);
  });

  it("ont tous une réponse qui ne coûte rien, et des suites qui mènent quelque part", () => {
    for (const id of [...VISITOR_IDS, ...SEQUEL_IDS]) {
      const { answers } = visitOf(id);
      expect(answers.length, id).toBeGreaterThanOrEqual(2);
      expect(
        answers.some((a) => !a.give),
        id,
      ).toBe(true);
    }
    const led = new Set(
      [...VISITOR_IDS, ...SEQUEL_IDS].flatMap((id) => visitOf(id).answers.flatMap((a) => a.later ?? [])),
    );
    expect(led).toEqual(new Set(SEQUEL_IDS));
  });
});
