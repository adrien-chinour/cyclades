/** Static description of the city: building kinds and the fixed slots they stand on. */

export type Tier = 0 | 1 | 2 | 3;

/** Three of these six, one on each free plot. */
export type UniqueKind = "lighthouse" | "theatre" | "gardens" | "oracle" | "arsenal" | "exchange";

export type CommonKind =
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
export type BuildingKind = CommonKind | UniqueKind;

export interface BuildingInfo {
  name: string;
  role: string;
}

export const BUILDINGS: Record<BuildingKind, BuildingInfo> = {
  palace: { name: "Palais", role: "Dirige la cité : aucun autre bâtiment ne peut le dépasser." },
  temple: { name: "Temple", role: "Veille sur la cité ; les habitants y trouvent du réconfort." },
  academy: { name: "Académie", role: "Les savants y préparent les découvertes." },
  tavern: { name: "Taverne", role: "Sert le vin qui rend les habitants heureux." },
  market: { name: "Agora", role: "Le cœur du commerce et des rencontres." },
  warehouse: { name: "Entrepôt", role: "Garde le bois, le vin et ce que rapportent les navires." },
  sawmill: { name: "Scierie", role: "Débite le bois de la forêt voisine." },
  winepress: { name: "Pressoir", role: "Transforme le raisin des coteaux en vin." },
  barracks: { name: "Caserne", role: "Forme les soldats et renforce la défense de la cité." },
  harbor: { name: "Port", role: "Arme les navires qui commercent avec les autres îles." },
  shipyard: { name: "Chantier naval", role: "Construit les trières, qui défendent la baie et portent tes soldats." },
  lighthouse: { name: "Phare", role: "Son feu se voit d’une île à l’autre, même par gros temps." },
  theatre: { name: "Théâtre", role: "On y rit, on y pleure, et on en parle toute la semaine." },
  gardens: { name: "Jardins suspendus", role: "De l’ombre et de l’eau : on vient vivre ici pour eux." },
  oracle: { name: "Oracle", role: "Ses réponses sont obscures. Les savants adorent ça." },
  arsenal: { name: "Arsenal", role: "Des armes bien forgées, rangées, comptées." },
  exchange: { name: "Comptoir", role: "Les marchands de toutes les îles y ont leur table." },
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

export type PlotId = "free-east" | "free-west" | "free-hill";
export const PLOT_IDS: readonly PlotId[] = ["free-east", "free-west", "free-hill"];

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
