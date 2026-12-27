import { ISLANDS, type IslandId } from "./archipelago.ts";
import type { Cost, Resource } from "./balance.ts";

/** Colonies: one trading post per island, which delivers its good without a pause. */

export const COLONY_MAX = 10;
/** Voyages completed with an island before it lets us settle. */
export const COLONY_TRIPS = 3;
/** Citizens who leave to found a colony. */
export const SETTLERS = 30;

/** Colonies a palace can govern. */
export const colonySlots = (palace: number): number => (palace < 4 ? 0 : Math.min(6, Math.floor((palace - 2) / 2)));

/** Units per hour at level 1. */
const YIELD: Record<Resource, number> = {
  wood: 1800,
  wine: 500,
  gold: 375,
  marble: 180,
  sulphur: 180,
  crystal: 120,
  science: 90,
};

export const colonyYield = (id: IslandId, level: number): number =>
  level ? YIELD[ISLANDS[id].sells] * 1.5 ** (level - 1) : 0;

export function colonyCost(level: number): Cost {
  const k = 1.8 ** (level - 1);
  return { wood: Math.round(1200 * k), wine: Math.round(300 * k), gold: Math.round(250 * k) };
}

/** Seconds of work to reach `level`. */
export const colonyTime = (level: number): number => Math.round(600 * 1.5 ** (level - 1));

/** Share of the city's own production that is lost: each colony adds to it, the palace makes up for it. */
export const corruption = (colonies: number, palace: number): number =>
  Math.max(0, 0.05 * colonies - 0.01 * Math.max(0, palace - 4));
