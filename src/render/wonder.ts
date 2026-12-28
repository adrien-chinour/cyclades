import * as THREE from "three";
import { STAGES } from "../data/wonder.ts";
import { C, Model } from "./kit.ts";

const BRONZE = 0xb27a3e;
const BRONZE_DARK = 0x8f5c2c;
const GOLD = 0xe8b440;
const PATINA = 0x4f9a86;

/** Heights where each stage begins, for the scaffolding. */
const FLOORS = [0, 2.9, 5.7, 8.3, 9.6, 9.6];

function base(m: Model): void {
  for (const [i, w] of [5.4, 4.7, 4].entries()) m.box(w, 0.4, w * 0.9, i % 2 ? C.limeShade : C.marble, [0, i * 0.4, 0]);
  m.box(3.3, 1.4, 2.8, C.marble, [0, 1.2, 0]);
  m.box(3.36, 0.26, 2.86, C.aegean, [0, 1.95, 0]);
  m.box(3.6, 0.3, 3.1, C.marble, [0, 2.6, 0]);
  for (const x of [-1, 0, 1]) m.cyl(0.24, 0.24, 0.1, GOLD, [x, 1.5, 1.38], 8);
}

function legs(m: Model): void {
  for (const [s, z] of [
    [-1, -0.1],
    [1, 0.3],
  ]) {
    m.box(0.62, 0.24, 1.05, BRONZE_DARK, [s * 0.58, 2.9, z + 0.15]);
    m.cyl(0.27, 0.4, 1.35, GOLD, [s * 0.58, 3.12, z], 9);
    m.cyl(0.38, 0.52, 1.35, BRONZE, [s * 0.55, 4.45, z * 0.6], 9);
  }
  // Drapery falling behind, which also holds the statue up.
  m.box(1.7, 2.9, 0.4, PATINA, [0, 2.9, -0.75]);
}

function torso(m: Model): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    m.box(0.5, 0.95, 0.16, i % 2 ? BRONZE_DARK : GOLD, [Math.sin(a) * 0.82, 5.05, Math.cos(a) * 0.62], a);
  }
  m.cyl(0.95, 0.85, 0.3, GOLD, [0, 5.85, 0], 10);
  m.group({ scale: [1, 1, 0.74] }, () => {
    m.cyl(0.82, 1.18, 1.5, BRONZE, [0, 6.1, 0], 10);
    m.cyl(1.18, 0.75, 0.42, BRONZE, [0, 7.6, 0], 10);
  });
  m.box(0.1, 1.1, 0.1, GOLD, [0, 6.3, 0.82]);
  for (const s of [-1, 1])
    m.add(new THREE.IcosahedronGeometry(0.42, 1), GOLD, { at: [s * 0.45, 7.2, 0.55], scale: [1, 0.75, 0.6] });
  m.box(2, 4.6, 0.28, PATINA, [0, 3.2, -0.85]);
  m.add(new THREE.BoxGeometry(0.5, 2.3, 0.22), PATINA, { at: [0, 6.95, 0.78], rot: [0, 0, 0.75] });
}

function head(m: Model): void {
  m.cyl(0.32, 0.32, 0.4, BRONZE, [0, 7.95, 0], 8);
  m.add(new THREE.IcosahedronGeometry(0.66, 1), BRONZE, { at: [0, 8.8, 0], scale: [0.9, 1.1, 0.95] });
  m.add(new THREE.IcosahedronGeometry(0.68, 1), BRONZE_DARK, { at: [0, 8.98, -0.16] });
  m.box(0.14, 0.3, 0.18, BRONZE, [0, 8.65, 0.6]);
  // One arm lifts the torch, the other rests on the shield.
  m.beam([1.05, 7.6, 0], [1.95, 8.5, 0.25], 0.46, BRONZE);
  m.beam([1.95, 8.4, 0.25], [2.1, 9.9, 0.4], 0.38, BRONZE);
  m.beam([2.1, 9.7, 0.4], [2.15, 10.9, 0.4], 0.2, C.woodDark);
  m.beam([-1.05, 7.6, 0], [-1.65, 6.3, 0.25], 0.46, BRONZE);
  m.beam([-1.65, 6.4, 0.25], [-1.6, 5.4, 0.8], 0.38, BRONZE);
  m.add(new THREE.CylinderGeometry(1.15, 1.15, 0.18, 16), BRONZE_DARK, {
    at: [-1.75, 4.5, 0.95],
    rot: [Math.PI / 2, 0, 0.1],
  });
  m.add(new THREE.CylinderGeometry(0.9, 0.9, 0.24, 16), GOLD, { at: [-1.75, 4.5, 0.95], rot: [Math.PI / 2, 0, 0.1] });
  m.add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), PATINA, {
    at: [-1.75, 4.5, 0.95],
    rot: [Math.PI / 2, 0, 0.1],
  });
}

function crown(m: Model): void {
  m.cyl(0.66, 0.7, 0.2, GOLD, [0, 9.1, -0.05], 12);
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) / 9) * Math.PI * 1.5;
    m.add(new THREE.ConeGeometry(0.11, 1, 4), GOLD, {
      at: [Math.sin(a) * 1.02, 9.55 + Math.cos(a) * 0.18, Math.cos(a) * 0.5 - 0.1],
      rot: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.95],
    });
  }
  m.cyl(0.24, 0.56, 0.45, GOLD, [2.16, 10.85, 0.4], 9);
  m.add(new THREE.ConeGeometry(0.46, 1.5, 7), 0xff9a3c, { at: [2.16, 12, 0.4] }, "fire");
  m.add(new THREE.ConeGeometry(0.24, 0.9, 6), 0xffe08a, { at: [2.3, 11.8, 0.55] }, "fire");
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      m.cyl(0.16, 0.34, 0.5, C.gold, [x * 2.2, 0.8, z * 1.85], 7);
      m.add(new THREE.ConeGeometry(0.26, 0.7, 5), 0xff9a3c, { at: [x * 2.2, 1.6, z * 1.85] }, "fire");
    }
}

/** Poles and walkways around the part being cast, and a crane that reaches it. */
function scaffold(m: Model, stage: number): void {
  const from = FLOORS[stage];
  const top = Math.max(3, FLOORS[Math.min(5, stage + 1)] + 0.6);
  const r = 2.55;
  for (let i = 0; i < 8; i++) {
    const at = (k: number, y: number): [number, number, number] => {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    m.beam(at(i, 0), at(i, top), 0.11, C.wood);
    // The front stays open, to see the statue grow.
    if (i === 7) continue;
    for (let y = Math.max(1.3, from); y < top; y += 1.4) m.beam(at(i, y), at(i + 1, y), i % 2 ? 0.2 : 0.14, C.plank);
    if (i % 2) m.beam(at(i, 0.1), at(i + 1, Math.min(top, 2.4)), 0.08, C.woodDark);
  }
  m.beam([-3, 0, 0.8], [-2.8, top + 1.4, 0.4], 0.2, C.woodDark);
  m.beam([-2.8, top + 1.2, 0.4], [-0.5, top + 1.9, 0.6], 0.15, C.wood);
  m.box(0.05, 1.2, 0.05, C.plank, [-0.6, top + 0.65, 0.6]);
  m.box(0.55, 0.45, 0.55, C.marble, [-0.6, top + 0.25, 0.6]);
}

/** The statue alone, up to `stage`. */
export function drawWonder(m: Model, stage: number): void {
  for (const [i, draw] of [base, legs, torso, head, crown].entries()) if (stage > i) draw(m);
}

/** The rock and what stands on it: `stage` finished stages, and the next one under way. */
export function buildWonder(stage: number, work: boolean): THREE.Group {
  const m = new Model(77);
  for (const [x, z, s, h] of [
    [0, 0, 3.6, 0.34],
    [2.3, 1.2, 1.8, 0.42],
    [-2.4, 0.9, 1.9, 0.38],
    [1.4, -2, 1.9, 0.44],
    [-1.6, -1.9, 1.8, 0.4],
    [0.4, 2.7, 1.5, 0.36],
  ])
    m.add(new THREE.DodecahedronGeometry(s), C.stoneDark, {
      at: [x, -s * h * 0.96, z],
      rot: [0, x, 0],
      scale: [1, h, 1],
    });
  m.cyl(3.3, 3.05, 0.16, C.stone, [0, -0.14, 0], 14);
  if (stage === 0 && !work) {
    m.beam([0, 0, 0], [0, 1.5, 0], 0.12, C.woodDark);
    m.box(1.1, 0.6, 0.08, C.plank, [0, 0.95, 0.07]);
    m.add(new THREE.OctahedronGeometry(0.2), GOLD, { at: [0, 1.25, 0.14], scale: [1, 1, 0.4] });
  }
  drawWonder(m, stage);
  if (work) scaffold(m, stage);
  else if (stage > 0 && stage < STAGES.length)
    // Blocks and ingots wait for the next stage.
    for (let i = 0; i < 5; i++)
      m.box(
        0.55,
        0.4,
        0.55,
        i % 2 ? BRONZE : C.marble,
        [2.6 - (i % 3) * 0.62, i > 2 ? 0.4 : 0, 2.1 - (i > 2 ? 0.1 : 0)],
        0.1,
      );
  return m.build();
}
