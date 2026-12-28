import type { Resource } from "./balance.ts";

/** The other islands: what they sell, what they take, how far they are, where they stand on the map. */

export type IslandId = "syros" | "delos" | "naxos" | "milos" | "thera" | "kea";

export interface Island {
  name: string;
  about: string;
  sells: Resource;
  takes: readonly Resource[];
  /** Harbour level needed to sail there. */
  harbor: number;
  /** Minutes there and back. */
  minutes: number;
  x: number;
  z: number;
  /** Radius and height on the map. */
  r: number;
  peak: number;
}

export const HOME = { x: 2, z: 7, r: 9, peak: 4.5 };

/** Where the pirates hide. */
export const LAIR = { x: 1, z: -21, r: 4.2, peak: 5 };

/** Where the map ends, and the odysseys begin. */
export const MIST = { x: 33, z: -19, r: 7, peak: 1.5 };

/** Where the older cities stand, once there are some. */
export const ELDER_SPOTS = [
  { x: -12, z: 27, r: 5.4, peak: 3.4 },
  { x: 6, z: 28.5, r: 4.8, peak: 3 },
  { x: -27, z: 29, r: 4.6, peak: 3 },
] as const;

export const ISLANDS: Record<IslandId, Island> = {
  syros: {
    name: "Syros",
    about: "Des forêts denses et des vignes maigres : on y troque le bois.",
    sells: "wood",
    takes: ["wine", "gold"],
    harbor: 1,
    minutes: 3,
    x: -14,
    z: -3,
    r: 6,
    peak: 3,
  },
  delos: {
    name: "Délos",
    about: "L’île sacrée est aussi un grand marché : on y vend tout, payé en or.",
    sells: "gold",
    takes: ["wood", "wine"],
    harbor: 1,
    minutes: 4,
    x: 14,
    z: -4,
    r: 4.6,
    peak: 2.2,
  },
  naxos: {
    name: "Naxos",
    about: "Ses carrières donnent un marbre clair et serré.",
    sells: "marble",
    takes: ["wine", "wood"],
    harbor: 2,
    minutes: 8,
    x: 29,
    z: 4,
    r: 8.6,
    peak: 6.5,
  },
  milos: {
    name: "Milos",
    about: "Un vieux volcan, du soufre à ciel ouvert.",
    sells: "sulphur",
    takes: ["wood", "gold"],
    harbor: 3,
    minutes: 15,
    x: -29,
    z: 14,
    r: 7,
    peak: 5,
  },
  thera: {
    name: "Théra",
    about: "Au bord du cratère, des artisans taillent le cristal.",
    sells: "crystal",
    takes: ["wine", "gold"],
    harbor: 4,
    minutes: 25,
    x: 24,
    z: 24,
    r: 6.6,
    peak: 5.6,
  },
  kea: {
    name: "Kéa",
    about: "Ses maîtres enseignent à qui les paie.",
    sells: "science",
    takes: ["gold", "wine"],
    harbor: 6,
    minutes: 40,
    x: -27,
    z: -16,
    r: 6.4,
    peak: 4,
  },
};

export const ISLAND_IDS = Object.keys(ISLANDS) as IslandId[];

/** What one unit is worth, whatever the island. */
export const WORTH: Record<Resource, number> = {
  wood: 1,
  wine: 3,
  gold: 4,
  marble: 8,
  crystal: 12,
  sulphur: 8,
  science: 15,
};
/** Share of the worth an unknown island gives back. */
export const FIRST_PRICE = 0.8;
/** Each voyage makes the next ones better, up to a point. */
export const FRIENDSHIP = { perTrip: 0.02, most: 0.3 };

export const shipCount = (harbor: number): number => (harbor ? 1 + Math.floor(harbor / 3) : 0);
export const holdSize = (harbor: number): number => Math.round(200 * 1.35 ** (harbor - 1));
