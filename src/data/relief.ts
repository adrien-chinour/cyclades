import { clamp, lerp, smoothstep } from "../core/math.ts";
import { SLOTS } from "./city.ts";
import { SITES, type Hill, type Site } from "./sites.ts";

/** Island the city stands on. Chosen once, before the world is built. */
let current: Site = SITES[0];
export function useSite(index: number): void {
  current = SITES[index] ?? SITES[0];
}
export const siteNow = (): Site => current;

/** Smooth pseudo-noise in [-1, 1], cheap and deterministic. */
export function wobble(x: number, z: number): number {
  return (
    (Math.sin(x * 0.31 + z * 0.17) + Math.sin(x * -0.13 + z * 0.37 + 1.7) + Math.sin(x * 0.53 - z * 0.29 + 4.1)) / 3
  );
}

/** Signed distance to the shore, roughly in world units: positive inland, negative at sea. */
export function inland(x: number, z: number, site: Site = current): number {
  const [w, d] = site.size;
  const island = (1 - Math.hypot(x / w, (z + 17) / d)) * 42;
  const bay = (Math.hypot(x / 27, (z - 34) / 22.5) - 1) * 22;
  return Math.min(island, bay) + wobble(x, z) * 1.5;
}

const rise = (x: number, z: number, [cx, cz, r, h]: Hill): number =>
  h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

/** Ground height of the island, sea level at 0. Slots are levelled into flat pads. */
export function heightAt(x: number, z: number, site: Site = current): number {
  const d = inland(x, z, site);
  if (d < -1.5) return Math.max(-5, d * 0.45);
  const plain = lerp(-0.7, 1.4, smoothstep(-1.5, 4, d));
  const hills = site.hills.reduce((sum, hill) => sum + rise(x, z, hill), 0);
  let h = plain + (hills + smoothstep(2, -14, z) * 2 + wobble(x * 1.7, z * 1.7) * 0.35) * smoothstep(0, 9, d);
  for (const s of SLOTS) {
    const near = Math.hypot(x - s.x, z - s.z);
    // Pads stop at the shore instead of making a cliff in the water.
    if (near < s.r + 4) h = lerp(h, s.y, (1 - smoothstep(s.r, s.r + 4, near)) * smoothstep(-1.5, 0.4, d));
  }
  return clamp(h, -5, 30);
}
