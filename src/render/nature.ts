import * as THREE from "three";
import { mulberry32, type Rng } from "../core/rng.ts";
import { inland, siteNow, wobble } from "../data/relief.ts";
import { C, foliage, geometry, paint } from "./kit.ts";
import { slope, slotGap, streetDistance, type Ground, type Spot } from "./settle.ts";

type Piece = [THREE.BufferGeometry, number, [number, number, number], [number, number, number]?];

/** Merges a few coloured pieces into the geometry of one plant. */
function plant(pieces: Piece[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (const [g, color, at, scale = [1, 1, 1]] of pieces) {
    const flat = g.index ? g.toNonIndexed() : g;
    const p = flat.getAttribute("position");
    c.set(color);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      pos.push(v.x * scale[0] + at[0], v.y * scale[1] + at[1], v.z * scale[2] + at[2]);
      col.push(c.r, c.g, c.b);
    }
  }
  return geometry(pos, col);
}

const ico = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 0);
const cone = (r: number, h: number, n = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n);
const trunk = (r: number, h: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r * 0.7, r, h, 5);

function boulder(color: number): THREE.BufferGeometry {
  return plant([[new THREE.DodecahedronGeometry(0.55), color, [0, 0, 0], [1.35, 0.7, 1]]]);
}

export const PLANTS = {
  cypress: plant([
    [trunk(0.1, 0.4), C.woodDark, [0, 0.2, 0]],
    [cone(0.36, 1.5, 7), C.leafDark, [0, 1, 0]],
    [cone(0.3, 1.9, 7), 0x48703d, [0, 1.75, 0]],
  ]),
  olive: plant([
    [trunk(0.15, 0.7), C.wood, [0, 0.35, 0]],
    [ico(0.6), C.olive, [0.12, 1.05, 0], [1.1, 0.8, 1]],
    [ico(0.42), 0xa3b183, [-0.42, 0.95, 0.18], [1, 0.85, 1]],
    [ico(0.36), 0x7f9264, [0.2, 0.9, -0.42]],
  ]),
  pine: plant([
    [trunk(0.13, 1.5), C.woodDark, [0, 0.75, 0]],
    [ico(0.85), C.leaf, [0, 1.75, 0], [1.15, 0.5, 1.15]],
    [ico(0.6), 0x5d8040, [0.25, 2.1, 0.1], [1.1, 0.5, 1.1]],
  ]),
  bush: plant([
    [ico(0.34), 0x7d9a4e, [0, 0.16, 0], [1.2, 0.8, 1]],
    [ico(0.22), 0x9b8ac0, [0.26, 0.16, 0.12]],
  ]),
  rock: boulder(0xc4b59b),
  vine: plant([
    [trunk(0.05, 0.45), C.woodDark, [0, 0.22, 0]],
    [ico(0.3), C.leaf, [0, 0.52, 0], [1.5, 0.75, 0.8]],
    [ico(0.1), C.grape, [0.16, 0.34, 0.2]],
  ]),
  wheat: plant([[cone(0.2, 0.5, 5), 0xe0b954, [0, 0.25, 0]]]),
} as const;

type PlantKind = keyof typeof PLANTS;

export function buildNature(ground: Ground, houses: Spot[]): THREE.Group {
  const rng = mulberry32(41);
  const { forest: density, palette } = siteNow();
  const spots: Record<PlantKind, THREE.Matrix4[]> = {
    cypress: [],
    olive: [],
    pine: [],
    bush: [],
    rock: [],
    vine: [],
    wheat: [],
  };
  const o = new THREE.Object3D();
  const put = (kind: PlantKind, x: number, z: number, scale: number, turn = rng() * 7): void => {
    o.position.set(x, ground(x, z) - 0.05, z);
    o.rotation.set(0, turn, 0);
    o.scale.set(scale, scale * (0.88 + rng() * 0.24), scale);
    o.updateMatrix();
    spots[kind].push(o.matrix.clone());
  };
  const free = (x: number, z: number, gap: number): boolean =>
    slotGap(x, z) > gap - 0.3 &&
    streetDistance(x, z).d > gap + 0.5 &&
    houses.every((h) => Math.hypot(h.x - x, h.z - z) > gap + 1.2);

  field(rng, ground, free, { x: -35, z: -7, w: 9, d: 9, turn: 0.35, row: 1.05, gap: 0.8 }, (x, z, t) =>
    put("vine", x, z, 0.95, t),
  );
  field(rng, ground, free, { x: -34, z: -17, w: 9, d: 7, turn: 0.1, row: 1.05, gap: 0.8 }, (x, z, t) =>
    put("vine", x, z, 0.95, t),
  );
  field(rng, ground, free, { x: 35, z: 2, w: 8, d: 7, turn: -0.3, row: 0.42, gap: 0.42 }, (x, z) =>
    put("wheat", x, z, 0.95),
  );

  const inField = (x: number, z: number): boolean =>
    Math.hypot(x + 35, z + 7) < 6.5 || Math.hypot(x + 34, z + 17) < 6 || Math.hypot(x - 35, z - 2) < 5.8;

  for (let i = 0; i < 5200; i++) {
    const x = (rng() - 0.5) * 108;
    const z = -58 + rng() * 78;
    const d = inland(x, z);
    if (d < 1.4 || inField(x, z)) continue;
    const y = ground(x, z);
    const steep = slope(ground, x, z, 0.8);
    // The forest covers the eastern hills, where the sawmill stands.
    const forest =
      Math.exp(-(((x - 31) / 13) ** 2 + ((z + 23) / 13) ** 2)) + (wobble(x * 0.6, z * 0.6 + 40) > 0.45 ? 0.3 : 0);
    const roll = rng();
    if (steep > 1.7 || roll > 0.985) {
      if (rng() < 0.16 && free(x, z, 0.8)) put("rock", x, z, 0.5 + rng() * 1.1);
    } else if (rng() < forest * 0.62 * density && y < 14) {
      if (free(x, z, 0.9)) put(rng() < 0.75 ? "pine" : "cypress", x, z, 0.8 + rng() * 0.5);
    } else if (roll < 0.05 && d > 3) {
      if (free(x, z, 0.8)) put("cypress", x, z, 0.75 + rng() * 0.45);
    } else if (roll < 0.14 && d > 3) {
      if (free(x, z, 0.9)) put("olive", x, z, 0.8 + rng() * 0.4);
    } else if (roll < 0.24 && free(x, z, 0.4)) put("bush", x, z, 0.6 + rng() * 0.7);
  }

  const group = new THREE.Group();
  for (const kind of Object.keys(spots) as PlantKind[]) {
    const list = spots[kind];
    const mesh = new THREE.InstancedMesh(
      kind === "rock" ? boulder(palette.rock) : PLANTS[kind],
      kind === "rock" ? paint : foliage,
      list.length,
    );
    const tone = new THREE.Color();
    for (const [i, m] of list.entries()) {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tone.setScalar(0.86 + rng() * 0.24));
    }
    mesh.castShadow = kind !== "wheat";
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

interface Field {
  x: number;
  z: number;
  w: number;
  d: number;
  turn: number;
  row: number;
  gap: number;
}

function field(
  rng: Rng,
  ground: Ground,
  free: (x: number, z: number, gap: number) => boolean,
  f: Field,
  put: (x: number, z: number, turn: number) => void,
): void {
  for (let a = -f.w / 2; a <= f.w / 2; a += f.gap)
    for (let b = -f.d / 2; b <= f.d / 2; b += f.row) {
      const x = f.x + a * Math.cos(f.turn) + b * Math.sin(f.turn) + (rng() - 0.5) * 0.12;
      const z = f.z - a * Math.sin(f.turn) + b * Math.cos(f.turn) + (rng() - 0.5) * 0.12;
      if (inland(x, z) > 2 && slope(ground, x, z, 0.6) < 1.5 && free(x, z, 0.4)) put(x, z, f.turn);
    }
}
