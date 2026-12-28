/** Turn-based battles: the board, the troops and the pirates of each lair. Nothing here is left to luck. */

import type { Unit } from "./war.ts";

export const COLS = 7;
export const ROWS = 7;
export const CELLS = COLS * ROWS;
/** A battle not won by then is lost: the pirates have called for help. */
export const LAST_TURN = 12;
/** Most groups on each side. */
export const GROUPS = 5;

export type Kind = Exclude<Unit, "trireme">;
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

export interface Terrain {
  name: string;
  about: string;
  hour: "matin" | "midi" | "couchant" | "nuit";
  rocks: readonly number[];
  hills: readonly number[];
  /** The pirates, those who matter first: a weak lair only has the first groups. */
  foes: readonly { kind: Kind; share: number; at: number; holds?: boolean }[];
}

/** The player lands on row 0, the pirates wait at the top. */
export const TERRAINS: readonly Terrain[] = [
  {
    name: "La crique",
    about: "Des archers tiennent la colline. Peu de monde pour les protéger.",
    hour: "matin",
    rocks: [cell(1, 3), cell(5, 2)],
    hills: [cell(3, 5), cell(4, 5), cell(1, 1)],
    foes: [
      { kind: "archer", share: 1, at: cell(3, 5), holds: true },
      { kind: "hoplite", share: 1.1, at: cell(3, 4), holds: true },
      { kind: "archer", share: 1, at: cell(4, 5), holds: true },
      { kind: "archer", share: 1, at: cell(1, 5) },
      { kind: "hoplite", share: 0.9, at: cell(5, 5) },
    ],
  },
  {
    name: "La plaine aux chevaux",
    about: "Des cavaliers qui n’attendent pas. Ils cherchent tes archers.",
    hour: "midi",
    rocks: [cell(2, 2), cell(4, 3)],
    hills: [cell(3, 1), cell(1, 4), cell(5, 4)],
    foes: [
      { kind: "rider", share: 1, at: cell(1, 6) },
      { kind: "rider", share: 1, at: cell(5, 6) },
      { kind: "archer", share: 0.95, at: cell(2, 6) },
      { kind: "hoplite", share: 0.95, at: cell(4, 5) },
      { kind: "rider", share: 0.95, at: cell(3, 6) },
    ],
  },
  {
    name: "Le col",
    about: "Un passage étroit, bien gardé. Les flèches passent, les chevaux non.",
    hour: "matin",
    rocks: [cell(0, 3), cell(1, 3), cell(4, 3), cell(5, 3)],
    hills: [cell(2, 5), cell(5, 1)],
    foes: [
      { kind: "hoplite", share: 1.1, at: cell(2, 4), holds: true },
      { kind: "hoplite", share: 1, at: cell(3, 4), holds: true },
      { kind: "archer", share: 0.9, at: cell(2, 5), holds: true },
      { kind: "hoplite", share: 1, at: cell(6, 4), holds: true },
      { kind: "archer", share: 0.9, at: cell(4, 5) },
    ],
  },
  {
    name: "Les ruines",
    about: "Des pierres partout, et des cavaliers cachés derrière.",
    hour: "couchant",
    rocks: [cell(1, 2), cell(3, 3), cell(5, 2), cell(2, 5), cell(4, 5)],
    hills: [cell(3, 5), cell(0, 4)],
    foes: [
      { kind: "rider", share: 1, at: cell(0, 5) },
      { kind: "archer", share: 1, at: cell(3, 5), holds: true },
      { kind: "rider", share: 1, at: cell(6, 5) },
      { kind: "hoplite", share: 1, at: cell(3, 4), holds: true },
      { kind: "hoplite", share: 0.9, at: cell(1, 4) },
    ],
  },
  {
    name: "La grève aux feux",
    about: "Ils t’attendent près de l’eau, en rangs serrés.",
    hour: "nuit",
    rocks: [cell(0, 2), cell(6, 3)],
    hills: [cell(2, 3), cell(4, 6)],
    foes: [
      { kind: "hoplite", share: 1.1, at: cell(3, 3) },
      { kind: "archer", share: 1, at: cell(4, 4) },
      { kind: "hoplite", share: 1.1, at: cell(4, 3) },
      { kind: "archer", share: 1, at: cell(2, 4) },
      { kind: "rider", share: 0.9, at: cell(1, 4) },
    ],
  },
  {
    name: "Le grand camp",
    about: "Une ligne d’hoplites entre les rochers, des archers derrière, des cavaliers sur le flanc.",
    hour: "couchant",
    rocks: [cell(0, 4), cell(2, 4), cell(5, 4), cell(3, 2)],
    hills: [cell(3, 6), cell(5, 1), cell(1, 2)],
    foes: [
      { kind: "hoplite", share: 1.1, at: cell(3, 4), holds: true },
      { kind: "archer", share: 0.95, at: cell(3, 6), holds: true },
      { kind: "rider", share: 1, at: cell(6, 5) },
      { kind: "hoplite", share: 1, at: cell(1, 4), holds: true },
      { kind: "archer", share: 0.9, at: cell(2, 5), holds: true },
    ],
  },
];

/** Where groups land, the first ones in the middle. */
export const LANDING = [cell(3, 0), cell(2, 0), cell(4, 0), cell(1, 0), cell(5, 0)] as const;

export const terrainOf = (lair: number): number => (lair - 1) % TERRAINS.length;
/** Pirates of a lair, all groups together. */
export const pirates = (lair: number): number => Math.round(8 * 1.245 ** (lair - 1));

export interface Band {
  kind: Kind;
  count: number;
  at: number;
  holds: boolean;
}
export function lairBands(lair: number): Band[] {
  const foes = TERRAINS[terrainOf(lair)].foes.slice(0, Math.min(GROUPS, 1 + Math.ceil(lair / 2)));
  const shares = foes.reduce((sum, f) => sum + f.share, 0);
  return foes.map((f) => ({
    kind: f.kind,
    at: f.at,
    holds: f.holds ?? false,
    count: Math.max(1, Math.round((pirates(lair) * f.share) / shares)),
  }));
}

export const matchupText = (k: Kind): string => {
  const loses = KIND_IDS.find((o) => KINDS[o].beats === k)!;
  return `Forts contre les ${KINDS[KINDS[k].beats].plural.toLowerCase()}, faibles contre les ${KINDS[loses].plural.toLowerCase()}.`;
};
