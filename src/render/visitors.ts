import * as THREE from "three";
import type { VisitorId } from "../data/visitors.ts";
import { C, type Model } from "./kit.ts";

const GOLD = 0xe0a02c;
const SKINS = [0xc98d62, 0xe2ac80, 0x9a6540, 0xd49a6c];
const HAIR = [0x3b2a20, 0x7a4a26, 0x1f1a18, 0xb9b3a8];

interface Look {
  robe: number;
  cloak: number;
  skin: number;
  hair: number;
  /** Straw hat, hood or bare head. */
  head?: "hat" | "hood" | "helmet";
  /** What stands beside them or in their hands. */
  prop: (m: Model) => void;
}

const LOOK: Record<VisitorId, Look> = {
  castaways: {
    robe: 0xa89878,
    cloak: 0x6f6450,
    skin: 1,
    hair: 3,
    prop(m) {
      // A child, and a bundle on the ground.
      m.group({ at: [1.05, 0, 0.2], scale: [0.62, 0.62, 0.62] }, () => {
        m.cyl(0.6, 0.36, 1.9, C.saffron, [0, 0, 0], 9);
        m.add(new THREE.IcosahedronGeometry(0.36, 1), SKINS[1], { at: [0, 2.3, 0] });
        m.add(new THREE.IcosahedronGeometry(0.38, 1), HAIR[1], { at: [0, 2.42, -0.1] });
      });
      m.add(new THREE.IcosahedronGeometry(0.45), C.plank, { at: [-1, 0.32, 0.3], scale: [1.1, 0.8, 1] });
    },
  },
  merchant: {
    robe: C.crimson,
    cloak: C.saffron,
    skin: 2,
    hair: 2,
    prop(m) {
      m.box(0.95, 0.7, 0.75, C.wood, [1.05, 0, 0.2]);
      for (const [x, z] of [
        [0.85, 0.2],
        [1.2, 0.3],
        [1.05, 0],
      ])
        m.add(new THREE.OctahedronGeometry(0.24), 0x8fd9ea, { at: [x, 0.85, z], scale: [0.7, 1.5, 0.7] });
    },
  },
  poet: {
    robe: C.lime,
    cloak: C.bougain,
    skin: 0,
    hair: 1,
    prop(m) {
      // A small lyre.
      m.group({ at: [0.85, 1.35, 0.45], rot: [0, 0, -0.2] }, () => {
        m.box(0.55, 0.32, 0.18, GOLD);
        for (const s of [-1, 1]) m.beam([s * 0.24, 0.3, 0], [s * 0.36, 1.1, 0], 0.09, GOLD);
        m.box(0.85, 0.08, 0.09, GOLD, [0, 1.05, 0]);
        for (const x of [-0.12, 0, 0.12]) m.box(0.025, 0.8, 0.025, C.marble, [x, 0.3, 0.04]);
      });
    },
  },
  sculptor: {
    robe: C.stoneDark,
    cloak: C.plank,
    skin: 3,
    hair: 3,
    prop(m) {
      m.box(0.7, 0.8, 0.7, C.limeShade, [1.05, 0, 0]);
      m.cyl(0.3, 0.2, 0.45, C.marble, [1.05, 0.8, 0], 8);
      m.add(new THREE.IcosahedronGeometry(0.3, 1), C.marble, { at: [1.05, 1.5, 0] });
      m.beam([-0.75, 1.1, 0.3], [-0.95, 1.65, 0.45], 0.09, C.woodDark);
      m.box(0.36, 0.2, 0.2, C.dark, [-0.97, 1.6, 0.46]);
    },
  },
  general: {
    robe: 0x7d2f2a,
    cloak: C.dark,
    skin: 0,
    hair: 2,
    head: "helmet",
    prop(m) {
      m.beam([1, 0, 0.2], [1, 3.4, 0.2], 0.09, C.wood);
      m.add(new THREE.ConeGeometry(0.13, 0.45, 6), 0xd8dde0, { at: [1, 3.6, 0.2] });
      m.add(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 14), GOLD, {
        at: [-0.85, 0.95, 0.45],
        rot: [Math.PI / 2, 0, 0],
      });
      m.add(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 14), C.crimson, {
        at: [-0.85, 0.95, 0.47],
        rot: [Math.PI / 2, 0, 0],
      });
    },
  },
  mapper: {
    robe: C.aegean,
    cloak: 0x274a63,
    skin: 1,
    hair: 1,
    head: "hat",
    prop(m) {
      m.group({ at: [0.55, 1.2, 0.72], rot: [-0.35, -0.25, 0] }, () => {
        m.box(1.35, 0.95, 0.05, 0xf0dfb4);
        m.box(0.5, 0.06, 0.03, C.crimson, [0.25, 0.4, 0.04], 0);
        m.box(0.06, 0.4, 0.03, C.crimson, [0.25, 0.24, 0.04]);
        m.box(0.55, 0.05, 0.03, C.aegean, [-0.3, 0.7, 0.04]);
        m.box(0.4, 0.05, 0.03, C.aegean, [-0.35, 0.3, 0.04]);
      });
    },
  },
  healer: {
    robe: C.leaf,
    cloak: C.lime,
    skin: 2,
    hair: 2,
    head: "hood",
    prop(m) {
      m.cyl(0.42, 0.28, 0.32, C.clay, [0.95, 1.05, 0.4], 9);
      for (let i = 0; i < 5; i++)
        m.add(new THREE.IcosahedronGeometry(0.17), i % 2 ? C.leaf : C.leafDark, {
          at: [0.75 + (i % 3) * 0.2, 1.45, 0.3 + (i % 2) * 0.2],
        });
    },
  },
  pilgrims: {
    robe: 0xb9a586,
    cloak: 0x8a7758,
    skin: 3,
    hair: 0,
    head: "hood",
    prop(m) {
      m.beam([0.95, 0, 0.3], [0.8, 3.1, 0.3], 0.1, C.wood);
      m.cyl(0.16, 0.16, 0.3, GOLD, [0.62, 2.45, 0.35], 6);
      m.group({ at: [-1.15, 0, -0.35], scale: [0.86, 0.86, 0.86] }, () => {
        m.cyl(0.6, 0.34, 2, 0xa38f6e, [0, 0, 0], 9);
        m.add(new THREE.IcosahedronGeometry(0.36, 1), 0x8a7758, { at: [0, 2.32, -0.04] });
        m.add(new THREE.IcosahedronGeometry(0.27, 1), SKINS[0], { at: [0, 2.3, 0.14] });
      });
    },
  },
  envoy: {
    robe: C.grape,
    cloak: GOLD,
    skin: 0,
    hair: 0,
    prop(m) {
      m.cyl(0.28, 0.28, 0.12, GOLD, [0, 2.88, 0], 10);
      m.box(0.75, 0.42, 0.5, C.woodDark, [0.75, 1.1, 0.55]);
      m.box(0.79, 0.12, 0.54, GOLD, [0.75, 1.45, 0.55]);
    },
  },
  inventor: {
    robe: C.saffron,
    cloak: C.woodDark,
    skin: 1,
    hair: 3,
    prop(m) {
      for (const [x, y, r] of [
        [1.05, 0.62, 0.55],
        [1.5, 1.35, 0.34],
      ]) {
        m.add(new THREE.CylinderGeometry(r, r, 0.16, 14), 0xb07a3a, { at: [x, y, 0.2], rot: [Math.PI / 2, 0, 0] });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          m.add(new THREE.BoxGeometry(0.14, 0.14, 0.16), 0xb07a3a, {
            at: [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.2],
            rot: [0, 0, a],
          });
        }
        m.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.2, 8), C.dark, {
          at: [x, y, 0.2],
          rot: [Math.PI / 2, 0, 0],
        });
      }
    },
  },
  shipwright: {
    robe: C.aegean,
    cloak: C.wood,
    skin: 3,
    hair: 0,
    prop(m) {
      m.beam([1.05, 0.1, 0.2], [1.05, 1.9, 0.2], 0.13, C.dark);
      m.add(new THREE.TorusGeometry(0.2, 0.06, 6, 12), C.dark, { at: [1.05, 2.08, 0.2] });
      m.box(0.8, 0.11, 0.11, C.dark, [1.05, 1.5, 0.2]);
      for (const s of [-1, 1]) m.beam([1.05, 0.12, 0.2], [1.05 + s * 0.55, 0.62, 0.2], 0.13, C.dark);
    },
  },
  keeper: {
    robe: 0xe9d9a8,
    cloak: C.leafDark,
    skin: 2,
    hair: 1,
    head: "hat",
    prop(m) {
      for (let i = 0; i < 4; i++) m.cyl(0.55 - i * 0.12, 0.48 - i * 0.13, 0.26, 0xd9a83c, [1.1, i * 0.26, 0.1], 10);
      m.box(0.22, 0.18, 0.08, C.dark, [1.1, 0.06, 0.62]);
      for (const [x, y, z] of [
        [0.75, 1.6, 0.4],
        [1.4, 1.35, 0.5],
        [1.2, 1.9, 0.2],
      ])
        m.add(new THREE.IcosahedronGeometry(0.09), GOLD, { at: [x, y, z] });
    },
  },
};

/** Clay figure of a visitor with what they carry, about three units high, facing +z. */
export function drawVisitor(m: Model, id: VisitorId): void {
  const { robe, cloak, skin, hair, head, prop } = LOOK[id];
  m.cyl(0.66, 0.4, 1.5, robe, [0, 0, 0], 10);
  m.cyl(0.4, 0.5, 0.65, robe, [0, 1.5, 0], 10);
  m.cyl(0.46, 0.46, 0.12, cloak, [0, 1.42, 0], 10);
  m.cyl(0.15, 0.15, 0.2, SKINS[skin], [0, 2.12, 0], 8);
  m.add(new THREE.IcosahedronGeometry(0.33, 1), SKINS[skin], { at: [0, 2.5, 0] });
  for (const s of [-1, 1]) m.box(0.06, 0.08, 0.05, C.dark, [s * 0.12, 2.48, 0.3]);
  if (head !== "hood") m.add(new THREE.IcosahedronGeometry(0.36, 1), HAIR[hair], { at: [0, 2.6, -0.11] });
  if (head === "hat") {
    m.cyl(0.68, 0.62, 0.07, 0xe2c884, [0, 2.7, 0], 12);
    m.cyl(0.34, 0.26, 0.26, 0xe2c884, [0, 2.77, 0], 12);
  } else if (head === "hood") m.add(new THREE.IcosahedronGeometry(0.43, 1), cloak, { at: [0, 2.55, -0.14] });
  else if (head === "helmet") {
    m.add(new THREE.IcosahedronGeometry(0.38, 1), GOLD, { at: [0, 2.62, -0.07] });
    m.box(0.12, 0.42, 0.85, C.crimson, [0, 2.75, -0.1]);
  }
  m.box(0.9, 1.7, 0.14, cloak, [0, 0.35, -0.44]);
  m.beam([0.42, 1.95, 0], [0.72, 1.3, 0.42], 0.2, SKINS[skin]);
  m.beam([-0.42, 1.95, 0], [-0.7, 1.25, 0.32], 0.2, SKINS[skin]);
  prop(m);
}
