import * as THREE from "three";
import type { GodId } from "../data/ages.ts";
import { C, type Model } from "./kit.ts";

const GOLD = 0xe0a02c;

/** Colour of the cloak, and what the raised hand holds. */
const LOOK: Record<GodId, { cloak: number; hand: (m: Model) => void }> = {
  poseidon: {
    cloak: C.aegean,
    hand(m) {
      m.beam([0, -1.9, 0], [0, 1, 0], 0.09, GOLD);
      m.box(0.62, 0.09, 0.09, GOLD, [0, 0.95, 0]);
      for (const x of [-0.27, 0, 0.27]) m.box(0.08, 0.45, 0.08, GOLD, [x, 1, 0]);
    },
  },
  athena: {
    cloak: C.lime,
    hand(m) {
      m.beam([0, -1.9, 0], [0, 1, 0], 0.08, C.wood);
      m.add(new THREE.ConeGeometry(0.11, 0.4, 6), GOLD, { at: [0, 1.15, 0] });
      m.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14), GOLD, {
        at: [-1.25, -1.05, 0.35],
        rot: [Math.PI / 2, 0, 0],
      });
    },
  },
  dionysos: {
    cloak: C.grape,
    hand(m) {
      m.cyl(0.1, 0.26, 0.4, GOLD, [0, 0.05, 0], 8);
      for (let i = 0; i < 7; i++)
        m.add(new THREE.IcosahedronGeometry(0.11), C.grape, {
          at: [-1.2 + (i % 3) * 0.13, -0.95 - Math.floor(i / 3) * 0.17, 0.2],
        });
    },
  },
  ares: {
    cloak: C.crimson,
    hand(m) {
      m.box(0.12, 1.15, 0.05, 0xd8dde0, [0, 0.1, 0]);
      m.box(0.42, 0.09, 0.1, GOLD, [0, 0.06, 0]);
    },
  },
  demeter: {
    cloak: C.leaf,
    hand(m) {
      for (const [i, x] of [-0.18, 0, 0.18].entries()) {
        m.beam([0, -0.2, 0], [x, 0.65, 0], 0.05, 0xd9a83c);
        m.add(new THREE.ConeGeometry(0.11, 0.42, 5), 0xe9c054, { at: [x * 1.3, 0.8 + (i % 2) * 0.1, 0] });
      }
    },
  },
  hermes: {
    cloak: C.saffron,
    hand(m) {
      m.beam([0, -0.5, 0], [0, 0.9, 0], 0.08, GOLD);
      m.add(new THREE.IcosahedronGeometry(0.13), GOLD, { at: [0, 0.95, 0] });
      for (const s of [-1, 1]) m.beam([0, 0.7, 0], [s * 0.42, 0.95, 0], 0.12, C.lime);
    },
  },
};

/** Marble figure in a coloured cloak, about three units high, facing +z. */
export function drawGod(m: Model, id: GodId): void {
  const { cloak, hand } = LOOK[id];
  m.cyl(0.62, 0.42, 1.35, C.marble, [0, 0, 0], 10);
  m.cyl(0.42, 0.52, 0.75, C.marble, [0, 1.35, 0], 10);
  m.cyl(0.16, 0.16, 0.2, C.marble, [0, 2.1, 0], 8);
  m.add(new THREE.IcosahedronGeometry(0.33, 1), C.marble, { at: [0, 2.5, 0] });
  m.cyl(0.34, 0.36, 0.1, GOLD, [0, 2.6, 0], 10);
  // Cloak on the back, and its fold across the chest.
  m.box(0.95, 1.95, 0.16, cloak, [0, 0.12, -0.45]);
  m.add(new THREE.BoxGeometry(0.26, 1.15, 0.16), cloak, { at: [0, 1.55, 0.44], rot: [0.08, 0, 0.6] });
  m.beam([0.45, 1.95, 0], [0.95, 2, 0.25], 0.2, C.marble);
  m.beam([-0.45, 1.95, 0], [-0.75, 1.25, 0.25], 0.2, C.marble);
  m.group({ at: [1, 2.05, 0.3] }, () => hand(m));
}
