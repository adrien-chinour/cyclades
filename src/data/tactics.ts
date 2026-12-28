/** Turn-based battles: the board, the troops and the three battles of the demo. Nothing here is left to luck. */

export const COLS = 7;
export const ROWS = 7;
export const CELLS = COLS * ROWS;
/** A battle not won by then is lost: the pirates have called for help. */
export const LAST_TURN = 12;
/** Groups the player brings. */
export const GROUPS = 5;

export type Kind = "hoplite" | "archer" | "rider";
export interface KindInfo {
  name: string;
  plural: string;
  move: number;
  range: number;
  /** Health and damage of one soldier. */
  health: number;
  damage: number;
  beats: Kind;
  role: string;
}
export const KINDS: Record<Kind, KindInfo> = {
  hoplite: {
    name: "Hoplite",
    plural: "Hoplites",
    move: 2,
    range: 1,
    health: 10,
    damage: 3.2,
    beats: "rider",
    role: "Un ennemi qui arrive à leur contact doit s’arrêter.",
  },
  archer: {
    name: "Archer",
    plural: "Archers",
    move: 2,
    range: 3,
    health: 6,
    damage: 2.4,
    beats: "hoplite",
    role: "Tirent à trois cases sans riposte. Faibles au contact.",
  },
  rider: {
    name: "Cavalier",
    plural: "Cavaliers",
    move: 4,
    range: 1,
    health: 9,
    damage: 2.8,
    beats: "archer",
    role: "Chaque case parcourue avant de frapper ajoute 10 %.",
  },
};
export const KIND_IDS = Object.keys(KINDS) as Kind[];

export const STRONG = 1.5;
export const WEAK = 0.75;
/** Damage taken on a hill, or on guard. */
export const COVER = 0.75;
export const GUARD = 0.7;
/** Archers on a hill see one cell further. Forced to fight hand to hand, they do half as much. */
export const HILL_RANGE = 1;
export const CLUMSY = 0.5;
export const CHARGE = 0.1;

export const cell = (col: number, row: number): number => row * COLS + col;
export const colOf = (c: number): number => c % COLS;
export const rowOf = (c: number): number => Math.floor(c / COLS);

/** Rows are shifted by half a cell every other one. */
const cube = (c: number): [number, number] => {
  const row = rowOf(c);
  return [colOf(c) - (row - (row & 1)) / 2, row];
};
export function distance(a: number, b: number): number {
  const [aq, ar] = cube(a);
  const [bq, br] = cube(b);
  const [q, r] = [aq - bq, ar - br];
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}
const ALL = Array.from({ length: CELLS }, (_, i) => i);
export const NEIGHBOURS: readonly (readonly number[])[] = ALL.map((a) => ALL.filter((b) => distance(a, b) === 1));

export interface Field {
  name: string;
  about: string;
  hour: "matin" | "midi" | "couchant" | "nuit";
  /** Soldiers in each of the player's groups. */
  size: number;
  /** Groups ashore on the first turn; the others land on the second. */
  landing: number;
  rocks: readonly number[];
  hills: readonly number[];
  foes: readonly { kind: Kind; count: number; at: number; holds?: boolean }[];
}

/** The player lands on row 0, the pirates wait at the top. */
export const FIELDS: readonly Field[] = [
  {
    name: "La crique",
    about: "Des archers tiennent la colline. Peu de monde pour les protéger.",
    hour: "matin",
    size: 20,
    landing: 5,
    rocks: [cell(1, 3), cell(5, 2)],
    hills: [cell(3, 5), cell(4, 5), cell(1, 1)],
    foes: [
      { kind: "archer", count: 17, at: cell(3, 5), holds: true },
      { kind: "archer", count: 17, at: cell(4, 5), holds: true },
      { kind: "hoplite", count: 20, at: cell(3, 4), holds: true },
      { kind: "archer", count: 17, at: cell(1, 5) },
      { kind: "hoplite", count: 16, at: cell(5, 5) },
    ],
  },
  {
    name: "La plaine aux chevaux",
    about: "Des cavaliers qui n’attendent pas. Ils cherchent tes archers.",
    hour: "midi",
    size: 22,
    landing: 4,
    rocks: [cell(2, 2), cell(4, 3)],
    hills: [cell(3, 1), cell(1, 4), cell(5, 4)],
    foes: [
      { kind: "rider", count: 22, at: cell(1, 6) },
      { kind: "rider", count: 22, at: cell(5, 6) },
      { kind: "rider", count: 20, at: cell(3, 6) },
      { kind: "archer", count: 20, at: cell(2, 6) },
      { kind: "hoplite", count: 20, at: cell(4, 5) },
    ],
  },
  {
    name: "Le camp du Borgne",
    about: "Une ligne d’hoplites entre les rochers, des archers derrière, des cavaliers sur le flanc.",
    hour: "couchant",
    size: 24,
    landing: 4,
    rocks: [cell(0, 4), cell(2, 4), cell(5, 4), cell(3, 2)],
    hills: [cell(3, 6), cell(5, 1), cell(1, 2)],
    foes: [
      { kind: "hoplite", count: 26, at: cell(3, 4), holds: true },
      { kind: "hoplite", count: 24, at: cell(1, 4), holds: true },
      { kind: "archer", count: 22, at: cell(3, 6), holds: true },
      { kind: "archer", count: 20, at: cell(2, 5), holds: true },
      { kind: "rider", count: 24, at: cell(6, 5) },
    ],
  },
];
/** Where the groups land, from left to right. */
export const LANDING = [cell(1, 0), cell(2, 0), cell(3, 0), cell(4, 0), cell(5, 0)] as const;

export const matchupText = (k: Kind): string => {
  const loses = KIND_IDS.find((o) => KINDS[o].beats === k)!;
  return `Forts contre les ${KINDS[KINDS[k].beats].plural.toLowerCase()}, faibles contre les ${KINDS[loses].plural.toLowerCase()}.`;
};
