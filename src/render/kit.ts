import * as THREE from "three";
import { mulberry32, type Rng } from "../core/rng.ts";
import { weather } from "./wind.ts";

/** Palette of the model, shared by every builder (docs/direction-artistique.md). */
export const C = {
  lime: 0xf6f0e4,
  limeShade: 0xe6dcc9,
  marble: 0xf1ece2,
  stone: 0xc9b99c,
  stoneDark: 0x9c8b72,
  tile: 0xc8643c,
  tileDark: 0xa94c2e,
  aegean: 0x2467a8,
  aegeanDark: 0x1b4a7c,
  wood: 0x9a6b42,
  woodDark: 0x67452c,
  plank: 0xc79a63,
  clay: 0xb8623a,
  gold: 0xe3ae3c,
  crimson: 0xa8323a,
  saffron: 0xe9a63a,
  sail: 0xf4e7cb,
  leaf: 0x6f8f45,
  leafDark: 0x3f6338,
  olive: 0x8fa071,
  grape: 0x5b3566,
  bougain: 0xc93f83,
  dark: 0x2e2a2c,
} as const;

type Vec3 = readonly [number, number, number];

interface Place {
  at?: Vec3;
  rot?: Vec3;
  scale?: Vec3;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const V = new THREE.Vector3();
const COL = new THREE.Color();

/** One material for the whole model: colours live in the vertices, facets come from flat shading. */
const MATT = { vertexColors: true, flatShading: true, roughness: 0.86 } as const;
export const paint = weather(new THREE.MeshStandardMaterial(MATT));
/** Same paint, bent by the wind: for instanced plants. */
export const foliage = weather(new THREE.MeshStandardMaterial(MATT), "sway");
const cloth = weather(new THREE.MeshStandardMaterial(MATT), "ripple");
/** What a piece is made of: painted, waving cloth, lit window, or flame. */
export type Finish = "paint" | "cloth" | "glass" | "fire";

/** Flames, bright at any hour. */
const fire = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Flames tremble; `t` in seconds. */
export function flicker(t: number): void {
  fire.color.setScalar(0.86 + Math.sin(t * 11) * 0.08 + Math.sin(t * 17.3) * 0.06);
}
/** Window panes: `setGlow` drives them from day to night. */
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

const DAY_GLASS = new THREE.Color(0x3a4a5c);
/** 0: dark glass of the day, 1: lit windows. */
export function setGlow(night: number): void {
  glow.color.copy(DAY_GLASS).lerp(COL.setRGB(0.95, 0.52, 0.16), night);
}

/** Collects coloured primitives and merges them into one or two meshes. */
export class Model {
  private readonly parts = {
    paint: { pos: [] as number[], col: [] as number[] },
    cloth: { pos: [] as number[], col: [] as number[] },
    glass: { pos: [] as number[], col: [] as number[] },
    fire: { pos: [] as number[], col: [] as number[] },
  };

  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  readonly rng: Rng;

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
  }

  /** Runs `draw` in a frame moved by `place`. */
  group(place: Place, draw: () => void): this {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrix(place)));
    draw();
    this.stack.pop();
    return this;
  }

  add(geometry: THREE.BufferGeometry, color: number, place: Place = {}, finish: Finish = "paint"): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const m = this.stack[this.stack.length - 1].clone().multiply(matrix(place));
    const src = flat.getAttribute("position");
    const out = this.parts[finish];
    // A slight shade difference per piece keeps the model hand-made.
    COL.set(color).multiplyScalar(finish === "glass" || finish === "fire" ? 1 : 0.95 + this.rng() * 0.09);
    for (let i = 0; i < src.count; i++) {
      V.fromBufferAttribute(src, i).applyMatrix4(m);
      out.pos.push(V.x, V.y, V.z);
      out.col.push(COL.r, COL.g, COL.b);
    }
    return this;
  }

  /** Box standing on `at` (its base is centred there). */
  box(w: number, h: number, d: number, color: number, at: Vec3 = [0, 0, 0], ry = 0, finish: Finish = "paint"): this {
    return this.add(BOX, color, { at: [at[0], at[1] + h / 2, at[2]], rot: [0, ry, 0], scale: [w, h, d] }, finish);
  }

  /** Cylinder or cone standing on `at`. */
  cyl(r0: number, r1: number, h: number, color: number, at: Vec3 = [0, 0, 0], sides = 8): this {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, sides), color, { at: [at[0], at[1] + h / 2, at[2]] });
  }

  /** Beam between two points. */
  beam(a: Vec3, b: Vec3, thick: number, color: number): this {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const len = dir.length();
    const g = new THREE.BoxGeometry(thick, len, thick);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = from.addScaledVector(dir, len / 2);
    return this.add(g, color, { at: [mid.x, mid.y, mid.z] });
  }

  /** Tiled gable roof along x, `w` × `d` at the eaves, with overlapping rows. */
  gable(w: number, d: number, h: number, at: Vec3, color: number = C.tile, wall: number = C.lime): this {
    return this.group({ at }, () => {
      const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
      const inner = w * 0.94;
      const prism = new THREE.ExtrudeGeometry(tri, { depth: inner, bevelEnabled: false });
      this.add(prism, wall, { at: [-inner / 2, 0, 0], rot: [0, Math.PI / 2, 0], scale: [0.95, 0.95, 1] });
      const slope = Math.atan2(h, d / 2);
      const len = Math.hypot(h, d / 2);
      const rows = Math.max(3, Math.round(len / 0.45));
      for (const side of [-1, 1])
        for (let i = 0; i < rows; i++) {
          const t = (i + 0.5) / rows;
          const tone = i % 2 ? color : darker(color, 0.9);
          this.add(BOX, tone, {
            at: [0, h * t + 0.06, side * (d / 2) * (1 - t)],
            rot: [side * (slope - 0.09), 0, 0],
            scale: [w, 0.1, (len / rows) * 1.25],
          });
        }
      this.add(BOX, darker(color, 0.8), { at: [0, h + 0.1, 0], scale: [w + 0.1, 0.16, 0.24] });
    });
  }

  /** Tiled hip roof (four slopes) over a w × d plan. */
  hip(w: number, d: number, h: number, at: Vec3, color: number = C.tile): this {
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const k0 = 1 - i / steps;
      const k1 = 1 - (i + 0.82) / steps;
      const g = new THREE.CylinderGeometry(Math.max(k1, 0.02) * Math.SQRT1_2, k0 * Math.SQRT1_2, 1, 4, 1);
      g.rotateY(Math.PI / 4);
      this.add(g, i % 2 ? color : darker(color, 0.92), {
        at: [at[0], at[1] + (h * (i + 0.5)) / steps, at[2]],
        scale: [w, h / steps, d],
      });
    }
    return this;
  }

  dome(r: number, color: number, at: Vec3, sides = 12): this {
    return this.add(new THREE.SphereGeometry(r, sides, 5, 0, Math.PI * 2, 0, Math.PI / 2), color, { at });
  }

  /** Column with base and capital. */
  column(h: number, r: number, at: Vec3, color: number = C.marble): this {
    this.box(r * 2.8, 0.12, r * 2.8, color, at);
    this.cyl(r, r * 0.82, h - 0.28, color, [at[0], at[1] + 0.12, at[2]], 8);
    return this.box(r * 2.7, 0.16, r * 2.7, color, [at[0], at[1] + h - 0.16, at[2]]);
  }

  /** Row of columns from a to b, both included. */
  colonnade(a: Vec3, b: Vec3, n: number, h: number, r: number, color: number = C.marble): this {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      this.column(h, r, [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t], color);
    }
    return this;
  }

  amphora(at: Vec3, s = 1): this {
    this.cyl(0.07 * s, 0.2 * s, 0.34 * s, C.clay, at, 7);
    this.cyl(0.2 * s, 0.08 * s, 0.2 * s, C.clay, [at[0], at[1] + 0.34 * s, at[2]], 7);
    return this.cyl(0.08 * s, 0.11 * s, 0.12 * s, C.tileDark, [at[0], at[1] + 0.54 * s, at[2]], 7);
  }

  window(at: Vec3, ry = 0, w = 0.32, h = 0.42): this {
    return this.group({ at, rot: [0, ry, 0] }, () => {
      this.box(w, h, 0.08, 0xffffff, [0, 0, 0], 0, "glass");
      for (const side of [-1, 1]) this.box(w * 0.42, h * 1.08, 0.07, C.aegean, [side * w * 0.76, -h * 0.04, 0.03]);
    });
  }

  door(at: Vec3, ry = 0, w = 0.5, h = 0.85, color: number = C.aegean): this {
    return this.group({ at, rot: [0, ry, 0] }, () => {
      this.box(w * 1.3, h * 1.1, 0.06, C.limeShade);
      this.box(w, h, 0.12, color);
    });
  }

  banner(at: Vec3, color: number, h = 2.2): this {
    this.cyl(0.05, 0.04, h, C.woodDark, at, 5);
    return this.flag(0.55, h * 0.5, color, [at[0], at[1] + h * 0.71, at[2] + 0.3], Math.PI / 2);
  }

  /** Cloth that ripples, centred on `at`, along x unless turned. */
  flag(w: number, h: number, color: number, at: Vec3, ry = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, 0.05, 6, 1, 1), color, { at, rot: [0, ry, 0] }, "cloth");
  }

  tree(at: Vec3, s = 1): this {
    this.cyl(0.09 * s, 0.06 * s, 0.7 * s, C.woodDark, at, 5);
    return this.add(new THREE.IcosahedronGeometry(0.55 * s, 0), C.olive, { at: [at[0], at[1] + 0.95 * s, at[2]] });
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [data, material] of [
      [this.parts.paint, paint],
      [this.parts.cloth, cloth],
      [this.parts.glass, glow],
      [this.parts.fire, fire],
    ] as const) {
      if (!data.pos.length) continue;
      const mesh = new THREE.Mesh(geometry(data.pos, data.col), material);
      mesh.castShadow = mesh.receiveShadow = material === paint || material === cloth;
      group.add(mesh);
    }
    return group;
  }
}

const BOX = new THREE.BoxGeometry(1, 1, 1);

function matrix({ at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] }: Place): THREE.Matrix4 {
  return M.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), S.set(...scale)).clone();
}

export function darker(color: number, k: number): number {
  const c = new THREE.Color(color);
  return c.multiplyScalar(k).getHex();
}

export function geometry(pos: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Frees the geometries of a built group (materials are shared). */
export function dispose(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
  });
}
