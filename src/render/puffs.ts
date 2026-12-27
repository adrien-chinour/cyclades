import * as THREE from "three";
import { mulberry32 } from "../core/rng.ts";

export interface Source {
  x: number;
  y: number;
  z: number;
  kind: "smoke" | "dust" | "water";
}

const PER = 7;
const MOST = 26;
const TONES = { smoke: 0xe9e4dc, dust: 0xd9c39a, water: 0xbfeef2 } as const;

/** Smoke over the roofs, dust over a building site, drops over the fountain: all a function of time. */
export class Puffs {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1, transparent: true, opacity: 0.72 }),
    PER * MOST,
  );
  private sources: readonly Source[] = [];
  private readonly luck: number[];
  private readonly o = new THREE.Object3D();

  constructor() {
    const rng = mulberry32(14);
    this.luck = Array.from({ length: PER * MOST }, () => rng());
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  set(sources: readonly Source[]): void {
    this.sources = sources.slice(0, MOST);
    this.mesh.count = this.sources.length * PER;
    const tone = new THREE.Color();
    for (const [i, { kind }] of this.sources.entries())
      for (let k = 0; k < PER; k++) this.mesh.setColorAt(i * PER + k, tone.set(TONES[kind]));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(t: number): void {
    const { o } = this;
    for (const [i, s] of this.sources.entries())
      for (let k = 0; k < PER; k++) {
        const n = i * PER + k;
        const luck = this.luck[n];
        const age = (t * (s.kind === "smoke" ? 0.16 : s.kind === "dust" ? 0.45 : 1.1) + k / PER + luck * 0.1) % 1;
        const a = luck * 40;
        if (s.kind === "smoke") {
          // Carried by the same wind as the trees.
          o.position.set(s.x + age * age * 3 + Math.sin(t + n) * 0.06, s.y + age * 3.6, s.z + age * 0.4);
          o.scale.setScalar(Math.sin(Math.PI * age ** 0.6) * (0.75 + age * 1.5));
        } else if (s.kind === "dust") {
          const out = 1.6 + luck * 1.9 + age * 0.8;
          o.position.set(s.x + Math.cos(a) * out, s.y + 0.15 + age * 0.9, s.z + Math.sin(a) * out);
          o.scale.setScalar(Math.sin(Math.PI * age) * 1.5);
        } else {
          const out = 0.2 + age * 0.75;
          o.position.set(s.x + Math.cos(a) * out, s.y + 2.1 * age - 3.3 * age * age, s.z + Math.sin(a) * out);
          o.scale.setScalar(0.42);
        }
        o.rotation.set(age * 2 + n, n, 0);
        o.updateMatrix();
        this.mesh.setMatrixAt(n, o.matrix);
      }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
