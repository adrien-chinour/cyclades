import type { BuildingKind, UniqueKind } from "./city.ts";
import type { Perks } from "./research.ts";

/** Unique buildings: three plots for six kinds, so that no two cities look alike. */

/** Palace level that opens the plots. Each level of a unique building then asks for one more. */
export const UNIQUE_FROM = 10;
export const UNIQUE_MAX = 5;
/** Share of the price given back when one is pulled down. */
export const RAZE_SHARE = 0.5;

/** What each level brings. */
export const UNIQUES: Record<UniqueKind, { effect: string; perks: Partial<Perks> }> = {
  lighthouse: { effect: "Voyages plus courts, tempêtes plus rares", perks: { sailTime: -0.03, danger: -0.06 } },
  theatre: { effect: "Bonheur", perks: { mood: 6 } },
  gardens: { effect: "Place pour plus d’habitants", perks: { room: 0.04 } },
  oracle: { effect: "Science", perks: { science: 0.08 } },
  arsenal: { effect: "Force de l’armée, soldes plus légères", perks: { power: 0.05, upkeep: -0.05 } },
  exchange: { effect: "Échanges et cales", perks: { price: 0.04, hold: 0.06 } },
};
export const UNIQUE_IDS = Object.keys(UNIQUES) as UniqueKind[];
export const isUnique = (kind: BuildingKind): kind is UniqueKind => kind in UNIQUES;
