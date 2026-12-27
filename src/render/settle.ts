import { mulberry32 } from "../core/rng.ts";
import { SLOTS } from "../data/city.ts";
import { inland } from "../data/relief.ts";
import { streetCurves } from "./terrain.ts";

export type Ground = (x: number, z: number) => number;

export interface Spot {
  x: number;
  z: number;
  y: number;
  turn: number;
}

const streetPoints = streetCurves.flatMap((c) => c.getSpacedPoints(Math.ceil(c.getLength() / 0.8)));

export function streetDistance(x: number, z: number): { d: number; x: number; z: number } {
  let best = { d: Infinity, x: 0, z: 0 };
  for (const p of streetPoints) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best.d) best = { d, x: p.x, z: p.z };
  }
  return best;
}

export const slotGap = (x: number, z: number): number =>
  Math.min(...SLOTS.map((s) => Math.hypot(x - s.x, z - s.z) - s.r));

export function slope(ground: Ground, x: number, z: number, e: number): number {
  const h = [ground(x - e, z - e), ground(x + e, z - e), ground(x - e, z + e), ground(x + e, z + e)];
  return Math.max(...h) - Math.min(...h);
}

/** True just in front of a slot, where a house would hide it from the camera. */
const hidesSlot = (x: number, z: number): boolean =>
  SLOTS.some((s) => Math.abs(x - s.x) < s.r * 0.8 && z > s.z && z < s.z + s.r + 3);

/** House sites in the order the city fills them: closest to the streets and to the agora first. */
export function houseSpots(ground: Ground, count: number): Spot[] {
  const rng = mulberry32(77);
  const found: (Spot & { rank: number })[] = [];
  for (let i = 0; i < 9000 && found.length < count * 1.3; i++) {
    const x = (rng() - 0.5) * 78;
    const z = -34 + rng() * 48;
    const street = streetDistance(x, z);
    if (street.d < 1.95 || street.d > 6.5 || inland(x, z) < 3 || slotGap(x, z) < 1.2 || hidesSlot(x, z)) continue;
    if (found.some((s) => Math.hypot(s.x - x, s.z - z) < 2.85) || slope(ground, x, z, 1) > 1.5) continue;
    const toStreet = Math.atan2(street.x - x, street.z - z);
    // Quarter turns around the street direction, softened: a village, not a grid.
    found.push({ x, z, y: ground(x, z), turn: toStreet, rank: Math.hypot(x, z + 2) + street.d * 2 + rng() * 9 });
  }
  return found.toSorted((a, b) => a.rank - b.rank).slice(0, count);
}
