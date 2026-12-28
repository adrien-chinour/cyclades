import { describe, expect, it } from "vite-plus/test";
import { type BuildingKind, BUILDINGS, SLOTS, STREETS } from "./city.ts";
import { SITES } from "./sites.ts";
import { isUnique } from "./unique.ts";
import { heightAt, inland } from "./relief.ts";

describe("emplacements de la cité", () => {
  it("chaque bâtiment a exactement un emplacement", () => {
    const kinds = SLOTS.map((s) => s.kind).filter((k) => k !== null);
    expect(kinds.toSorted()).toEqual(
      Object.keys(BUILDINGS)
        .filter((k) => !isUnique(k as BuildingKind))
        .toSorted(),
    );
  });

  it("les plateformes ne se chevauchent pas", () => {
    for (const [i, a] of SLOTS.entries())
      for (const b of SLOTS.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} / ${b.id}`).toBeGreaterThan(a.r + b.r);
  });

  it.each(SITES)("chaque emplacement de $name est au sec, sur sa plateforme", (site) => {
    for (const s of SLOTS) {
      expect(inland(s.x, s.z, site), s.id).toBeGreaterThan(0);
      expect(heightAt(s.x, s.z, site), s.id).toBeCloseTo(s.y, 1);
    }
  });

  it.each(SITES)("à $name, le port et le chantier naval touchent l’eau, les rues non", (site) => {
    for (const id of ["harbor", "shipyard"]) {
      const s = SLOTS.find((slot) => slot.id === id)!;
      const reach = s.r + 4;
      expect(heightAt(s.x + Math.sin(s.turn) * reach, s.z + Math.cos(s.turn) * reach, site), id).toBeLessThan(0);
    }
    for (const street of STREETS) for (const [x, z] of street) expect(heightAt(x, z, site)).toBeGreaterThan(0.3);
  });

  it("les rues relient tous les emplacements à l’agora", () => {
    const reached = new Set(["0,1"]);
    for (let grew = true; grew;) {
      grew = false;
      for (const street of STREETS) {
        const keys = street.map((p) => p.join());
        if (keys.some((k) => reached.has(k)) && !keys.every((k) => reached.has(k))) {
          for (const k of keys) reached.add(k);
          grew = true;
        }
      }
    }
    const points = [...reached].map((k) => k.split(",").map(Number));
    for (const s of SLOTS)
      expect(
        points.some(([x, z]) => Math.hypot(x - s.x, z - s.z) <= s.r),
        s.id,
      ).toBe(true);
  });
});
