import * as THREE from "three";
import type { RelicId } from "../data/odyssey.ts";
import { C, type Model } from "./kit.ts";

const GOLD = 0xe0a02c;
const IVORY = 0xf3e6c8;
const across: [number, number, number] = [0, 0, Math.PI / 2];

/** Each relic stands on the origin, about two units high. */
export const RELIC_MODELS: Record<RelicId, (m: Model) => void> = {
  oar(m) {
    m.beam([-0.6, 0, 0], [0.45, 1.5, 0], 0.13, C.wood);
    m.group({ at: [0.62, 1.72, 0], rot: [0, 0, -0.61] }, () => m.box(0.42, 0.75, 0.09, C.crimson, [0, -0.35, 0]));
  },
  amber(m) {
    m.cyl(0.4, 0.62, 0.8, 0xf0a020, [0, 0, 0], 10);
    m.cyl(0.62, 0.4, 0.35, 0xf7c04a, [0, 0.8, 0], 10);
    m.cyl(0.5, 0.5, 0.14, C.wood, [0, 1.15, 0], 10);
    m.beam([0.1, 1.2, 0], [0.55, 2, 0], 0.09, C.woodDark);
  },
  axe(m) {
    m.beam([0, 0, 0], [0, 2, 0], 0.12, C.woodDark);
    for (const s of [-1, 1])
      m.add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12, 1, false, 0, Math.PI), GOLD, {
        at: [s * 0.62, 1.45, 0],
        rot: [Math.PI / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0],
        scale: [1, 1, 0.8],
      });
  },
  cup(m) {
    m.cyl(0.5, 0.2, 0.2, GOLD, [0, 0, 0], 12);
    m.cyl(0.13, 0.13, 0.6, GOLD, [0, 0.2, 0], 8);
    m.cyl(0.25, 0.75, 0.7, GOLD, [0, 0.8, 0], 12);
    m.cyl(0.66, 0.66, 0.05, C.grape, [0, 1.48, 0], 12);
  },
  scales(m) {
    m.cyl(0.4, 0.3, 0.14, GOLD, [0, 0, 0], 10);
    m.beam([0, 0, 0], [0, 1.8, 0], 0.11, GOLD);
    m.beam([-0.8, 1.55, 0], [0.8, 1.85, 0], 0.09, GOLD);
    for (const [x, y] of [
      [-0.8, 0.75],
      [0.8, 1.05],
    ]) {
      m.beam([x, y, 0], [x, y + 0.8, 0], 0.03, C.dark);
      m.cyl(0.18, 0.4, 0.14, GOLD, [x, y - 0.1, 0], 10);
    }
  },
  tablet(m) {
    m.box(1.15, 1.6, 0.22, 0x9a7d63);
    for (let i = 0; i < 5; i++) m.box(0.8 - (i % 2) * 0.25, 0.08, 0.04, GOLD, [-0.05, 1.3 - i * 0.25, 0.12]);
  },
  helmet(m) {
    m.cyl(0.55, 0.6, 0.55, GOLD, [0, 0.2, 0], 12);
    m.dome(0.6, GOLD, [0, 0.75, 0]);
    m.box(0.16, 0.6, 0.1, C.dark, [0, 0.15, 0.56]);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        m.beam([s * 0.55, 0.8, -0.1], [s * (1.15 - i * 0.12), 1.75 - i * 0.32, -0.3], 0.13, C.lime);
  },
  astrolabe(m) {
    m.cyl(0.35, 0.25, 0.25, C.woodDark, [0, 0, 0], 8);
    m.add(new THREE.TorusGeometry(0.75, 0.08, 6, 20), GOLD, { at: [0, 1.05, 0] });
    m.add(new THREE.TorusGeometry(0.6, 0.06, 6, 20), GOLD, { at: [0, 1.05, 0], rot: [0, 1.1, 0.4] });
    m.add(new THREE.OctahedronGeometry(0.26), 0xa9ecf5, { at: [0, 1.05, 0] });
  },
  anchor(m) {
    m.cyl(0.62, 0.35, 1.3, C.stoneDark, [0, 0, 0], 6);
    m.add(new THREE.TorusGeometry(0.3, 0.09, 6, 12), C.stoneDark, { at: [0, 1.5, 0] });
    m.beam([-0.8, 0.25, 0], [0.8, 0.25, 0], 0.16, C.woodDark);
  },
  thread(m) {
    for (const y of [0, 1.25]) m.cyl(0.6, 0.6, 0.14, C.woodDark, [0, y, 0], 12);
    m.cyl(0.42, 0.42, 1.1, GOLD, [0, 0.14, 0], 12);
    for (let i = 0; i < 4; i++) m.cyl(0.46, 0.46, 0.09, 0xf5cb5c, [0, 0.24 + i * 0.26, 0], 12);
    m.beam([0.4, 0.5, 0.2], [1, 0.03, 0.5], 0.06, 0xf5cb5c);
  },
  square(m) {
    m.box(0.24, 1.7, 0.16, IVORY, [-0.55, 0, 0]);
    m.box(1.4, 0.24, 0.16, IVORY, [0.05, 0, 0]);
    m.beam([-0.5, 1.5, 0], [0.7, 0.2, 0], 0.1, GOLD);
  },
  trident(m) {
    m.beam([0, 0, 0], [0, 1.4, 0], 0.13, GOLD);
    m.add(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), GOLD, { at: [0, 1.35, 0], rot: across });
    for (const [x, h] of [
      [-0.5, 0.65],
      [0, 0.75],
      [0.5, 0.25],
    ])
      m.beam([x, 1.35, 0], [x, 1.35 + h, 0], 0.13, GOLD);
  },
};
