import * as THREE from "three";
import type { Resource } from "../data/balance.ts";
import type { BuildingKind, Tier } from "../data/city.ts";
import { GOD_IDS, type GodId } from "../data/ages.ts";
import type { RelicId } from "../data/odyssey.ts";
import { VISITOR_IDS, type VisitorId } from "../data/visitors.ts";
import type { Unit } from "../data/war.ts";
import { buildBuilding } from "./buildings.ts";
import { C, dispose, Model } from "./kit.ts";
import { drawGod } from "./gods.ts";
import { RELIC_MODELS } from "./relics.ts";
import { SITES } from "../data/sites.ts";
import { buildTerrain } from "./terrain.ts";
import { buildWonder } from "./wonder.ts";
import { drawVisitor } from "./visitors.ts";
import { wind } from "./wind.ts";

export type Token = Resource | Unit | RelicId | GodId | VisitorId | "people" | "joy";

const TOKENS: Record<Token, (m: Model) => void> = {
  ...RELIC_MODELS,
  ...(Object.fromEntries(GOD_IDS.map((id) => [id, (m: Model) => drawGod(m, id)])) as Record<GodId, (m: Model) => void>),
  ...(Object.fromEntries(VISITOR_IDS.map((id) => [id, (m: Model) => drawVisitor(m, id)])) as Record<
    VisitorId,
    (m: Model) => void
  >),
  wood(m) {
    for (const [y, z] of [
      [0.3, -0.33],
      [0.3, 0.33],
      [0.86, 0],
    ]) {
      m.add(new THREE.CylinderGeometry(0.32, 0.32, 1.7, 10), C.wood, { at: [0, y, z], rot: [0, 0, Math.PI / 2] });
      for (const [r, x, color] of [
        [0.27, 0.86, 0xecc68f],
        [0.15, 0.875, 0xc99258],
      ])
        m.add(new THREE.CylinderGeometry(r, r, 0.03, 10), color, { at: [x, y, z], rot: [0, 0, Math.PI / 2] });
    }
  },
  wine(m) {
    m.cyl(0.18, 0.6, 0.85, C.clay, [0, 0, 0], 12);
    m.cyl(0.61, 0.61, 0.22, C.grape, [0, 0.85, 0], 12);
    m.cyl(0.6, 0.24, 0.5, C.clay, [0, 1.07, 0], 12);
    m.cyl(0.2, 0.2, 0.3, C.clay, [0, 1.55, 0], 12);
    m.cyl(0.3, 0.3, 0.1, C.tileDark, [0, 1.83, 0], 12);
    for (const s of [-1, 1])
      m.add(new THREE.TorusGeometry(0.28, 0.06, 5, 10, Math.PI), C.tileDark, {
        at: [s * 0.24, 1.46, 0],
        rot: [0, 0, (-s * Math.PI) / 2],
      });
  },
  gold(m) {
    for (let i = 0; i < 4; i++)
      m.cyl(0.62, 0.62, 0.17, i % 2 ? 0xc98a1c : 0xe0a02c, [-0.25 + (i % 2) * 0.06, i * 0.19, -0.2], 16);
    m.group({ at: [0.42, 0.62, 0.42], rot: [Math.PI / 2 - 0.25, 0, -0.35] }, () => {
      m.add(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 18), 0xc98a1c);
      m.add(new THREE.CylinderGeometry(0.48, 0.48, 0.17, 18), 0xf0bb45);
      m.add(new THREE.BoxGeometry(0.42, 0.2, 0.1), 0x8a5a10);
      m.add(new THREE.BoxGeometry(0.1, 0.2, 0.42), 0x8a5a10);
    });
  },
  science(m) {
    m.group({ rot: [0, -0.35, 0] }, () => {
      m.box(1.3, 1.35, 0.07, 0xf0dfb4, [0, 0.25, 0]);
      for (let i = 0; i < 4; i++)
        m.box(i === 3 ? 0.5 : 0.92, 0.07, 0.03, C.aegean, [i === 3 ? -0.2 : 0, 1.25 - i * 0.24, 0.05]);
      for (const y of [0.18, 1.66]) {
        m.add(new THREE.CylinderGeometry(0.17, 0.17, 1.4, 10), 0xd9c08a, { at: [0, y, 0], rot: [0, 0, Math.PI / 2] });
        for (const s of [-1, 1])
          m.add(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), C.crimson, {
            at: [s * 0.78, y, 0],
            rot: [0, 0, Math.PI / 2],
          });
      }
    });
  },
  marble(m) {
    m.box(1.5, 0.62, 1.05, 0xf6f3ec, [0, 0, 0]);
    m.box(0.95, 0.55, 0.8, 0xffffff, [-0.16, 0.62, -0.05]);
    m.box(1.52, 0.05, 0.3, 0xb9c3cc, [0, 0.3, 0.39]);
  },
  crystal(m) {
    for (const [x, z, h, lean] of [
      [0, 0, 1.15, 0],
      [-0.5, 0.15, 0.72, 0.4],
      [0.5, 0.1, 0.82, -0.35],
      [0.1, 0.5, 0.5, -0.1],
    ])
      m.add(new THREE.OctahedronGeometry(0.42), x ? 0x7fd4e6 : 0xa9ecf5, {
        at: [x, h * 0.75, z],
        rot: [0, x, lean],
        scale: [0.75, h * 1.7, 0.75],
      });
  },
  sulphur(m) {
    for (const [x, y, z, r] of [
      [-0.42, 0.35, 0, 0.5],
      [0.42, 0.32, 0.1, 0.46],
      [0, 0.32, 0.5, 0.36],
      [0.02, 0.85, 0.05, 0.46],
    ])
      m.add(new THREE.DodecahedronGeometry(r), y > 0.5 ? 0xf6df4c : 0xe2bf2c, { at: [x, y, z], rot: [x * 3, y, z] });
  },
  hoplite(m) {
    m.beam([-0.85, 0, -0.1], [0.75, 2, -0.1], 0.1, C.wood);
    m.add(new THREE.ConeGeometry(0.14, 0.42, 6), 0xd8dde0, { at: [0.88, 2.16, -0.1], rot: [0, 0, -0.67] });
    m.group({ at: [0, 0.95, 0.2], rot: [Math.PI / 2, 0, 0] }, () => {
      m.add(new THREE.CylinderGeometry(0.82, 0.82, 0.12, 20), 0xd39a35);
      m.add(new THREE.CylinderGeometry(0.66, 0.66, 0.18, 20), C.crimson);
      m.add(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 12), 0xf0bb45);
    });
  },
  archer(m) {
    m.group({ rot: [0, 0, -0.5] }, () => {
      m.add(new THREE.TorusGeometry(0.95, 0.09, 6, 16, Math.PI), C.wood, {
        at: [0, 0.95, 0],
        rot: [0, 0, -Math.PI / 2],
      });
      m.beam([0, 0, 0], [0, 1.9, 0], 0.035, C.lime);
      m.beam([-0.6, 0.95, 0.05], [1.15, 0.95, 0.05], 0.08, C.plank);
      m.add(new THREE.ConeGeometry(0.15, 0.36, 6), 0xd8dde0, { at: [1.25, 0.95, 0.05], rot: [0, 0, -Math.PI / 2] });
      for (const y of [0.87, 1.03]) m.box(0.34, 0.1, 0.05, C.crimson, [-0.5, y - 0.05, 0.05]);
    });
  },
  rider(m) {
    // A horse, seen from the side.
    const coat = 0xb9824f;
    const dark = 0x4a2f20;
    m.box(1.25, 0.6, 0.5, coat, [-0.1, 0.75, 0]);
    for (const x of [-0.6, 0.4]) for (const z of [-0.15, 0.15]) m.box(0.17, 0.8, 0.17, z > 0 ? coat : dark, [x, 0, z]);
    m.beam([0.42, 1.15, 0], [0.82, 1.85, 0], 0.4, coat);
    m.beam([0.72, 1.9, 0], [1.3, 1.6, 0], 0.32, coat);
    m.beam([0.2, 1.3, 0], [0.62, 2.08, 0], 0.17, dark);
    for (const z of [-0.09, 0.09]) m.add(new THREE.ConeGeometry(0.08, 0.26, 5), coat, { at: [0.74, 2.16, z] });
    m.beam([-0.7, 1.28, 0], [-1.05, 0.5, 0], 0.17, dark);
    m.box(0.66, 0.1, 0.58, C.crimson, [-0.15, 1.33, 0]);
  },
  trireme(m) {
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1;
      const lift = Math.abs(u) ** 3 * 0.35;
      m.box(0.3, 0.34, 0.6 * (1 - u * u) + 0.16, C.wood, [u * 1.1, lift + 0.2, 0]);
      m.box(0.3, 0.1, 0.6 * (1 - u * u) + 0.24, C.crimson, [u * 1.1, lift + 0.54, 0]);
    }
    m.beam([0, 0.5, 0], [0, 2.1, 0], 0.09, C.woodDark);
    m.box(1.3, 1, 0.08, C.sail, [0, 1, 0.1]);
    m.box(1.3, 0.24, 0.1, C.crimson, [0, 1.38, 0.1]);
    for (let i = 0; i < 5; i++) m.beam([-0.7 + i * 0.35, 0.45, 0.35], [-0.85 + i * 0.35, 0.02, 0.85], 0.06, C.plank);
  },
  people(m) {
    m.cyl(0.62, 0.3, 1.05, C.lime, [0, 0, 0], 10);
    m.add(new THREE.BoxGeometry(0.28, 1.2, 0.2), C.aegean, { at: [0.02, 0.58, 0.4], rot: [-0.28, 0, 0.45] });
    m.cyl(0.13, 0.13, 0.2, 0xc98d64, [0, 1.02, 0], 8);
    m.add(new THREE.IcosahedronGeometry(0.36, 1), 0xc98d64, { at: [0, 1.45, 0] });
    m.add(new THREE.SphereGeometry(0.4, 10, 5, 0, Math.PI * 2, 0, 1.45), C.woodDark, {
      at: [0, 1.5, -0.05],
      rot: [-0.3, 0, 0],
    });
  },
  joy(m) {
    // Comedy mask.
    m.add(new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI), 0xe3a637, { at: [0, 0.95, 0], scale: [0.95, 1.1, 0.6] });
    for (const s of [-1, 1]) {
      m.add(new THREE.SphereGeometry(0.15, 8, 6), C.dark, { at: [s * 0.3, 1.16, 0.43], scale: [1.2, 0.8, 0.5] });
      m.add(new THREE.TorusGeometry(0.22, 0.05, 5, 8, Math.PI), C.woodDark, { at: [s * 0.3, 1.25, 0.43] });
    }
    m.add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 14, 1, false, -Math.PI / 2, Math.PI), C.crimson, {
      at: [0, 0.76, 0.47],
      rot: [Math.PI / 2, 0, 0],
      scale: [1, 1, 0.9],
    });
    for (const s of [-1, 0, 1])
      m.add(new THREE.IcosahedronGeometry(0.17), C.leaf, { at: [s * 0.42, 1.88 - Math.abs(s) * 0.14, 0.1] });
  },
};

/** Small pictures of the model, for the interface: same pieces, same colours, same light as the city. */
export class Portraits {
  private readonly renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  private readonly cache = new Map<string, string>();

  constructor() {
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const sun = new THREE.DirectionalLight(0xffeccb, 3.2);
    sun.position.set(9, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    this.scene.add(sun, new THREE.HemisphereLight(0xd3e7f7, 0xd9c39c, 1.4));
  }

  token(name: Token): string {
    return this.picture(name, 96, 96, 0.86, [0.45, 0.42, 1], () => {
      const m = new Model(3);
      TOKENS[name](m);
      return m.build();
    });
  }

  /** A building on its round base. */
  building(kind: BuildingKind, tier: Tier): string {
    return this.picture(`${kind}${tier}`, 640, 400, 0.6, [0.42, 0.62, 1], () => {
      const group = buildBuilding(kind, tier, 4);
      const box = new THREE.Box3().setFromObject(group);
      const r = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z) + 0.5;
      const base = new Model(8);
      base.cyl(r, r, 0.22, 0xdcc89b, [0, -0.24, 0], 36);
      base.cyl(r + 0.3, r + 0.3, 0.3, C.marble, [0, -0.54, 0], 36);
      group.add(base.build());
      return group;
    });
  }

  /** The bare ground of a site. */
  site(index: number): string {
    return this.picture(`site${index}`, 480, 300, 0.62, [0.25, 0.75, 1], () => {
      const group = new THREE.Group();
      const sea = new THREE.Mesh(
        new THREE.CylinderGeometry(74, 74, 1, 40),
        new THREE.MeshStandardMaterial({ color: 0x1f8fa6, flatShading: true, roughness: 0.5 }),
      );
      sea.position.set(0, -0.5, -17);
      group.add(buildTerrain(SITES[index], 2.4), sea);
      // The camera of the portraits only sees small things.
      group.scale.setScalar(0.06);
      const small = new THREE.Group();
      small.add(group);
      return small;
    });
  }

  /** The wonder after `stage` stages. */
  wonder(stage: number): string {
    return this.picture(`wonder${stage}`, 640, 400, 0.72, [0.35, 0.3, 1], () => buildWonder(stage, false));
  }

  private picture(
    key: string,
    w: number,
    h: number,
    tight: number,
    from: [number, number, number],
    make: () => THREE.Group,
  ): string {
    const known = this.cache.get(key);
    if (known) return known;
    const group = make();
    const ball = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const distance = (ball.radius * tight) / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.position
      .set(...from)
      .normalize()
      .multiplyScalar(distance)
      .add(ball.center);
    this.camera.lookAt(ball.center);
    this.scene.add(group);
    this.renderer.setSize(w, h, false);
    // No passing cloud on a portrait.
    wind.clouds.value = 0;
    this.renderer.render(this.scene, this.camera);
    wind.clouds.value = 1;
    const url = this.renderer.domElement.toDataURL("image/webp", 0.92);
    this.scene.remove(group);
    dispose(group);
    this.cache.set(key, url);
    return url;
  }
}
