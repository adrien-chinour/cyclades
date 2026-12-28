import type { Resource } from "./balance.ts";
import type { Perks } from "./research.ts";

/** The islands where a city can be founded. The bay and the plots are the same everywhere; the rest is not. */

/** A round hill: centre, radius, height. A negative one digs. */
export type Hill = readonly [x: number, z: number, r: number, h: number];

export interface Site {
  name: string;
  about: string;
  /** Good found on the spot, and what the island makes harder. */
  deposit: Resource | null;
  gift: string;
  price: string;
  perks: Partial<Perks>;
  /** Half width and half depth of the island. */
  size: readonly [number, number];
  hills: readonly Hill[];
  palette: { grass: number; meadow: number; dry: number; rock: number; sand: number };
  /** Density of the trees: 1 on the first island. */
  forest: number;
  /** Mouth of a volcano, which smokes. */
  crater?: readonly [x: number, y: number, z: number];
}

/** The hills behind the acropolis and the upper plot, which every island needs. */
const HEIGHTS: readonly Hill[] = [
  [-11, -27, 11, 9],
  [9, -26, 12, 5.5],
  [38, -4, 9, 4.5],
  [-38, 2, 8, 4],
];

/** The first one is where every game begins. */
export const SITES: readonly Site[] = [
  {
    name: "Andros",
    about: "Une île verte, bien arrosée, qui pardonne beaucoup.",
    deposit: null,
    gift: "Un sol facile",
    price: "Aucun gisement",
    perks: {},
    size: [54, 40],
    hills: [...HEIGHTS, [27, -30, 13, 15], [-35, -26, 11, 10], [0, -44, 14, 6]],
    palette: { grass: 0xa9b265, meadow: 0x86a052, dry: 0xd3bd78, rock: 0xbfae93, sand: 0xeedcae },
    forest: 1,
  },
  {
    name: "Paros",
    about: "Sous l’herbe rase, l’île entière est en marbre.",
    deposit: "marble",
    gift: "Marbre sur place",
    price: "Bois −15 %",
    perks: { wood: -0.15 },
    size: [57, 38],
    hills: [...HEIGHTS, [30, -27, 11, 10], [19, -38, 9, 12], [-33, -28, 14, 8], [-6, -44, 12, 9]],
    palette: { grass: 0xc3c484, meadow: 0xa3b26a, dry: 0xe2d3a0, rock: 0xf4f1ea, sand: 0xf6ebcd },
    forest: 0.45,
  },
  {
    name: "Sérifos",
    about: "Un volcan qui dort mal, une terre rouge, et du soufre partout.",
    deposit: "sulphur",
    gift: "Soufre sur place",
    price: "Vin −15 %",
    perks: { wine: -0.15 },
    size: [50, 42],
    hills: [...HEIGHTS, [25, -33, 12, 21], [25, -33, 4.6, -12], [-34, -27, 9, 8], [2, -45, 11, 7]],
    palette: { grass: 0xb9a65c, meadow: 0x9a9a50, dry: 0xcf9a5e, rock: 0x8d5540, sand: 0xd8b088 },
    forest: 0.35,
    crater: [25, 10, -33],
  },
  {
    name: "Amorgos",
    about: "Une crête grise où le cristal affleure. En bas, la place est comptée.",
    deposit: "crystal",
    gift: "Cristal sur place",
    price: "Habitants au plus −8 %",
    perks: { room: -0.08 },
    size: [57, 40],
    hills: [...HEIGHTS, [29, -31, 9, 20], [15, -41, 9, 16], [-3, -46, 9, 17], [-23, -41, 9, 15], [-37, -27, 10, 13]],
    palette: { grass: 0x8ea65e, meadow: 0x6b8f4c, dry: 0xaab072, rock: 0x98a3b3, sand: 0xe4dcc4 },
    forest: 1.5,
  },
];

/** What a city hands down to the next one. Each founding adds one. */
export type HeritageId = "sages" | "builders" | "sailors" | "families";
export const HERITAGES: Record<HeritageId, { name: string; effect: string; perks: Partial<Perks> }> = {
  sages: { name: "Les sages", effect: "Science +20 %", perks: { science: 0.2 } },
  builders: {
    name: "Les bâtisseurs",
    effect: "Chantiers 15 % plus courts, un de plus en attente",
    perks: { buildTime: -0.15, sites: 1 },
  },
  sailors: {
    name: "Les marins",
    effect: "Un navire de plus, voyages 10 % plus courts",
    perks: { ships: 1, sailTime: -0.1 },
  },
  families: {
    name: "Les grandes familles",
    effect: "Habitants au plus +12 %, bonheur +4",
    perks: { room: 0.12, mood: 4 },
  },
};
export const HERITAGE_IDS = Object.keys(HERITAGES) as HeritageId[];

/** Goods the settlers bring, more than the first warehouse holds. */
export const DOWRY = { wood: 1500, wine: 400, gold: 500 } as const;

/** Units per hour of the island’s own deposit. By the last palace, it is worth a great colony. */
const DEPOSIT: Partial<Record<Resource, number>> = { marble: 90, sulphur: 90, crystal: 60 };
export const depositYield = (site: Site, palace: number): number =>
  site.deposit ? (DEPOSIT[site.deposit] ?? 0) * 1.35 ** (palace - 1) : 0;

/** What each older city sends, per hour. */
export const tribute = (palace: number): { wood: number; wine: number; gold: number } => {
  const wood = 40 * 1.45 ** palace;
  return { wood, wine: wood / 4, gold: wood / 3 };
};
