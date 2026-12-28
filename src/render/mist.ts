import * as THREE from "three";
import { mulberry32 } from "../core/rng.ts";

const COUNT = 34;

/** A bank of fog that turns slowly on itself: what lies inside is not on the map. */
export class Mist {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({
      color: 0xeef3f6,
      roughness: 1,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
    COUNT,
  );
  private readonly bits: { a: number; r: number; y: number; size: number; speed: number }[];
  private readonly o = new THREE.Object3D();
  private readonly at: { x: number; z: number; r: number };

  constructor(at: { x: number; z: number; r: number }) {
    this.at = at;
    const rng = mulberry32(61);
    this.bits = Array.from({ length: COUNT }, () => ({
      a: rng() * Math.PI * 2,
      r: Math.sqrt(rng()),
      y: 0.4 + rng() * 1.6,
      size: 1.5 + rng() * 2,
      speed: 0.02 + rng() * 0.03,
    }));
    this.mesh.frustumCulled = false;
    // The sea is transparent too: the mist lies over it.
    this.mesh.renderOrder = 1;
  }

  update(t: number): void {
    const { x, z, r } = this.at;
    for (const [i, b] of this.bits.entries()) {
      const a = b.a + t * b.speed;
      this.o.position.set(
        x + Math.cos(a) * b.r * r,
        b.y + Math.sin(t * 0.3 + i) * 0.25,
        z + Math.sin(a) * b.r * r * 0.8,
      );
      const size = b.size * (1 + Math.sin(t * 0.25 + i * 2) * 0.12);
      this.o.scale.set(size, size * 0.55, size);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
