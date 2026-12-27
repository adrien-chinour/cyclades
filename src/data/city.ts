/** Static description of the city: building kinds and the fixed slots they stand on. */

export type Tier = 0 | 1 | 2 | 3;

export type BuildingKind =
  | "palace"
  | "temple"
  | "academy"
  | "tavern"
  | "market"
  | "warehouse"
  | "sawmill"
  | "winepress"
  | "barracks"
  | "harbor"
  | "shipyard";

export interface BuildingInfo {
  name: string;
  role: string;
}

export const BUILDINGS: Record<BuildingKind, BuildingInfo> = {
  palace: { name: "Palais", role: "Dirige la cité et l’administration des colonies." },
  temple: { name: "Temple", role: "Veille sur la cité ; les habitants y trouvent du réconfort." },
  academy: { name: "Académie", role: "Les savants y mènent les recherches." },
  tavern: { name: "Taverne", role: "Sert le vin qui rend les habitants heureux." },
  market: { name: "Agora", role: "Le cœur du commerce et des rencontres." },
  warehouse: { name: "Entrepôt", role: "Garde le bois, le vin et les autres ressources." },
  sawmill: { name: "Scierie", role: "Débite le bois de la forêt voisine." },
  winepress: { name: "Pressoir", role: "Transforme le raisin des coteaux en vin." },
  barracks: { name: "Caserne", role: "Forme les hoplites qui défendent la cité." },
  harbor: { name: "Port", role: "Accueille les navires marchands." },
  shipyard: { name: "Chantier naval", role: "Construit et répare les navires." },
};

export interface Slot {
  id: string;
  x: number;
  z: number;
  /** Ground height of the levelled pad. */
  y: number;
  /** Radius of the levelled pad. */
  r: number;
  /** Rotation around the vertical axis; 0 faces the sea (+z). */
  turn: number;
  /** Null: free slot, waiting for a building. */
  kind: BuildingKind | null;
}

export const SLOTS: readonly Slot[] = [
  { id: "agora", x: 0, z: 1, y: 1.4, r: 5.2, turn: 0, kind: "market" },
  { id: "palace", x: 1, z: -12.5, y: 3.6, r: 5.8, turn: 0, kind: "palace" },
  { id: "acropolis", x: -11, z: -26, y: 10.5, r: 6.6, turn: 0.18, kind: "temple" },
  { id: "academy", x: 14.5, z: -9.5, y: 3.8, r: 4.6, turn: -0.35, kind: "academy" },
  { id: "tavern", x: 11.8, z: 2.8, y: 1.5, r: 4, turn: -0.45, kind: "tavern" },
  { id: "warehouse", x: -11.8, z: 3.2, y: 1.4, r: 4.4, turn: 0.4, kind: "warehouse" },
  { id: "barracks", x: -14, z: -9.5, y: 3.6, r: 4.8, turn: 0.35, kind: "barracks" },
  { id: "sawmill", x: 28, z: -13, y: 4, r: 4.4, turn: -0.6, kind: "sawmill" },
  { id: "winepress", x: -28, z: -11, y: 4.4, r: 4.2, turn: 0.55, kind: "winepress" },
  { id: "free-east", x: 25, z: -1.5, y: 1.9, r: 3.8, turn: -0.5, kind: null },
  { id: "free-west", x: -24.5, z: 0.5, y: 1.9, r: 3.8, turn: 0.5, kind: null },
  { id: "free-hill", x: 10, z: -23, y: 7.2, r: 4, turn: -0.15, kind: null },
  { id: "harbor", x: 4.5, z: 10.6, y: 0.9, r: 3.6, turn: 0, kind: "harbor" },
  { id: "shipyard", x: -19.5, z: 11.2, y: 0.9, r: 4, turn: 0.75, kind: "shipyard" },
];

/** Streets between slots, as polylines of ground points. */
export const STREETS: readonly (readonly [number, number])[][] = [
  [
    [4.5, 10],
    [3, 7],
    [0, 1],
  ],
  [
    [0, 1],
    [0.5, -5],
    [1, -11],
  ],
  [
    [0, 1],
    [6, 1.2],
    [11.8, 2.8],
  ],
  [
    [11.8, 2.8],
    [18, 2],
    [25, -1.5],
  ],
  [
    [25, -1.5],
    [28.5, -6],
    [28, -13],
  ],
  [
    [0, 1],
    [-6, 1.6],
    [-11.8, 3.2],
  ],
  [
    [-11.8, 3.2],
    [-18, 2.6],
    [-24.5, 0.5],
  ],
  [
    [-24.5, 0.5],
    [-28, -4],
    [-28, -11],
  ],
  [
    [-11.8, 3.2],
    [-16, 7],
    [-19, 10],
  ],
  [
    [0.5, -5],
    [-7, -6],
    [-14, -9.5],
  ],
  [
    [0.5, -5],
    [8, -6],
    [14.5, -9.5],
  ],
  [
    [-14, -9.5],
    [-19, -15],
    [-17.5, -20],
    [-11, -26],
  ],
  [
    [14.5, -9.5],
    [16, -16],
    [10, -23],
  ],
];

/** Building level tier of each kind for the three showcase cities. */
export type CitySize = "hameau" | "bourg" | "cite";

export const SHOWCASE: Record<CitySize, { label: string; houses: number; tiers: Record<BuildingKind, Tier> }> = {
  hameau: {
    label: "Hameau",
    houses: 9,
    tiers: {
      palace: 1,
      temple: 0,
      academy: 0,
      tavern: 1,
      market: 1,
      warehouse: 1,
      sawmill: 1,
      winepress: 0,
      barracks: 0,
      harbor: 1,
      shipyard: 0,
    },
  },
  bourg: {
    label: "Bourg",
    houses: 30,
    tiers: {
      palace: 2,
      temple: 1,
      academy: 1,
      tavern: 2,
      market: 2,
      warehouse: 2,
      sawmill: 2,
      winepress: 1,
      barracks: 1,
      harbor: 2,
      shipyard: 1,
    },
  },
  cite: {
    label: "Cité",
    houses: 62,
    tiers: {
      palace: 3,
      temple: 3,
      academy: 3,
      tavern: 3,
      market: 3,
      warehouse: 3,
      sawmill: 3,
      winepress: 3,
      barracks: 3,
      harbor: 3,
      shipyard: 3,
    },
  },
};
