import * as THREE from "three";
import { mulberry32 } from "../core/rng.ts";
import { smoothstep } from "../core/math.ts";
import { SLOTS, STREETS } from "../data/city.ts";
import { heightAt, inland, siteNow, wobble } from "../data/relief.ts";
import type { Site } from "../data/sites.ts";
import { geometry, paint } from "./kit.ts";

const WET = new THREE.Color(0xc7b182);
const PAD = new THREE.Color(0xdcc89b);

const STEP = 1.15;
const HALF = { x0: -60, x1: 60, z0: -62, z1: 28 };

type Tones = Record<keyof Site["palette"], THREE.Color>;

/** Faceted island: one colour per triangle, from slope, height and distance to the shore. */
export function buildTerrain(site: Site = siteNow(), step = STEP): THREE.Mesh {
  const tones = Object.fromEntries(Object.entries(site.palette).map(([k, v]) => [k, new THREE.Color(v)])) as Tones;
  const rng = mulberry32(11);
  const nx = Math.round((HALF.x1 - HALF.x0) / step);
  const nz = Math.round((HALF.z1 - HALF.z0) / step);
  const points: THREE.Vector3[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = HALF.x0 + (i + (rng() - 0.5) * 0.62) * step;
      const z = HALF.z0 + (j + (rng() - 0.5) * 0.62) * step;
      points.push(new THREE.Vector3(x, heightAt(x, z, site), z));
    }
  const pos: number[] = [];
  const col: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const color = new THREE.Color();
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    if (Math.max(a.y, b.y, c.y) < -4.5) return;
    const up = e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize().y;
    const x = (a.x + b.x + c.x) / 3;
    const y = (a.y + b.y + c.y) / 3;
    const z = (a.z + b.z + c.z) / 3;
    groundColor(color, x, y, z, up, site, tones).multiplyScalar(0.95 + rng() * 0.1);
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      col.push(color.r, color.g, color.b);
    }
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = points[j * (nx + 1) + i];
      const b = points[j * (nx + 1) + i + 1];
      const c = points[(j + 1) * (nx + 1) + i];
      const d = points[(j + 1) * (nx + 1) + i + 1];
      if ((i + j) % 2) {
        face(a, c, b);
        face(b, c, d);
      } else {
        face(a, c, d);
        face(a, d, b);
      }
    }
  const mesh = new THREE.Mesh(geometry(pos, col), paint);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function groundColor(
  out: THREE.Color,
  x: number,
  y: number,
  z: number,
  up: number,
  site: Site,
  { grass, meadow, dry, rock, sand }: Tones,
): THREE.Color {
  if (y < 0.15) return out.copy(WET);
  const n = wobble(x * 0.8 + 3, z * 0.8);
  out
    .copy(grass)
    .lerp(meadow, smoothstep(-0.2, 0.6, n))
    .lerp(dry, smoothstep(0.1, 0.7, wobble(x * 0.5, z * 0.5 + 9)));
  out.lerp(sand, 1 - smoothstep(1.5, 3.4, inland(x, z, site)));
  out.lerp(rock, Math.max(1 - smoothstep(0.7, 0.86, up), smoothstep(10.5, 14, y) * 0.8));
  for (const s of SLOTS) {
    const near = Math.hypot(x - s.x, z - s.z);
    if (near < s.r + 1) out.lerp(PAD, (1 - smoothstep(s.r * 0.72, s.r + 1, near)) * 0.85);
  }
  return out;
}

/** Height of the faceted ground itself, for what must sit exactly on it. */
export function groundProbe(terrain: THREE.Mesh): (x: number, z: number) => number {
  const cells = new Map<string, number[]>();
  const p = terrain.geometry.getAttribute("position");
  const key = (x: number, z: number): string => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  for (let i = 0; i < p.count; i += 3) {
    const xs = [p.getX(i), p.getX(i + 1), p.getX(i + 2)];
    const zs = [p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)];
    for (let cx = Math.floor(Math.min(...xs) / 2); cx <= Math.floor(Math.max(...xs) / 2); cx++)
      for (let cz = Math.floor(Math.min(...zs) / 2); cz <= Math.floor(Math.max(...zs) / 2); cz++) {
        const k = `${cx},${cz}`;
        const list = cells.get(k);
        if (list) list.push(i);
        else cells.set(k, [i]);
      }
  }
  return (x, z) => {
    for (const i of cells.get(key(x, z)) ?? []) {
      const [x0, z0, x1, z1, x2, z2] = [
        p.getX(i),
        p.getZ(i),
        p.getX(i + 1),
        p.getZ(i + 1),
        p.getX(i + 2),
        p.getZ(i + 2),
      ];
      const det = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      const u = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / det;
      const v = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / det;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001)
        return u * p.getY(i) + v * p.getY(i + 1) + (1 - u - v) * p.getY(i + 2);
    }
    return heightAt(x, z);
  };
}

/** Smooth centre lines of the streets. */
export const streetCurves = STREETS.map(
  (points) =>
    new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      "centripetal",
    ),
);

/** Irregular paving stones laid along the streets. */
export function buildStreets(ground: (x: number, z: number) => number): THREE.InstancedMesh {
  const rng = mulberry32(23);
  const stones: THREE.Matrix4[] = [];
  const tones: THREE.Color[] = [];
  const o = new THREE.Object3D();
  const normal = new THREE.Vector3();
  for (const curve of streetCurves) {
    const n = Math.ceil(curve.getLength() / 0.5);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const t = curve.getTangentAt(i / n);
      for (const side of [-0.52, 0, 0.52]) {
        const x = p.x - t.z * side + (rng() - 0.5) * 0.14;
        const z = p.z + t.x * side + (rng() - 0.5) * 0.14;
        const e = 0.3;
        normal.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
        o.position.set(x, ground(x, z) + 0.02, z);
        o.quaternion.setFromUnitVectors(o.up, normal);
        o.rotateY(Math.atan2(t.x, t.z) + (rng() - 0.5) * 0.4);
        o.scale.set(0.42 + rng() * 0.1, 0.1, 0.4 + rng() * 0.12);
        o.updateMatrix();
        stones.push(o.matrix.clone());
        tones.push(new THREE.Color(0xe9dcc0).multiplyScalar(0.84 + rng() * 0.16));
      }
    }
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.56, 0.62, 1, 6),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }),
    stones.length,
  );
  for (const [i, m] of stones.entries()) {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, tones[i]);
  }
  mesh.receiveShadow = true;
  return mesh;
}
