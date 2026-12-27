import * as THREE from "three";
import type { BuildingKind, Tier } from "../data/city.ts";
import { C, Model } from "./kit.ts";

/** Draws a building around the origin, facing +z, inside its slot radius. */
type Draw = (m: Model, tier: Tier) => void;

/** Whitewashed cube house, the basic brick of the city. */
export function house(m: Model, w: number, d: number, h: number, floors: number, tiled: boolean): void {
  const front = d / 2;
  m.box(w, h, d, C.lime);
  m.door([-w * 0.22, 0, front], 0, 0.46, 0.8, m.rng() < 0.7 ? C.aegean : C.wood);
  m.window([w * 0.24, h * 0.45, front]);
  m.window([w / 2, h * 0.45, 0], Math.PI / 2);
  m.window([-w / 2, h * 0.45, 0], -Math.PI / 2);
  m.window([w * 0.2, h * 0.45, -front], Math.PI);
  if (tiled) {
    m.gable(w + 0.35, d + 0.4, 0.62, [0, h, 0]);
    return;
  }
  parapet(m, w, d, h);
  if (floors < 2) {
    if (m.rng() < 0.5) m.amphora([w * 0.3, h, -d * 0.2], 0.9);
    return;
  }
  const w2 = w * 0.62;
  const x2 = (w - w2) / 2;
  m.group({ at: [x2, h, -d * 0.08] }, () => {
    m.box(w2, h * 0.8, d * 0.84, C.lime);
    m.window([0, h * 0.32, d * 0.42]);
    m.window([0, h * 0.32, -d * 0.42], Math.PI);
    parapet(m, w2, d * 0.84, h * 0.8);
  });
  // Outside stairs to the terrace.
  for (let i = 0; i < 5; i++)
    m.box(0.3, (h * (i + 1)) / 5, 0.42, C.limeShade, [-w / 2 - 0.2, 0, front - 0.25 - i * 0.3]);
}

function parapet(m: Model, w: number, d: number, h: number): void {
  for (const s of [-1, 1]) {
    m.box(w + 0.08, 0.16, 0.12, C.limeShade, [0, h, (s * d) / 2]);
    m.box(0.12, 0.16, d + 0.08, C.limeShade, [(s * w) / 2, h, 0]);
  }
}

function brazier(m: Model, at: [number, number, number], s = 1): void {
  m.cyl(0.08 * s, 0.05 * s, 0.7 * s, C.dark, at, 5);
  m.cyl(0.12 * s, 0.26 * s, 0.18 * s, C.gold, [at[0], at[1] + 0.7 * s, at[2]], 7);
  m.add(new THREE.ConeGeometry(0.17 * s, 0.45 * s, 5), 0xff9a3c, { at: [at[0], at[1] + 1.08 * s, at[2]] }, "fire");
}

function steps(m: Model, w: number, d: number, n: number, rise: number, color: number = C.marble): number {
  for (let i = 0; i < n; i++) m.box(w - i * 0.42, rise, d - i * 0.42, i % 2 ? C.limeShade : color, [0, i * rise, 0]);
  return n * rise;
}

/** Coloured frieze and pediment disc shared by the noble buildings. */
function pediment(m: Model, w: number, d: number, h: number, y: number, roof: number = C.tile): void {
  m.box(w, 0.3, d, C.marble, [0, y, 0]);
  m.box(w + 0.02, 0.14, d + 0.02, C.aegean, [0, y + 0.12, 0]);
  m.box(w + 0.2, 0.1, d + 0.2, C.marble, [0, y + 0.3, 0]);
  m.group({ at: [0, y + 0.4, 0], rot: [0, Math.PI / 2, 0] }, () =>
    m.gable(d + 0.3, w + 0.3, h, [0, 0, 0], roof, C.marble),
  );
  m.add(new THREE.CylinderGeometry(h * 0.24, h * 0.24, 0.08, 10), C.gold, {
    at: [0, y + 0.4 + h * 0.38, d / 2 + 0.02],
    rot: [Math.PI / 2, 0, 0],
  });
}

const palace: Draw = (m, tier) => {
  const w = 4.2 + tier * 0.5;
  const base = steps(m, w + 2.6 + tier * 0.8, 5.6 + tier * 0.7, 1 + tier, 0.18);
  m.group({ at: [0, base, -0.3] }, () => {
    m.box(w, 2, 3, C.lime);
    m.box(w + 0.04, 0.35, 3.04, C.crimson);
    m.door([0, 0, 1.5], 0, 0.9, 1.4, C.woodDark);
    for (const s of [-1, 1]) {
      m.window([s * w * 0.3, 0.95, 1.5]);
      m.window([(s * w) / 2, 0.95, 0], (s * Math.PI) / 2);
    }
    m.colonnade([-w / 2 + 0.2, 0, 2.35], [w / 2 - 0.2, 0, 2.35], 4 + tier, 2, 0.15);
    m.box(w + 0.3, 0.22, 4.3, C.marble, [0, 2, 0.45]);
    if (tier === 1) m.hip(w + 0.5, 4.5, 1, [0, 2.2, 0.45]);
    else {
      m.group({ at: [0, 2.2, -0.2] }, () => {
        const w2 = w * 0.66;
        m.box(w2, 1.35, 2.3, C.lime);
        for (let i = 0; i < 4; i++) m.window([(i - 1.5) * (w2 / 4.4), 0.45, 1.15]);
        m.hip(w2 + 0.6, 2.9, 0.95, [0, 1.35, 0]);
      });
      for (const s of [-1, 1]) m.tree([s * (w / 2 - 0.35), 2.22, 1.9], 0.55);
    }
    if (tier < 2) return;
    for (const s of [-1, 1])
      m.group({ at: [s * (w / 2 + 0.75), 0, -0.2] }, () => {
        const h = tier === 3 && s === 1 ? 4.6 : 1.7;
        m.box(1.5, h, 2.5, C.lime);
        m.window([0, 0.8, 1.25]);
        if (h > 2) {
          m.window([0, 3.3, 1.25]);
          m.window([0.75, 3.3, 0], Math.PI / 2);
          m.box(1.75, 0.18, 2.75, C.marble, [0, h, 0]);
        }
        m.hip(1.9, 2.9, h > 2 ? 1.1 : 0.7, [0, h + (h > 2 ? 0.18 : 0), 0]);
      });
  });
  for (const s of [-1, 1]) m.banner([s * (w / 2 + 0.7), base, 2.5], C.crimson, 2.6);
  if (tier === 3) for (const s of [-1, 1]) brazier(m, [s * 1, base, 2.9]);
};

const temple: Draw = (m, tier) => {
  const w = [0, 3.4, 4.4, 5.4][tier];
  const d = [0, 5, 6.8, 8.4][tier];
  const h = [0, 2, 2.6, 3.2][tier];
  const front = [0, 4, 6, 6][tier];
  const flank = [0, 5, 8, 10][tier];
  const y = steps(m, w + 1.6, d + 1.6, 3, 0.2);
  m.group({ at: [0, y, 0] }, () => {
    const x = w / 2 - 0.25;
    const z = d / 2 - 0.25;
    const r = 0.13 + tier * 0.025;
    for (const s of [-1, 1]) {
      m.colonnade([-x, 0, s * z], [x, 0, s * z], front, h, r);
      const dz = (2 * z) / (flank - 1);
      m.colonnade([s * x, 0, -z + dz], [s * x, 0, z - dz], flank - 2, h, r);
    }
    m.box(w * 0.56, h, d * 0.62, C.limeShade);
    m.door([0, 0, d * 0.31], 0, w * 0.2, h * 0.7, C.gold);
    pediment(m, w, d, 0.6 + tier * 0.2, h);
    if (tier === 3)
      for (const [px, py, pz] of [
        [0, 1.95, d / 2],
        [-w / 2, 0.55, d / 2],
        [w / 2, 0.55, d / 2],
      ])
        m.add(new THREE.OctahedronGeometry(0.24), C.gold, { at: [px, h + py, pz], scale: [0.8, 1.5, 0.8] });
  });
  m.box(1.1, 0.6, 0.7, C.marble, [0, 0, d / 2 + 1.5]);
  if (tier > 1) for (const s of [-1, 1]) brazier(m, [s * (w / 2 + 0.3), 0, d / 2 + 1.3], 1.3);
};

const academy: Draw = (m, tier) => {
  const r = 1.3 + tier * 0.22;
  m.cyl(r + 1.1, r + 1.1, 0.2, C.marble, [0, 0, 0], 16);
  m.cyl(r + 0.75, r + 0.75, 0.2, C.limeShade, [0, 0.2, 0], 16);
  m.group({ at: [0, 0.4, 0] }, () => {
    const h = 1.9;
    m.cyl(r, r, h, C.lime, [0, 0, 0], 16);
    m.door([0, 0, r - 0.02], 0, 0.6, 1.2);
    const n = 10 + tier * 2;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      m.column(h, 0.11, [Math.sin(a) * (r + 0.48), 0, Math.cos(a) * (r + 0.48)]);
    }
    m.cyl(r + 0.68, r + 0.68, 0.26, C.marble, [0, h, 0], 16);
    m.cyl(r * 0.92, r * 0.88, 0.5, C.lime, [0, h + 0.26, 0], 16);
    m.dome(r * 0.95, C.aegean, [0, h + 0.7, 0], 16);
    m.cyl(0.1, 0.04, 0.5, C.gold, [0, h + 0.65 + r * 0.95, 0], 6);
  });
  if (tier > 1)
    for (const s of tier === 3 ? [-1, 1] : [-1])
      m.group({ at: [s * (r + 1.7), 0, -0.9], rot: [0, s * -0.25, 0] }, () => {
        m.box(1.7, 1.5, 2.8, C.lime);
        m.window([0, 0.6, 1.4]);
        m.window([s * 0.85, 0.6, 0], (s * Math.PI) / 2);
        m.group({ at: [0, 1.5, 0], rot: [0, Math.PI / 2, 0] }, () => m.gable(3.1, 2, 0.6, [0, 0, 0]));
      });
  if (tier === 3)
    // Armillary sphere on the forecourt.
    m.group({ at: [1.9, 0, 2.7] }, () => {
      m.box(0.6, 0.5, 0.6, C.marble);
      for (const rot of [
        [0, 0, 0],
        [Math.PI / 2, 0.4, 0],
        [0.7, Math.PI / 2, 0],
      ] as const)
        m.add(new THREE.TorusGeometry(0.55, 0.045, 4, 16), C.gold, { at: [0, 1.15, 0], rot });
      m.add(new THREE.IcosahedronGeometry(0.16), C.aegean, { at: [0, 1.15, 0] });
    });
};

function table(m: Model, x: number, z: number): void {
  m.cyl(0.07, 0.07, 0.36, C.woodDark, [x, 0, z], 5);
  m.cyl(0.36, 0.36, 0.07, C.plank, [x, 0.36, z], 8);
  for (const a of [0.4, 2.5, 4.6])
    m.cyl(0.12, 0.12, 0.22, C.wood, [x + Math.cos(a) * 0.56, 0, z + Math.sin(a) * 0.56], 6);
  m.amphora([x + 0.05, 0.43, z], 0.35);
}

const tavern: Draw = (m, tier) => {
  m.group({ at: [-0.6, 0, -1.3] }, () => house(m, 3.2, 2.2, 1.6, tier > 1 ? 2 : 1, false));
  // Vine-covered pergola.
  const w = 2.4 + tier * 0.6;
  m.group({ at: [0.1, 0, 1.1] }, () => {
    for (const x of [-w / 2, w / 2]) for (const z of [-0.9, 0.9]) m.cyl(0.08, 0.08, 1.5, C.lime, [x, 0, z], 6);
    for (let i = 0; i < 7; i++) m.box(0.07, 0.08, 2.3, C.wood, [-w / 2 + (w * i) / 6, 1.5, 0]);
    for (let i = 0; i < 7 + tier * 5; i++) {
      const at = [(m.rng() - 0.5) * w * 1.05, 1.62, (m.rng() - 0.5) * 2.1] as const;
      m.add(new THREE.IcosahedronGeometry(0.2 + m.rng() * 0.14), m.rng() < 0.3 ? C.leafDark : C.leaf, {
        at,
        scale: [1.2, 0.5, 1.2],
      });
      if (i % 3 === 0)
        m.add(new THREE.ConeGeometry(0.08, 0.26, 5), C.grape, { at: [at[0], 1.4, at[2]], rot: [Math.PI, 0, 0] });
    }
    table(m, -w * 0.24, 0.1);
    if (tier > 1) table(m, w * 0.26, -0.1);
  });
  if (tier > 1) table(m, -2.5, 1.4);
  if (tier === 3) {
    m.group({ at: [2.3, 0, -1.2], rot: [0, -0.15, 0] }, () => house(m, 1.8, 2, 1.4, 1, true));
    table(m, 2.7, 1.2);
  }
  for (let i = 0; i < 1 + tier; i++) m.amphora([-2.6 + (i % 2) * 0.4, 0, -0.1 + i * 0.28], 0.95);
  bougainvillea(m, [1.05, 0, -0.1]);
};

function bougainvillea(m: Model, at: [number, number, number]): void {
  for (let i = 0; i < 7; i++)
    m.add(new THREE.IcosahedronGeometry(0.17 + m.rng() * 0.12), i % 4 === 3 ? C.leaf : C.bougain, {
      at: [at[0] + (m.rng() - 0.5) * 0.35, at[1] + 0.2 + i * 0.22, at[2] + (m.rng() - 0.5) * 0.25],
    });
}

function stall(m: Model, at: [number, number, number], turn: number, color: number): void {
  m.group({ at, rot: [0, turn, 0] }, () => {
    m.box(1.5, 0.5, 0.6, C.plank, [0, 0, 0.1]);
    for (const x of [-0.75, 0.75]) {
      m.cyl(0.04, 0.04, 1.35, C.wood, [x, 0, 0.5], 5);
      m.cyl(0.04, 0.04, 1.6, C.wood, [x, 0, -0.5], 5);
    }
    for (let i = 0; i < 5; i++)
      m.add(new THREE.BoxGeometry(0.36, 0.06, 1.3), i % 2 ? C.sail : color, {
        at: [(i - 2) * 0.36, 1.5, 0],
        rot: [0.22, 0, 0],
      });
    for (let i = 0; i < 6; i++)
      m.add(new THREE.IcosahedronGeometry(0.12), [C.saffron, C.crimson, C.leaf][i % 3], {
        at: [(i - 2.5) * 0.23, 0.58, 0.1],
      });
  });
}

const market: Draw = (m, tier) => {
  m.cyl(4.9, 4.9, 0.12, C.stone, [0, 0.06, 0], 20);
  m.cyl(3.1, 3.1, 0.05, C.limeShade, [0, 0.16, 0], 20);
  // Fountain.
  m.group({ at: [0, 0.2, 0] }, () => {
    m.cyl(1.1, 1.1, 0.4, C.marble, [0, 0, 0], 10);
    m.cyl(0.92, 0.92, 0.04, 0x58c4cf, [0, 0.4, 0], 10);
    m.cyl(0.18, 0.13, 0.9, C.marble, [0, 0.3, 0], 8);
    m.cyl(0.12, 0.5, 0.2, C.marble, [0, 1.15, 0], 10);
    if (tier > 1) m.add(new THREE.OctahedronGeometry(0.22), C.gold, { at: [0, 1.65, 0], scale: [0.8, 1.6, 0.8] });
  });
  const colors = [C.crimson, C.aegean, C.saffron, C.leaf, C.bougain, C.aegean];
  for (let i = 0; i < tier * 2; i++) {
    const a = [-2.2, 2.2, -1.25, 1.25, -2.75, 2.75][i];
    stall(m, [Math.sin(a) * 3.4, 0.18, Math.cos(a) * 3.4], a + Math.PI, colors[i]);
  }
  if (tier === 3)
    // Stoa: a covered gallery behind the square.
    m.group({ at: [0, 0.16, -4] }, () => {
      m.box(3, 1.7, 0.7, C.lime, [0, 0, -0.2]);
      m.colonnade([-1.5, 0, 0.6], [1.5, 0, 0.6], 5, 1.7, 0.1);
      m.gable(3.5, 1.9, 0.6, [0, 1.7, 0.1]);
    });
};

const warehouse: Draw = (m, tier) => {
  for (let i = 0; i < tier; i++)
    m.group({ at: [(i - (tier - 1) / 2) * 2.35, 0, -0.7] }, () => {
      m.box(2.1, 1.6, 4, C.lime);
      m.box(2.14, 0.4, 4.04, C.stone);
      m.door([0, 0, 2], 0, 1, 1.2, C.woodDark);
      m.group({ at: [0, 1.6, 0], rot: [0, Math.PI / 2, 0] }, () =>
        m.gable(4.4, 2.45, 0.8, [0, 0, 0], i % 2 ? C.tileDark : C.tile),
      );
    });
  for (let i = 0; i < 3 + tier * 3; i++) m.amphora([-2.4 + (i % 6) * 0.42, 0, 2.1 + Math.floor(i / 6) * 0.45], 1.05);
  for (let i = 0; i < 1 + tier; i++) crate(m, [1.2 + (i % 2) * 0.72, i > 1 ? 0.55 : 0, 2.2 + (i % 3) * 0.1], 0.55);
};

function crate(m: Model, at: [number, number, number], s: number): void {
  m.box(s, s, s, C.plank, at, m.rng() * 0.5);
  m.box(s * 1.04, s * 0.14, s * 1.04, C.wood, [at[0], at[1] + s * 0.78, at[2]], 0);
}

function logs(m: Model, at: [number, number, number], len: number, rows: number, color: number): void {
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < rows - r; i++)
      m.add(new THREE.CylinderGeometry(0.19, 0.19, len, 7), color, {
        at: [at[0], at[1] + 0.19 + r * 0.33, at[2] + (i - (rows - r - 1) / 2) * 0.4],
        rot: [0, 0, Math.PI / 2],
      });
}

const sawmill: Draw = (m, tier) => {
  const w = 3 + tier * 0.5;
  m.group({ at: [-0.4, 0, -1.2] }, () => {
    for (const x of [-w / 2, 0, w / 2]) for (const z of [-1, 1]) m.box(0.2, 1.6, 0.2, C.woodDark, [x, 0, z]);
    m.box(w, 1.6, 0.12, C.wood, [0, 0, -1]);
    m.gable(w + 0.5, 2.6, 0.85, [0, 1.6, 0], C.tileDark, C.plank);
    // Saw pit: a log on trestles with its frame saw.
    for (const x of [-0.7, 0.7]) m.box(0.12, 0.6, 0.8, C.wood, [x, 0, 0.3]);
    logs(m, [0, 0.6, 0.3], 2.2, 1, C.plank);
    m.box(0.06, 1.1, 0.7, 0xb9c1c6, [0.2, 0.5, 0.3]);
  });
  logs(m, [-1.4, 0, 1.7], 2.2, 1 + tier, C.wood);
  for (let i = 0; i < 2 + tier * 2; i++)
    m.box(2, 0.09, 0.9, i % 2 ? C.plank : 0xd8b07a, [1.6, i * 0.11, 1.6], 0.03 * i);
  if (tier > 1) m.group({ at: [2.7, 0, -1.4] }, () => house(m, 1.5, 1.7, 1.4, 1, true));
  if (tier === 3) crane(m, [0.1, 0, 2.7], 2.6);
};

function crane(m: Model, at: [number, number, number], h: number, turn = 0.6): void {
  m.group({ at, rot: [0, turn, 0] }, () => {
    m.box(0.7, 0.14, 0.7, C.woodDark);
    m.beam([0, 0, 0], [0, h, 0], 0.16, C.wood);
    m.beam([0, h * 0.55, 0], [h * 0.62, h * 1.15, 0], 0.12, C.wood);
    m.beam([0, h, 0], [h * 0.62, h * 1.15, 0], 0.05, C.woodDark);
    m.beam([h * 0.62, h * 1.15, 0], [h * 0.62, h * 0.55, 0], 0.035, C.sail);
    m.box(0.42, 0.34, 0.42, C.plank, [h * 0.62, h * 0.4, 0]);
  });
}

const winepress: Draw = (m, tier) => {
  m.group({ at: [-0.9, 0, -1.2] }, () => house(m, 2.5, 2.1, 1.5, tier > 2 ? 2 : 1, tier < 3));
  // Treading vats.
  for (let i = 0; i < tier; i++) {
    const x = 1.6 - i * 1.5;
    const z = 0.9 + (i % 2) * 0.35;
    m.cyl(0.6, 0.66, 0.55, C.wood, [x, 0, z], 10);
    m.cyl(0.68, 0.68, 0.07, C.woodDark, [x, 0.36, z], 10);
    m.cyl(0.55, 0.55, 0.04, C.grape, [x, 0.54, z], 10);
  }
  // Lever press.
  m.group({ at: [1.7, 0, -1.1] }, () => {
    for (const z of [-0.35, 0.35]) m.box(0.16, 1.7, 0.16, C.woodDark, [-0.7, 0, z]);
    m.cyl(0.45, 0.45, 0.6, C.stone, [0, 0, 0], 8);
    m.beam([-0.8, 1.3, 0], [1.5, 0.9, 0], 0.17, C.wood);
    m.box(0.45, 0.45, 0.45, C.stoneDark, [1.35, 0.35, 0]);
  });
  for (let i = 0; i < 2 + tier * 3; i++) m.amphora([-2.6 + (i % 4) * 0.4, 0, 0.7 + Math.floor(i / 4) * 0.42], 1.05);
};

const barracks: Draw = (m, tier) => {
  const w = 6;
  const d = 5.4;
  const h = 0.9 + tier * 0.3;
  const color = tier === 1 ? C.stone : C.limeShade;
  // Yard wall with an opening on the front.
  m.box(w, h, 0.4, color, [0, 0, -d / 2]);
  for (const s of [-1, 1]) {
    m.box(0.4, h, d, color, [(s * w) / 2, 0, 0]);
    m.box(w / 2 - 0.9, h, 0.4, color, [s * (w / 4 + 0.45), 0, d / 2]);
    for (let i = 0; i < 6; i++) m.box(0.44, 0.24, 0.42, color, [(s * w) / 2, h, -d / 2 + 0.5 + i * 0.9]);
    m.box(0.55, h + 0.5, 0.6, C.stoneDark, [s * 0.95, 0, d / 2]);
    m.banner([s * 0.95, h + 0.5, d / 2], C.crimson, 1.5);
  }
  m.group({ at: [0, 0, -1.4] }, () => {
    m.box(4.2, 1.6, 1.9, C.lime);
    m.box(4.24, 0.3, 1.94, C.crimson);
    m.door([0, 0, 0.95], 0, 0.7, 1.1, C.crimson);
    for (const s of [-1, 1]) m.window([s * 1.3, 0.75, 0.95]);
    m.gable(4.6, 2.4, 0.8, [0, 1.6, 0]);
  });
  // Shields on a rack and training posts.
  for (let i = 0; i < 2 + tier; i++)
    m.add(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 10), i % 2 ? C.gold : C.crimson, {
      at: [-2.7, 0.55, 0.3 + i * 0.42],
      rot: [0, 0, Math.PI / 2 - 0.25],
    });
  for (let i = 0; i < tier; i++) {
    m.cyl(0.09, 0.09, 1, C.wood, [0.6 + i * 0.75, 0, 0.7], 6);
    m.box(0.6, 0.09, 0.09, C.wood, [0.6 + i * 0.75, 0.66, 0.7]);
    m.cyl(0.14, 0.14, 0.2, C.saffron, [0.6 + i * 0.75, 0.95, 0.7], 6);
  }
  if (tier > 1)
    for (const [x, z] of tier === 3
      ? [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]
      : [
          [-1, -1],
          [1, -1],
        ])
      m.group({ at: [(x * w) / 2, 0, (z * d) / 2] }, () => {
        m.box(1.15, h + 1.3, 1.15, color);
        m.window([0, h + 0.5, 0.58], 0, 0.22, 0.4);
        m.box(1.4, 0.16, 1.4, C.stoneDark, [0, h + 1.3, 0]);
        m.hip(1.5, 1.5, 0.75, [0, h + 1.46, 0]);
      });
};

const harbor: Draw = (m, tier) => {
  // Quay in stone, then a wooden pier over the water.
  m.box(7, 1.4, 2, C.stone, [0, -1.35, 1.4]);
  m.box(7.2, 0.16, 2.2, C.limeShade, [0, 0.02, 1.4]);
  const len = 4 + tier * 1.6;
  const pier = (x: number, l: number): void => {
    for (let i = 0; i < l / 0.42; i++) m.box(1.5, 0.1, 0.36, i % 3 ? C.plank : C.wood, [x, 0, 2.6 + i * 0.42]);
    for (let i = 0; i <= l / 1.6; i++)
      for (const s of [-1, 1]) m.cyl(0.11, 0.1, 3, C.woodDark, [x + s * 0.72, -2.6, 2.7 + i * 1.6], 6);
  };
  pier(tier > 1 ? -2 : 0, len);
  if (tier > 1) pier(2, len * 0.8);
  m.group({ at: [-2.1, 0.1, -0.9] }, () => house(m, 2, 1.6, 1.5, 1, true));
  if (tier > 1) m.group({ at: [1.9, 0.1, -1] }, () => house(m, 2.4, 1.6, 1.4, 2, false));
  for (let i = 0; i < 2 + tier; i++) crate(m, [0.2 + (i % 2) * 0.65, i > 1 ? 0.7 : 0.18, 1.2 + (i % 3) * 0.12], 0.52);
  for (let i = 0; i < 2 + tier * 2; i++) m.amphora([-1.6 - (i % 4) * 0.4, 0.18, 1 + Math.floor(i / 4) * 0.42], 0.95);
  crane(m, [2.8, 0.18, 1.6], 2 + tier * 0.35, -1.2);
};

const shipyard: Draw = (m, tier) => {
  // Slipway running down into the sea.
  for (let i = 0; i < 12; i++) m.box(3, 0.12, 0.34, i % 2 ? C.wood : C.plank, [0, 0.05 - i * 0.1, -1 + i * 0.62]);
  for (const s of [-1, 1]) m.beam([s * 1.15, 0.18, -1.3], [s * 1.15, -1.05, 6], 0.16, C.woodDark);
  // Hull in progress: keel, ribs, then planks as the tier grows.
  m.group({ at: [0, 0.45, 0.8], rot: [0.16, 0, 0] }, () => {
    m.box(0.16, 0.18, 4.4, C.woodDark);
    for (let i = 0; i < 8; i++) {
      const z = -1.8 + i * 0.52;
      const k = Math.sin(((i + 1) / 9) * Math.PI) ** 0.6;
      for (const s of [-1, 1]) {
        m.beam([0, 0.1, z], [s * 0.75 * k, 0.45, z], 0.1, C.plank);
        m.beam([s * 0.75 * k, 0.45, z], [s * 0.95 * k, 1.25, z], 0.1, C.plank);
        if (i < 7 && tier > 1) {
          const k2 = Math.sin(((i + 2) / 9) * Math.PI) ** 0.6;
          for (let p = 0; p < tier; p++)
            m.beam(
              [s * (0.8 + p * 0.07) * k, 0.5 + p * 0.27, z],
              [s * (0.8 + p * 0.07) * k2, 0.5 + p * 0.27, z + 0.52],
              0.15,
              C.wood,
            );
        }
      }
    }
    m.beam([0, 0.1, 2.1], [0, 1.6, 2.75], 0.14, C.woodDark);
    m.beam([0, 0.1, -2.1], [0, 1.5, -2.6], 0.14, C.woodDark);
  });
  m.group({ at: [-2.7, 0, -1.4] }, () => house(m, 1.7, 2, 1.5, 1, true));
  if (tier > 1) crane(m, [2.2, 0, 0], 3, 2.6);
  logs(m, [2.6, 0, -2], 1.8, 1 + tier, C.wood);
  if (tier === 3)
    m.group({ at: [0, 0, -3] }, () => {
      for (const x of [-1.7, 1.7]) for (const z of [-0.7, 0.7]) m.box(0.2, 2.3, 0.2, C.woodDark, [x, 0, z]);
      m.gable(4, 2, 0.8, [0, 2.3, 0], C.tileDark, C.plank);
    });
};

const lighthouse: Draw = (m, tier) => {
  const h = 2 + tier * 1.1;
  steps(m, 4.6, 4.6, 1 + tier, 0.2);
  const y = 0.2 * (1 + tier);
  m.box(2.2, h, 2.2, C.lime, [0, y, 0]);
  m.door([0, y, 1.1], 0, 0.6, 1.1);
  for (let i = 1; i <= tier; i++) for (const s of [-1, 1]) m.window([s * 0.5, y + i * 1.1, 1.1]);
  m.box(2.5, 0.2, 2.5, C.marble, [0, y + h, 0]);
  m.cyl(0.95, 0.8, 1 + tier * 0.45, C.lime, [0, y + h + 0.2, 0], 8);
  const top = y + h + 1.2 + tier * 0.45;
  m.cyl(1.1, 1.1, 0.16, C.aegean, [0, top, 0], 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.cyl(0.08, 0.08, 0.9, C.marble, [Math.sin(a) * 0.78, top + 0.16, Math.cos(a) * 0.78], 5);
  }
  m.cyl(0.3, 0.45, 0.2, C.gold, [0, top + 0.16, 0], 8);
  m.add(new THREE.ConeGeometry(0.34, 0.8, 6), 0xffa445, { at: [0, top + 0.72, 0] }, "fire");
  m.cyl(1.05, 0.05, 0.7, tier === 3 ? C.gold : C.tile, [0, top + 1.06, 0], 8);
  if (tier > 1) m.group({ at: [2.6, 0, 1.3], rot: [0, -0.4, 0] }, () => house(m, 1.6, 1.5, 1.3, 1, true));
  if (tier === 3) for (const s of [-1, 1]) brazier(m, [s * 1.9, 0, 2.8], 1.2);
};

const theatre: Draw = (m, tier) => {
  const rows = 3 + tier;
  // Tiers of seats climbing away from the sea.
  for (let r = 0; r < rows; r++) {
    const radius = 1.5 + r * 0.42;
    const n = 9 + r * 2;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + 0.5) / n - 0.5) * 3.3;
      m.box(
        (radius * 3.5) / n,
        0.26 + r * 0.26,
        0.46,
        r % 2 ? C.limeShade : C.marble,
        [Math.sin(a) * radius, 0, Math.cos(a) * radius + 0.4],
        a,
      );
    }
  }
  m.cyl(1.3, 1.3, 0.08, C.stone, [0, 0, 0.4], 16);
  m.cyl(0.25, 0.25, 0.4, C.marble, [0, 0.06, 0.4], 8);
  // Stage and its painted wall.
  m.box(4 + tier * 0.4, 0.4, 1.1, C.plank, [0, 0, 2.3]);
  if (tier > 1) {
    m.colonnade([-2, 0.4, 2.7], [2, 0.4, 2.7], 4 + tier, 1.3, 0.09);
    m.box(4.6, 0.2, 0.5, C.marble, [0, 1.7, 2.7]);
    for (const s of [-1, 1]) m.box(0.8, 1.1, 0.06, s > 0 ? C.crimson : C.aegean, [s * 1.2, 0.5, 2.62]);
  }
  if (tier === 3) for (const s of [-1, 1]) m.banner([s * 2.9, 0, 2.2], C.crimson, 3);
};

const gardens: Draw = (m, tier) => {
  for (let i = 0; i <= tier; i++) {
    const w = 6 - i * 1.35;
    const y = i * 0.95;
    m.box(w, 0.95, w * 0.82, i % 2 ? C.lime : C.limeShade, [0, y, -0.5 - i * 0.15]);
    const front = (w * 0.82) / 2 - 0.5 - i * 0.15;
    for (let k = 0; k < 5; k++) m.box(w / 7, 0.62, 0.05, C.stoneDark, [(k - 2) * (w / 5.2), y + 0.05, front + 0.01]);
    // Greenery spills over every edge.
    for (let k = 0; k < 13 - i * 2; k++) {
      const x = (m.rng() - 0.5) * w;
      const edge = k % 3 ? front - 0.15 : (m.rng() - 0.5) * w * 0.6;
      m.add(new THREE.IcosahedronGeometry(0.24 + m.rng() * 0.2), [C.leaf, C.leafDark, C.leaf, C.bougain][k % 4], {
        at: [k % 3 ? x : (Math.sign(x) * w) / 2, y + 0.98, edge],
        scale: [1.2, 0.75, 1],
      });
    }
  }
  const top = (tier + 1) * 0.95;
  m.tree([-0.45, top, -0.9], 1.1 + tier * 0.12);
  if (tier > 1) m.tree([0.6, top, -1.1], 1);
  // Water runs down to a basin.
  m.box(0.34, top, 0.12, 0x58c4cf, [1.1, 0, 1.96 - 0.02]);
  m.cyl(0.95, 0.95, 0.3, C.marble, [1.1, 0, 2.7], 10);
  m.cyl(0.8, 0.8, 0.04, 0x58c4cf, [1.1, 0.3, 2.7], 10);
};

const oracle: Draw = (m, tier) => {
  // A cleft rock, and a round shrine in front of it.
  for (const [x, z, s] of [
    [-1.6, -2, 1.7],
    [0.6, -2.5, 2.1],
    [2.2, -1.7, 1.3],
  ])
    m.add(new THREE.DodecahedronGeometry(s), C.stoneDark, {
      at: [x, s * 0.45, z],
      rot: [x, z, 0],
      scale: [1, 0.95, 0.8],
    });
  const r = 1.2 + tier * 0.15;
  m.cyl(r + 0.7, r + 0.7, 0.18, C.marble, [0, 0, 0.4], 14);
  m.group({ at: [0, 0.18, 0.4] }, () => {
    const n = 7 + tier;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      m.column(1.7, 0.11, [Math.sin(a) * r, 0, Math.cos(a) * r]);
    }
    m.cyl(r + 0.25, r + 0.25, 0.2, C.marble, [0, 1.7, 0], 14);
    m.cyl(r + 0.3, 0.1, 0.8, C.grape, [0, 1.9, 0], 14);
    m.add(new THREE.OctahedronGeometry(0.2 + tier * 0.05), 0x9fe3ee, { at: [0, 2.95, 0], scale: [0.8, 1.5, 0.8] });
    brazier(m, [0, 0, 0], 1.2);
  });
  if (tier > 1)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        m.add(new THREE.OctahedronGeometry(0.3), 0x8fd9ea, {
          at: [s * (2 + i * 0.35), 0.35 + i * 0.12, 0.4 - i * 0.7],
          scale: [0.6, 1.5, 0.6],
        });
  if (tier === 3) for (const s of [-1, 1]) brazier(m, [s * 1.3, 0, 2.7], 1.3);
};

const arsenal: Draw = (m, tier) => {
  for (let i = 0; i < tier; i++)
    m.group({ at: [(i - (tier - 1) / 2) * 2.2, 0, -0.9] }, () => {
      m.box(2, 1.5, 3.6, C.stone);
      m.box(2.04, 0.3, 3.64, C.crimson, [0, 1.1, 0]);
      m.door([0, 0, 1.8], 0, 1.1, 1.15, C.woodDark);
      m.group({ at: [0, 1.5, 0], rot: [0, Math.PI / 2, 0] }, () => m.gable(4, 2.3, 0.8, [0, 0, 0], C.tileDark));
    });
  // Shields, spears and an anvil in the yard.
  for (let i = 0; i < 3 + tier; i++)
    m.add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), i % 2 ? C.gold : C.crimson, {
      at: [-2.2 + i * 0.75, 0.42, 1.7],
      rot: [Math.PI / 2 - 0.3, 0, 0],
    });
  for (let i = 0; i < 4 + tier * 2; i++) m.beam([1.4 + i * 0.13, 0, 2.7], [1.5 + i * 0.13, 1.8, 2.45], 0.05, C.wood);
  m.box(1.4, 0.12, 0.12, C.woodDark, [1.9, 0.85, 2.5]);
  m.box(0.45, 0.4, 0.45, C.woodDark, [-1.6, 0, 2.7]);
  m.box(0.7, 0.24, 0.3, C.dark, [-1.6, 0.4, 2.7]);
  if (tier > 1) m.banner([0, 0, 2.6], C.crimson, 3.2);
};

const exchange: Draw = (m, tier) => {
  const w = 4 + tier * 0.7;
  const base = steps(m, w + 0.9, 4, 2, 0.16);
  m.group({ at: [0, base, -0.4] }, () => {
    m.box(w, 1.8, 1.7, C.lime, [0, 0, -0.7]);
    m.colonnade([-w / 2 + 0.2, 0, 1], [w / 2 - 0.2, 0, 1], 4 + tier, 1.8, 0.12);
    m.box(w + 0.2, 0.2, 3, C.marble, [0, 1.8, -0.1]);
    m.box(w + 0.22, 0.1, 3.02, C.saffron, [0, 1.86, -0.1]);
    if (tier === 1) m.gable(w + 0.4, 3.2, 0.8, [0, 2, -0.1]);
    else {
      m.box(w * 0.6, 1.2, 1.8, C.lime, [0, 2, -0.4]);
      for (let i = 0; i < 4; i++) m.window([(i - 1.5) * 0.65, 2.4, 0.5]);
      m.hip(w * 0.6 + 0.6, 2.4, 0.9, [0, 3.2, -0.4], tier === 3 ? C.aegean : C.tile);
    }
    for (const s of [-1, 0, 1]) m.door([s * w * 0.28, 0, 0.15], 0, 0.55, 1.1, C.woodDark);
  });
  stall(m, [-1.7, 0, 2.7], 0.15, C.saffron);
  if (tier > 1) stall(m, [1.7, 0, 2.7], -0.15, C.leaf);
  for (let i = 0; i < 2 + tier; i++) crate(m, [-0.4 + (i % 2) * 0.6, i > 1 ? 0.5 : 0, 2.5 + (i % 3) * 0.1], 0.5);
  for (let i = 0; i < tier * 2; i++) m.amphora([w / 2 + 0.55, 0, -1.2 + i * 0.42], 0.95);
};

const DRAW: Record<BuildingKind, Draw> = {
  palace,
  temple,
  academy,
  tavern,
  market,
  warehouse,
  sawmill,
  winepress,
  barracks,
  harbor,
  shipyard,
  lighthouse,
  theatre,
  gardens,
  oracle,
  arsenal,
  exchange,
};

/** Tier 0 is a free slot: levelled ground, pegs and a sign. */
export function buildBuilding(kind: BuildingKind | null, tier: Tier, radius: number): THREE.Group {
  const m = new Model(kind ? kind.length * 31 + tier : 5);
  if (kind && tier > 0) DRAW[kind](m, tier);
  else freeSlot(m, Math.min(radius, 3.4));
  return m.build();
}

function freeSlot(m: Model, r: number): void {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    m.box(0.36, 0.14, 0.24, C.limeShade, [Math.sin(a) * r * 0.8, -0.02, Math.cos(a) * r * 0.8], a);
  }
  m.beam([0, 0, 0], [0, 1.3, 0], 0.1, C.woodDark);
  m.box(0.9, 0.5, 0.08, C.plank, [0, 0.8, 0.07]);
  m.box(0.4, 0.09, 0.03, C.aegean, [0, 1, 0.12]);
  m.box(0.09, 0.4, 0.03, C.aegean, [0, 0.85, 0.12]);
}

/** Poles, walkways and materials around a building site. */
export function buildScaffold(radius: number): THREE.Group {
  const m = new Model(12);
  const r = radius * 0.86;
  const n = 10;
  const at = (i: number, y: number): [number, number, number] => {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  for (let i = 0; i < n; i++) {
    m.beam(at(i, 0), at(i, 3), 0.1, C.wood);
    // The front stays open, to see the building.
    if (i === 0 || i === n - 1) continue;
    for (const y of [1.3, 2.5]) m.beam(at(i, y), at(i + 1, y), i % 2 ? 0.16 : 0.13, C.plank);
    if (i % 2) m.beam(at(i, 0.1), at(i + 1, 1.3), 0.07, C.woodDark);
  }
  logs(m, [r * 0.55, 0, r * 0.75], 1.4, 2, C.wood);
  crate(m, [-r * 0.6, 0, r * 0.72], 0.5);
  return m.build();
}
