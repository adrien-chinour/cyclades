import { describe, expect, it } from "vite-plus/test";
import { amount, rate, span } from "./format.ts";

const plain = (s: string): string => s.replace(/\s/g, " ");

describe("les nombres affichés", () => {
  it("restent courts", () => {
    expect([950, 9500, 12_430, 999_960, 1_250_000].map((n) => plain(amount(n)))).toEqual([
      "950",
      "9 500",
      "12,4 k",
      "1 M",
      "1,3 M",
    ]);
    expect([120, -45.2, 0.2].map((n) => plain(rate(n)))).toEqual(["+120/h", "−45/h", "0/h"]);
  });

  it("disent les durées simplement", () => {
    expect([400, 60_000, 200_000, 7_500_000, 273_600_000].map(span)).toEqual([
      "1 s",
      "1 min",
      "3 min 20",
      "2 h 05",
      "3 j 4 h",
    ]);
  });
});
