import * as THREE from "three";
import { mulberry32 } from "../core/rng.ts";
import type { Slot } from "../data/city.ts";
import { C, Model } from "./kit.ts";
import { swell } from "./sea.ts";
import type { Ground } from "./settle.ts";
import { streetCurves } from "./terrain.ts";

/** Everything that moves by itself: boats, passers-by, gulls, windmills. `update` takes the time in seconds. */
export interface Life {
  group: THREE.Group;
  setCrowd(count: number): void;
  /** Where builders are at work. */
  setSite(slot: Slot | null): void;
  update(t: number): void;
}

export function boat(
  size: number,
  sailColor: number,
  sail: boolean,
  seed: number,
  cloth: number = C.sail,
): THREE.Group {
  const m = new Model(seed);
  m.group({ scale: [size, size, size] }, () => {
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1;
      const w = 0.95 * (1 - Math.abs(u) ** 2.4) + 0.14;
      const lift = Math.abs(u) ** 3 * 0.5;
      m.box(w, 0.42, 0.44, C.wood, [0, lift - 0.12, u * 1.6]);
      m.box(w + 0.1, 0.1, 0.44, C.aegean, [0, lift + 0.28, u * 1.6]);
      if (Math.abs(u) < 0.8) m.box(w * 0.75, 0.03, 0.44, C.plank, [0, lift + 0.37, u * 1.6]);
    }
    m.beam([0, 0.6, -1.75], [0, 1.5, -2.1], 0.14, C.woodDark);
    m.beam([0, 0.5, 1.7], [0, 1.1, 2.1], 0.14, C.woodDark);
    if (!sail) return;
    m.beam([0, 0.3, 0.1], [0, 3.4, 0.1], 0.1, C.woodDark);
    m.beam([-1.3, 3.05, 0.14], [1.3, 3.05, 0.14], 0.07, C.wood);
    // Square sail in bulging strips, one of them coloured.
    for (let i = 0; i < 6; i++) {
      const y = 0.95 + i * 0.35;
      const belly = Math.sin(((i + 0.5) / 6) * Math.PI) * 0.42;
      m.box(2.35, 0.36, 0.06, i === 2 || i === 3 ? sailColor : cloth, [0, y, 0.2 + belly]);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        m.beam([s * 0.45, 0.35, -0.9 + i * 0.5], [s * 1.35, -0.15, -1.05 + i * 0.5], 0.05, C.plank);
  });
  return m.build();
}

function windmill(ground: Ground, x: number, z: number, turn: number): { group: THREE.Group; sails: THREE.Object3D } {
  const m = new Model(Math.round(x * 10));
  m.cyl(1.15, 0.95, 2.7, C.lime, [0, 0, 0], 12);
  m.cyl(1.22, 1.22, 0.3, C.stone, [0, -0.2, 0], 12);
  m.door([0, 0, 1.06], 0, 0.5, 0.9);
  m.window([0, 1.7, 0.98], 0, 0.24, 0.32);
  m.cyl(1.15, 0.05, 1, C.woodDark, [0, 2.7, 0], 12);
  const group = m.build();
  const s = new Model(4);
  s.add(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 6), C.woodDark, { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 8; i++)
    s.group({ rot: [0, 0, (i / 8) * Math.PI * 2] }, () => {
      s.beam([0, 0, 0.2], [0, 1.9, 0.2], 0.05, C.wood);
      s.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 3), C.sail, {
        at: [0.2, 1.35, 0.2],
        rot: [Math.PI / 2, 0.25, 0],
        scale: [0.8, 1, 1.4],
      });
    });
  const sails = s.build();
  sails.position.set(0, 2.75, 1.05);
  group.add(sails);
  group.position.set(x, ground(x, z), z);
  group.rotation.y = turn;
  return { group, sails };
}

export const MILLS = [
  { x: 33.5, z: 10.5, turn: -0.5 },
  { x: 37.5, z: 6.6, turn: -0.35 },
  { x: -36, z: 8.5, turn: 0.55 },
] as const;

export function buildLife(ground: Ground): Life {
  const group = new THREE.Group();
  const rng = mulberry32(5);

  const routes = [
    { size: 1.15, color: C.crimson, speed: 0.011, offset: 0.1, cx: 2, cz: 41, rx: 26, rz: 11 },
    { size: 0.95, color: C.saffron, speed: -0.009, offset: 0.62, cx: -8, cz: 45, rx: 40, rz: 17 },
    { size: 0.9, color: C.aegean, speed: 0.008, offset: 0.4, cx: 14, cz: 52, rx: 50, rz: 20 },
  ].map((r, i) => ({ ...r, mesh: boat(r.size, r.color, true, i + 1) }));
  const moored = [
    { x: 9.6, z: 17.2, turn: 0.1, mesh: boat(0.9, C.aegean, true, 7) },
    { x: -9, z: 13.6, turn: 1.2, mesh: boat(0.5, C.sail, false, 8) },
    { x: -7.2, z: 15.4, turn: 0.8, mesh: boat(0.45, C.sail, false, 9) },
    { x: 14, z: 13.8, turn: -0.9, mesh: boat(0.5, C.sail, false, 10) },
  ];
  for (const b of [...routes, ...moored]) group.add(b.mesh);

  const mills = MILLS.map((m) => windmill(ground, m.x, m.z, m.turn));
  for (const m of mills) group.add(m.group);

  // Passers-by: a tunic and a head, walking up and down the streets.
  const tunic = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.15, 0.4, 6),
    new THREE.MeshStandardMaterial({ flatShading: true }),
    90,
  );
  const head = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.085, 1),
    new THREE.MeshStandardMaterial({ color: 0xb9805a }),
    90,
  );
  const walkers = Array.from({ length: 90 }, () => ({
    curve: streetCurves[Math.floor(rng() * streetCurves.length)],
    offset: rng() * 2,
    speed: 0.35 + rng() * 0.3,
    side: (rng() - 0.5) * 0.9,
  }));
  const tone = new THREE.Color();
  const cloth = [C.lime, C.lime, C.crimson, C.aegean, C.saffron, C.olive];
  for (let i = 0; i < 90; i++) tunic.setColorAt(i, tone.set(cloth[Math.floor(rng() * cloth.length)]));
  tunic.castShadow = true;
  tunic.frustumCulled = head.frustumCulled = false;
  group.add(tunic, head);

  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.14, 0, 0, 0.16, 0.7, 0, -0.06], 3));
  wing.computeVertexNormals();
  const feather = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const gulls = Array.from({ length: 9 }, (_, i) => {
    const bird = new THREE.Group();
    const wings = [1, -1].map((s) => {
      const w = new THREE.Mesh(wing, feather);
      w.scale.x = s;
      bird.add(w);
      return w;
    });
    group.add(bird);
    return {
      bird,
      wings,
      r: 6 + rng() * 9,
      y: 8 + rng() * 5,
      phase: i * 1.7,
      speed: 0.16 + rng() * 0.1,
      cx: i % 2 ? 8 : -14,
      cz: 14,
    };
  });

  // Builders around a site, a mallet in hand.
  const BUILDERS = 7;
  const builders = {
    tunic: new THREE.InstancedMesh(tunic.geometry, new THREE.MeshStandardMaterial({ color: C.saffron }), BUILDERS),
    head: new THREE.InstancedMesh(head.geometry, head.material, BUILDERS),
    mallet: new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.09, 0.42, 0.09).translate(0, 0.21, 0),
      new THREE.MeshStandardMaterial({ color: C.woodDark }),
      BUILDERS,
    ),
  };
  for (const mesh of Object.values(builders)) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
  }
  let site: Slot | null = null;

  // Three dolphins cross the bay now and then.
  const dolphins = [0, 1, 2].map((i) => {
    const m = new Model(70 + i);
    m.add(new THREE.IcosahedronGeometry(0.5, 1), 0x5f7f96, { scale: [0.55, 0.6, 1.7] });
    m.add(new THREE.ConeGeometry(0.14, 0.5, 5), 0x5f7f96, { at: [0, 0.02, 0.95], rot: [Math.PI / 2, 0, 0] });
    m.add(new THREE.ConeGeometry(0.16, 0.45, 4), 0x4c6a80, { at: [0, 0.4, -0.1], rot: [-0.5, 0, 0] });
    m.box(0.8, 0.07, 0.28, 0x4c6a80, [0, 0, -0.95]);
    const mesh = m.build();
    group.add(mesh);
    return mesh;
  });

  const o = new THREE.Object3D();
  return {
    setSite(slot) {
      site = slot;
      for (const mesh of Object.values(builders)) mesh.visible = slot !== null;
    },
    group,
    setCrowd: (count) => {
      tunic.count = head.count = Math.min(90, count);
    },
    update(t) {
      for (const r of routes) {
        const a = (r.offset + t * r.speed) * Math.PI * 2;
        const x = r.cx + Math.cos(a) * r.rx;
        const z = r.cz + Math.sin(a) * r.rz;
        const s = Math.sign(r.speed);
        r.mesh.position.set(x, swell(x, z, t), z);
        r.mesh.rotation.set(
          Math.sin(t * 0.9 + r.offset * 9) * 0.03,
          Math.atan2(-Math.sin(a) * r.rx * s, Math.cos(a) * r.rz * s),
          Math.sin(t * 0.7) * 0.05,
        );
      }
      for (const [i, b] of moored.entries()) {
        b.mesh.position.set(b.x, swell(b.x, b.z, t), b.z);
        b.mesh.rotation.set(
          Math.sin(t + i) * 0.02,
          b.turn + Math.sin(t * 0.3 + i) * 0.04,
          Math.sin(t * 0.8 + i) * 0.05,
        );
      }
      for (const [i, m] of mills.entries()) m.sails.rotation.z = t * 0.5 + i;
      for (let i = 0; i < tunic.count; i++) {
        const w = walkers[i];
        const len = w.curve.getLength();
        const run = (w.offset + (t * w.speed) / len) % 2;
        const u = run < 1 ? run : 2 - run;
        const p = w.curve.getPointAt(u);
        const dir = w.curve.getTangentAt(u);
        const x = p.x - dir.z * w.side;
        const z = p.z + dir.x * w.side;
        const y = ground(x, z) + 0.06 + Math.abs(Math.sin(t * w.speed * 14 + i)) * 0.035;
        o.position.set(x, y + 0.2, z);
        o.updateMatrix();
        tunic.setMatrixAt(i, o.matrix);
        o.position.y = y + 0.47;
        o.updateMatrix();
        head.setMatrixAt(i, o.matrix);
      }
      tunic.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
      for (let i = 0; site && i < BUILDERS; i++) {
        const a = site.turn + (i / BUILDERS - 0.43) * 3.6;
        const x = site.x + Math.sin(a) * site.r * 0.98;
        const z = site.z + Math.cos(a) * site.r * 0.98;
        const beat = t * (3.4 + (i % 3) * 0.5) + i * 1.9;
        const y = ground(x, z) + 0.05 + Math.max(0, Math.sin(beat)) * 0.07;
        o.scale.setScalar(1.25);
        o.rotation.set(0, a + Math.PI, 0);
        o.position.set(x, y + 0.25, z);
        o.updateMatrix();
        builders.tunic.setMatrixAt(i, o.matrix);
        o.position.y = y + 0.59;
        o.updateMatrix();
        builders.head.setMatrixAt(i, o.matrix);
        o.position.set(x + Math.cos(a) * 0.2, y + 0.35, z - Math.sin(a) * 0.2);
        // Slow up, quick down.
        o.rotation.set(0.3 + Math.max(0, Math.sin(beat + 0.6)) ** 0.5 * -1.1 + 1.1, a + Math.PI, 0, "YXZ");
        o.updateMatrix();
        builders.mallet.setMatrixAt(i, o.matrix);
      }
      o.scale.setScalar(1);
      o.rotation.set(0, 0, 0, "XYZ");
      if (site) for (const mesh of Object.values(builders)) mesh.instanceMatrix.needsUpdate = true;
      for (const [i, d] of dolphins.entries()) {
        const swim = (t - i * 0.55) % 17;
        const leap = (swim % 2.1) / 1.25;
        d.visible = swim > 0 && swim < 8.4 && leap < 1;
        if (!d.visible) continue;
        const x = -15 + swim * 3.2;
        d.position.set(x, Math.sin(leap * Math.PI) * 1.5 - 0.35, 25 + i * 1.1);
        d.rotation.set(-Math.cos(leap * Math.PI) * 0.9, Math.PI / 2, 0, "YXZ");
      }
      for (const g of gulls) {
        const a = g.phase + t * g.speed;
        g.bird.position.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(t * 0.5 + g.phase), g.cz + Math.sin(a) * g.r);
        g.bird.rotation.y = -a + Math.PI;
        const flap = Math.sin(t * 7 + g.phase * 3) * 0.45 * Math.max(0.15, Math.sin(t * 0.6 + g.phase));
        g.wings[0].rotation.z = 0.15 + flap;
        g.wings[1].rotation.z = -0.15 - flap;
      }
    },
  };
}
