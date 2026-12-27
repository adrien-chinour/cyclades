import * as THREE from "three";
import { C } from "./kit.ts";

const COUNT = 60;
const LIFE = 2.6;

/** Petals thrown over a finished building. */
export class Petals {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.17, 5),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    COUNT,
  );
  private readonly bits: { p: THREE.Vector3; v: THREE.Vector3; spin: number }[] = [];
  private age = LIFE;

  constructor() {
    const tone = new THREE.Color();
    for (let i = 0; i < COUNT; i++) this.mesh.setColorAt(i, tone.set([C.bougain, C.gold, C.lime][i % 3]));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  burst(x: number, y: number, z: number): void {
    this.age = 0;
    this.bits.length = 0;
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 14;
      const out = 1.2 + (i % 7) * 0.5;
      this.bits.push({
        p: new THREE.Vector3(x, y, z),
        v: new THREE.Vector3(Math.cos(a) * out, 5 + (i % 5) * 0.9, Math.sin(a) * out),
        spin: 3 + (i % 4),
      });
    }
  }

  update(dt: number): void {
    this.mesh.visible = this.age < LIFE;
    if (!this.mesh.visible) return;
    this.age += dt;
    const o = new THREE.Object3D();
    for (const [i, { p, v, spin }] of this.bits.entries()) {
      // Light and flat: they shoot up, then float down.
      v.y = Math.max(-1.7, v.y - 9 * dt);
      v.x *= 1 - dt;
      v.z *= 1 - dt;
      p.addScaledVector(v, dt);
      o.position.copy(p);
      o.rotation.set(this.age * spin, this.age * 2 + i, 0);
      o.scale.setScalar(Math.min(1, (LIFE - this.age) * 1.6));
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
