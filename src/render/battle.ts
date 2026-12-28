import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { clamp, lerp, smoothstep } from "../core/math.ts";
import { mulberry32 } from "../core/rng.ts";
import { CELLS, colOf, rowOf, TERRAINS, type Kind } from "../data/tactics.ts";
import { wobble } from "../data/relief.ts";
import { present, soldiers, type Battle, type Happening, type Side, type Troop } from "../game/tactics.ts";
import { C, dispose, flicker, foliage, geometry, Model, paint } from "./kit.ts";
import { boat } from "./life.ts";
import { Daylight } from "./light.ts";
import { PLANTS } from "./nature.ts";
import { wind } from "./wind.ts";
import { buildSea, swell, type Sea } from "./sea.ts";

/** The beach where a turn-based battle is fought. Shows the battle it is given and plays what happens. */

const R = 2.25;
const WIDE = Math.sqrt(3) * R;
/** Middle of a cell. Row 0 is by the sea, near the camera. */
export function spot(c: number): { x: number; z: number } {
  const row = rowOf(c);
  return { x: (colOf(c) - 3 + (row & 1 ? 0.5 : 0) - 0.25) * WIDE, z: (3 - row) * 1.5 * R };
}

export type Mark = "walk" | "strike" | "chosen" | "from" | "danger";
const MARKS: Record<Mark, [number, number]> = {
  walk: [0x5fc3ea, 0.36],
  strike: [0xf0523d, 0.62],
  chosen: [0xffd166, 0.7],
  from: [0xffd166, 0.45],
  danger: [0xf0523d, 0.2],
};

const COLORS: Record<Side, { cloth: number; plume: number; shield: number; metal: number }> = {
  us: { cloth: C.lime, plume: C.aegean, shield: C.aegean, metal: C.gold },
  them: { cloth: 0x4a3a3c, plume: C.crimson, shield: C.crimson, metal: 0x6f6a66 },
};
/** Figures of a full group; a few more fit. */
const FIGURES = 12;
/** One for every two soldiers, fewer in large groups; the last soldier is still seen. */
const figuresFor = (left: number, start: number): number =>
  Math.min(FIGURES + 3, Math.ceil(left / Math.max(2, start / (FIGURES + 3))));

function body(m: Model, side: Side, at = 0): void {
  const c = COLORS[side];
  for (const s of [-1, 1]) m.box(0.1, 0.34, 0.12, 0xc98d62, [s * 0.09, at, 0]);
  m.cyl(0.23, 0.17, 0.46, c.cloth, [0, at + 0.28, 0], 7);
  m.cyl(0.18, 0.15, 0.2, c.metal, [0, at + 0.6, 0], 7);
  m.add(new THREE.IcosahedronGeometry(0.14, 1), 0xd49a6c, { at: [0, at + 0.92, 0.02] });
}
function helmet(m: Model, side: Side, at = 0): void {
  const c = COLORS[side];
  m.dome(0.17, c.metal, [0, at + 0.92, 0], 8);
  m.box(0.06, 0.16, 0.42, c.plume, [0, at + 1.04, -0.04]);
}

/** Figures look towards +z. */
const DRAW: Record<Kind, (m: Model, side: Side) => void> = {
  hoplite(m, side) {
    body(m, side);
    helmet(m, side);
    const c = COLORS[side];
    const disc = (r: number, h: number, color: number, z: number) =>
      m.add(new THREE.CylinderGeometry(r, r, h, 12), color, { at: [-0.16, 0.6, z], rot: [Math.PI / 2, 0, 0] });
    disc(0.31, 0.06, c.shield, 0.25);
    disc(0.13, 0.08, side === "us" ? C.lime : C.dark, 0.26);
    m.beam([0.25, 0.1, 0.1], [0.25, 1.65, 0.24], 0.045, C.wood);
    m.add(new THREE.ConeGeometry(0.06, 0.2, 5), 0xd9dde0, { at: [0.25, 1.74, 0.25] });
  },
  archer(m, side) {
    body(m, side);
    const c = COLORS[side];
    m.cyl(0.2, 0.03, 0.2, c.plume, [0, 1, 0], 8);
    m.add(new THREE.TorusGeometry(0.42, 0.03, 5, 10, Math.PI * 1.1), C.woodDark, {
      at: [-0.24, 0.72, 0.16],
      rot: [0, Math.PI / 2, -Math.PI / 2 - 0.15],
    });
    m.beam([0.12, 0.45, -0.2], [0.2, 1, -0.24], 0.13, C.clay);
    m.box(0.2, 0.08, 0.1, C.sail, [0.21, 1, -0.24]);
  },
  rider(m, side) {
    const c = COLORS[side];
    const coat = side === "us" ? 0xe9dcc4 : 0x4b3428;
    const mane = side === "us" ? 0xa98a62 : 0x211a18;
    m.box(0.36, 0.4, 1, coat, [0, 0.52, 0]);
    for (const x of [-0.12, 0.12]) for (const z of [-0.38, 0.38]) m.box(0.1, 0.56, 0.11, coat, [x, 0, z]);
    m.beam([0, 0.8, 0.42], [0, 1.28, 0.72], 0.23, coat);
    m.beam([0, 1.3, 0.66], [0, 1.16, 1.02], 0.19, coat);
    m.beam([0, 0.98, 0.36], [0, 1.44, 0.62], 0.09, mane);
    m.beam([0, 0.86, -0.5], [0, 0.36, -0.68], 0.1, mane);
    m.box(0.42, 0.06, 0.46, c.shield, [0, 0.9, -0.05]);
    m.group({ at: [0, 0.62, -0.05] }, () => {
      body(m, side);
      helmet(m, side);
      m.beam([0.26, 0.42, -0.6], [0.26, 0.76, 1.1], 0.045, C.wood);
      m.add(new THREE.ConeGeometry(0.06, 0.2, 5), 0xd9dde0, { at: [0.26, 0.78, 1.2], rot: [Math.PI / 2 - 0.2, 0, 0] });
    });
  },
};

const shapes = new Map<string, THREE.BufferGeometry>();
function shapeOf(kind: Kind, side: Side): THREE.BufferGeometry {
  const key = kind + side;
  let shape = shapes.get(key);
  if (!shape) {
    const m = new Model(7);
    m.group({ scale: [1.25, 1.25, 1.25] }, () => DRAW[kind](m, side));
    shape = (m.build().children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;
    shapes.set(key, shape);
  }
  return shape;
}

/** A group on the board: its figures, where they stand and what they are doing. */
interface Squad {
  id: number;
  kind: Kind;
  mesh: THREE.InstancedMesh;
  hit: THREE.Mesh;
  x: number;
  z: number;
  turn: number;
  /** Soldiers at the start. */
  start: number;
  /** Figures standing, and for those that fell, when. */
  shown: number;
  fell: (number | null)[];
  marching: boolean;
  /** 0 to 1 during a blow. */
  lunge: number;
  guard: boolean;
  offsets: { x: number; z: number; phase: number }[];
}

interface Arrow {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
  time: number;
}

const FALL = 0.5;

export class BattleView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 2, 1100);
  private readonly controls: MapControls;
  private readonly daylight: Daylight;
  private readonly sea: Sea;
  private readonly canvas: HTMLCanvasElement;
  private readonly calm: boolean;
  private world: THREE.Group | null = null;
  private readonly tiles: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly squads = new Map<number, Squad>();
  private readonly ships: THREE.Group[] = [];
  private arrows: Arrow[] = [];
  private hills: readonly number[] = [];
  private field = -1;
  private t = 0;
  /** Everything waiting for a moment to pass. */
  private timers: { at: number; run: () => void }[] = [];
  private moves: { from: number; time: number; step: (k: number) => void; end: () => void }[] = [];

  constructor(canvas: HTMLCanvasElement, calm: boolean) {
    this.canvas = canvas;
    this.calm = calm;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.sea = buildSea((x, z) => this.base(x, z));
    this.daylight = new Daylight(this.scene, 4096, []);
    this.scene.add(this.sea.mesh);
    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.1,
      minPolarAngle: 0.35,
      maxPolarAngle: 1.15,
      minAzimuthAngle: -0.7,
      maxAzimuthAngle: 0.7,
      zoomSpeed: 0.7,
    });
    this.resize();
  }

  private base(x: number, z: number): number {
    const shore = 13.4 + wobble(x * 1.4, 3) * 1.1 - z;
    const side = 40 + wobble(z, x) * 3 - Math.abs(x);
    const d = Math.min(shore, side, z + 46);
    if (d < 0) return Math.max(-5, d * 0.42);
    const back = smoothstep(-15, -32, z) * (7 + wobble(x * 0.7, z * 0.7) * 5);
    const flank = smoothstep(17, 33, Math.abs(x)) * smoothstep(9, -6, z) * (4 + wobble(x, z * 0.6) * 2.5);
    return smoothstep(0, 3, d) * 0.75 + (back + flank) * smoothstep(0, 8, d);
  }

  private height(x: number, z: number): number {
    const lift = this.hills.reduce((top, c) => {
      const s = spot(c);
      return Math.max(top, 1 - smoothstep(R * 0.8, R * 1.2, Math.hypot(x - s.x, z - s.z)));
    }, 0);
    return this.base(x, z) + lift * 1.15;
  }

  /** Builds the ground for a field, once. */
  private open(index: number): void {
    if (this.field === index) return;
    this.field = index;
    const { hills, rocks, hour } = TERRAINS[index];
    this.hills = hills;
    if (this.world) {
      this.scene.remove(this.world);
      dispose(this.world);
    }
    this.world = new THREE.Group();
    this.ships.length = 0;
    this.world.add(this.ground(), this.plants(index), this.camp(index));
    for (const c of rocks) this.world.add(this.boulders(c));
    for (const [i, x] of [-9.5, -3.2, 3.2, 9.5].entries()) {
      const ship = boat(1.5, C.aegean, true, 20 + i);
      ship.position.set(x, 0, 18.4 + (i % 2) * 0.9);
      ship.rotation.y = Math.PI + (i - 1.5) * 0.1;
      this.ships.push(ship);
      this.world.add(ship);
    }
    this.tiles.length = 0;
    const hexagon = new THREE.CircleGeometry(R * 0.93, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
    const edge = new THREE.RingGeometry(R * 0.9, R * 0.95, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
    for (let c = 0; c < CELLS; c++) {
      const { x, z } = spot(c);
      const y = this.height(x, z) + 0.07;
      const tile = new THREE.Mesh(
        hexagon.clone(),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      );
      tile.position.set(x, y, z);
      tile.visible = false;
      this.tiles.push(tile);
      this.world.add(tile);
      if (rocks.includes(c)) continue;
      const line = new THREE.Mesh(
        edge.clone(),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false }),
      );
      line.position.set(x, y - 0.01, z);
      this.world.add(line);
    }
    this.scene.add(this.world);
    this.daylight.set(hour);
    this.daylight.snap();
  }

  private ground(): THREE.Mesh {
    const step = 0.75;
    const [w, d] = [92, 68];
    const pos: number[] = [];
    const col: number[] = [];
    const sand = new THREE.Color(0xecd8a8);
    const grass = new THREE.Color(0xa7b264);
    const dry = new THREE.Color(0xcdb978);
    const rock = new THREE.Color(0xb7a58c);
    const tone = new THREE.Color();
    const rng = mulberry32(8);
    const nx = Math.round(w / step);
    const nz = Math.round(d / step);
    const at = (i: number, j: number): THREE.Vector3 => {
      const x = -w / 2 + i * step + Math.sin(i * 12.9 + j * 78.2) * step * 0.22;
      const z = -50 + j * step + Math.sin(i * 39.3 + j * 11.1) * step * 0.22;
      return new THREE.Vector3(x, this.height(x, z), z);
    };
    const normal = new THREE.Vector3();
    const u = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const [a, b, c, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
        for (const tri of [
          [a, c, b],
          [b, c, e],
        ]) {
          if (tri.every((p) => p.y < -2.6)) continue;
          normal.crossVectors(u.subVectors(tri[1], tri[0]), v.subVectors(tri[2], tri[0])).normalize();
          const { x, z } = tri[0];
          tone.copy(sand).lerp(dry, smoothstep(9, 3, z + wobble(x * 2, z * 2) * 2.5));
          tone.lerp(grass, smoothstep(4, -5, z + wobble(x * 1.7, z * 1.4 + 9) * 5) * 0.9);
          tone.lerp(rock, smoothstep(0.86, 0.66, normal.y));
          tone.multiplyScalar(0.95 + rng() * 0.09);
          for (const p of tri) {
            pos.push(p.x, p.y, p.z);
            col.push(tone.r, tone.g, tone.b);
          }
        }
      }
    const mesh = new THREE.Mesh(geometry(pos, col), paint);
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }

  /** Trees and bushes around the board, never on it. */
  private plants(seed: number): THREE.Group {
    const rng = mulberry32(60 + seed);
    const group = new THREE.Group();
    const o = new THREE.Object3D();
    for (const [kind, count] of [
      ["pine", 46],
      ["cypress", 30],
      ["olive", 34],
      ["bush", 70],
      ["rock", 34],
    ] as const) {
      const list: THREE.Matrix4[] = [];
      for (let i = 0; i < count * 6 && list.length < count; i++) {
        const x = (rng() - 0.5) * 76;
        const z = -42 + rng() * 54;
        if (Math.abs(x) < 17.5 && z > -15.5) continue;
        if (Math.abs(x) < 9 && z > -22) continue;
        const y = this.height(x, z);
        if (y < 0.6) continue;
        o.position.set(x, y - 0.06, z);
        o.rotation.set(0, rng() * 7, 0);
        o.scale.setScalar(1.05 + rng() * 0.7);
        o.updateMatrix();
        list.push(o.matrix.clone());
      }
      const mesh = new THREE.InstancedMesh(PLANTS[kind].clone(), kind === "rock" ? paint : foliage, list.length);
      for (const [i, m] of list.entries()) mesh.setMatrixAt(i, m);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  private boulders(c: number): THREE.Group {
    const { x, z } = spot(c);
    const m = new Model(c);
    for (const [dx, dz, r] of [
      [0, 0, 1.25],
      [0.95, 0.5, 0.7],
      [-0.85, 0.6, 0.8],
      [0.2, -0.95, 0.75],
    ])
      m.add(new THREE.DodecahedronGeometry(r), 0xb3a38c, {
        at: [dx, r * 0.55, dz],
        rot: [dx, c + dz, 0.3],
        scale: [1, 1.15, 1],
      });
    const group = m.build();
    group.position.set(x, this.height(x, z) - 0.1, z);
    return group;
  }

  /** Tents, a palisade and a watchtower behind the pirates. */
  private camp(seed: number): THREE.Group {
    const m = new Model(30 + seed);
    const on = (x: number, z: number, draw: () => void, turn = 0): void => {
      m.group({ at: [x, this.height(x, z) - 0.05, z], rot: [0, turn, 0] }, draw);
    };
    for (const [x, z, color] of [
      [-6.4, -15.4, C.crimson],
      [-1.6, -17, 0x5a4a44],
      [3.6, -16, C.crimson],
    ])
      on(x, z, () => {
        m.cyl(1.75, 0.08, 2.5, color, [0, 0, 0], 7);
        m.cyl(1.8, 1.72, 0.22, C.sail, [0, 0, 0], 7);
        m.box(0.7, 1.1, 0.5, C.dark, [0, 0, 1.25]);
      });
    for (let i = 0; i < 22; i++) {
      const x = -12.5 + i * 1.15;
      if (Math.abs(x - 0.8) < 1.8) continue;
      on(x, -13.4 - Math.abs(x) * 0.06, () => m.cyl(0.17, 0.05, 1.7 + m.rng() * 0.35, C.wood, [0, 0, 0], 6));
    }
    on(9.6, -16.2, () => {
      for (const x of [-0.9, 0.9])
        for (const z of [-0.9, 0.9]) m.beam([x * 1.2, 0, z * 1.2], [x, 3.8, z], 0.2, C.woodDark);
      m.box(2.5, 0.2, 2.5, C.plank, [0, 3.7, 0]);
      for (const s of [-1, 1]) {
        m.box(2.5, 0.6, 0.12, C.wood, [0, 3.9, s * 1.2]);
        m.box(0.12, 0.6, 2.5, C.wood, [s * 1.2, 3.9, 0]);
      }
      m.hip(3, 3, 1.1, [0, 5.5, 0], 0x6b4a34);
      for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) m.beam([x, 3.8, z], [x, 5.5, z], 0.1, C.woodDark);
      m.beam([0, 6.4, 0], [0, 8.6, 0], 0.1, C.woodDark);
      m.flag(1.5, 0.9, C.dark, [0.8, 8, 0]);
    });
    on(0.8, -14.6, () => {
      m.cyl(0.65, 0.5, 0.25, C.stoneDark, [0, 0, 0], 8);
      m.add(new THREE.ConeGeometry(0.32, 1, 6), 0xff9a3c, { at: [0, 0.7, 0] }, "fire");
    });
    return m.build();
  }

  dispose(): void {
    this.controls.dispose();
    if (this.world) dispose(this.world);
    for (const s of this.squads.values()) s.mesh.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frame();
  }

  /** The whole board in sight, between the cards. */
  private frame(): void {
    const { aspect } = this.camera;
    const tall = aspect < 1;
    const far = tall ? 31 / (2 * Math.tan(Math.PI / 12) * aspect) : Math.max(49, 72 / aspect + 7);
    const tilt = tall ? 0.72 : 0.8;
    const target = tall ? new THREE.Vector3(0, 0, 5.5) : new THREE.Vector3(aspect > 1.3 ? -3 : 0, 0, 1.6);
    this.controls.minDistance = 22;
    this.controls.maxDistance = Math.max(80, far * 1.15);
    this.controls.target.copy(target);
    this.camera.position.set(target.x, far * Math.cos(tilt), target.z + far * Math.sin(tilt));
    this.controls.update();
  }

  /** Puts everyone in place at once. */
  show(b: Battle): void {
    this.open(b.terrain);
    for (const s of this.squads.values()) {
      this.scene.remove(s.mesh, s.hit);
      s.mesh.dispose();
    }
    this.squads.clear();
    this.timers = [];
    this.moves = [];
    for (const a of this.arrows) this.scene.remove(a.mesh);
    this.arrows = [];
    for (const t of present(b)) this.enter(t);
  }

  private enter(t: Troop): Squad {
    const rng = mulberry32(t.id + 3);
    const mesh = new THREE.InstancedMesh(shapeOf(t.kind, t.side), paint, FIGURES + 3);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.8, R * 0.8, 2.2, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.userData.cell = t.at;
    const { x, z } = spot(t.at);
    const [cols, gapX, gapZ] = t.kind === "rider" ? [4, 0.86, 1.32] : [5, 0.66, 0.86];
    const shown = this.figures(t);
    const s: Squad = {
      id: t.id,
      kind: t.kind,
      mesh,
      hit,
      x,
      z,
      turn: t.side === "us" ? Math.PI : 0,
      start: t.start,
      shown,
      fell: Array.from({ length: FIGURES + 3 }, () => null),
      marching: false,
      lunge: 0,
      guard: t.guard,
      offsets: Array.from({ length: FIGURES + 3 }, (_, i) => ({
        x: ((i % cols) - (cols - 1) / 2) * gapX + (rng() - 0.5) * 0.16,
        z: (1 - Math.floor(i / cols)) * gapZ + (rng() - 0.5) * 0.16,
        phase: rng() * 6,
      })),
    };
    this.squads.set(t.id, s);
    this.scene.add(mesh, hit);
    return s;
  }

  private figures(t: Troop): number {
    return figuresFor(soldiers(t), t.start);
  }

  mark(marks: ReadonlyMap<number, Mark>): void {
    for (const [c, tile] of this.tiles.entries()) {
      const mark = marks.get(c);
      tile.visible = mark !== undefined;
      if (!mark) continue;
      tile.material.color.set(MARKS[mark][0]);
      tile.material.opacity = MARKS[mark][1];
    }
  }

  /** Plays one thing that happened, and resolves once it is over. */
  async play(h: Happening, b: Battle, struck: () => void): Promise<void> {
    if (h.type === "walk") return this.march(h.id, h.path);
    if (h.type === "guard") {
      const s = this.squads.get(h.id);
      if (s) s.guard = true;
      return this.wait(0.16);
    }
    if (h.type === "land") {
      const t = b.troops.find((o) => o.id === h.id)!;
      const s = this.enter(t);
      const to = { x: s.x, z: s.z };
      s.z = 16.5;
      s.marching = true;
      await this.tween(0.9, (k) => (s.z = lerp(16.5, to.z, k)));
      s.marching = false;
      return;
    }
    const from = this.squads.get(h.id)!;
    const to = this.squads.get(h.target)!;
    from.turn = Math.atan2(to.x - from.x, to.z - from.z);
    if (h.shot) {
      this.volley(from, to);
      await this.wait(0.62);
    } else {
      if (!h.back) to.turn = Math.atan2(from.x - to.x, from.z - to.z);
      void this.tween(0.5, (k) => (from.lunge = Math.sin(k * Math.PI)));
      await this.wait(0.22);
    }
    struck();
    this.drop(to, h.left);
    await this.wait(h.back ? 0.5 : 0.42);
    if (h.left === 0) {
      await this.wait(0.35);
      this.scene.remove(to.mesh, to.hit);
      this.squads.delete(to.id);
    }
  }

  /** A new turn: nobody is on guard any more on that side. */
  refresh(b: Battle): void {
    for (const t of b.troops) {
      const s = this.squads.get(t.id);
      if (s) s.guard = t.guard;
    }
  }

  private drop(s: Squad, left: number): void {
    const now = figuresFor(left, s.start);
    for (let i = now; i < s.shown; i++) s.fell[i] = this.t + (i % 4) * 0.05;
    s.shown = now;
  }

  private async march(id: number, path: number[]): Promise<void> {
    const s = this.squads.get(id)!;
    s.marching = true;
    for (let i = 1; i < path.length; i++) {
      const a = spot(path[i - 1]);
      const c = spot(path[i]);
      s.turn = Math.atan2(c.x - a.x, c.z - a.z);
      await this.tween(s.kind === "rider" ? 0.2 : 0.34, (k) => {
        s.x = lerp(a.x, c.x, k);
        s.z = lerp(a.z, c.z, k);
      });
    }
    s.marching = false;
  }

  private volley(from: Squad, to: Squad): void {
    for (let i = 0; i < Math.min(9, Math.max(3, from.shown)); i++) {
      const mesh = new THREE.Mesh(ARROW, paint);
      const spread = from.offsets[i];
      const end = to.offsets[i % Math.max(1, to.shown)];
      mesh.visible = false;
      this.scene.add(mesh);
      this.arrows.push({
        mesh,
        from: new THREE.Vector3(from.x + spread.x, this.height(from.x, from.z) + 1.3, from.z + spread.z),
        to: new THREE.Vector3(to.x + end.x, this.height(to.x, to.z) + 0.6, to.z + end.z),
        start: this.t + i * 0.025,
        time: 0.5,
      });
    }
  }

  private wait(s: number): Promise<void> {
    return new Promise((run) => this.timers.push({ at: this.t + (this.calm ? s * 0.6 : s), run }));
  }

  private tween(time: number, step: (k: number) => void): Promise<void> {
    if (this.calm) {
      step(1);
      return Promise.resolve();
    }
    return new Promise((end) => this.moves.push({ from: this.t, time, step, end }));
  }

  /** `dt` in seconds. */
  render(dt: number): void {
    this.t += dt;
    const { t } = this;
    this.moves = this.moves.filter((m) => {
      const k = Math.min(1, (t - m.from) / m.time);
      m.step(k);
      if (k === 1) m.end();
      return k < 1;
    });
    const due = this.timers.filter((x) => x.at <= t);
    this.timers = this.timers.filter((x) => x.at > t);
    for (const x of due) x.run();
    for (const s of this.squads.values()) this.pose(s);
    this.arrows = this.arrows.filter((a) => {
      const k = (t - a.start) / a.time;
      if (k >= 1) {
        this.scene.remove(a.mesh);
        return false;
      }
      a.mesh.visible = k > 0;
      const at = (q: number): THREE.Vector3 =>
        a.from
          .clone()
          .lerp(a.to, q)
          .setY(lerp(a.from.y, a.to.y, q) + Math.sin(q * Math.PI) * 2.4);
      a.mesh.position.copy(at(Math.max(0, k)));
      a.mesh.lookAt(at(k + 0.02));
      return true;
    });
    if (!this.calm) {
      this.sea.time.value = wind.time.value = t;
      flicker(t);
      for (const s of this.ships) {
        s.position.y = swell(s.position.x, s.position.z, t) * 2 + 0.05;
        s.rotation.z = Math.sin(t * 0.8 + s.position.x) * 0.03;
      }
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private pose(s: Squad): void {
    const { t } = this;
    const reach = s.lunge * (s.kind === "rider" ? 1.5 : 1.1);
    const [sin, cos] = [Math.sin(s.turn), Math.cos(s.turn)];
    for (const [i, o] of s.offsets.entries()) {
      const fell = s.fell[i];
      const down = fell === null ? 0 : clamp((t - fell) / FALL, 0, 1);
      if (i >= s.shown && (fell === null || t - fell > 1.1)) {
        O.scale.setScalar(0);
        O.updateMatrix();
        s.mesh.setMatrixAt(i, O.matrix);
        continue;
      }
      const z = o.z + reach;
      const x = s.x + o.x * cos + z * sin;
      const y = s.z - o.x * sin + z * cos;
      const hop = s.marching ? Math.abs(Math.sin(t * 13 + o.phase)) * 0.16 : Math.sin(t * 2 + o.phase) * 0.012;
      O.position.set(x, this.height(x, y) + hop - (s.guard ? 0.12 : 0), y);
      O.rotation.set(-down * 1.45 + s.lunge * 0.16, s.turn, down * 0.3, "YXZ");
      O.scale.setScalar(fell !== null && t - fell > 0.75 ? Math.max(0, 1 - (t - fell - 0.75) / 0.35) : 1);
      O.updateMatrix();
      s.mesh.setMatrixAt(i, O.matrix);
    }
    s.mesh.instanceMatrix.needsUpdate = true;
    s.hit.position.set(s.x, this.height(s.x, s.z) + 1.1, s.z);
  }

  /** Cell under a point of the screen: groups first, they stand taller than their cell. */
  pick(px: number, py: number, b: Battle): number | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2((px / this.canvas.clientWidth) * 2 - 1, 1 - (py / this.canvas.clientHeight) * 2),
      this.camera,
    );
    const standing = present(b).flatMap((t) => this.squads.get(t.id) ?? []);
    const [first] = ray.intersectObjects(standing.map((s) => s.hit));
    if (first) {
      const squad = standing.find((s) => s.hit === first.object)!;
      return b.troops.find((t) => t.id === squad.id)!.at;
    }
    const point = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8), new THREE.Vector3());
    if (!point) return null;
    let best: number | null = null;
    let near = R;
    for (let c = 0; c < CELLS; c++) {
      const { x, z } = spot(c);
      const d = Math.hypot(point.x - x, point.z - z);
      if (d < near) [best, near] = [c, d];
    }
    return best;
  }

  /** Where the label of a group goes on the screen. */
  above(id: number): { x: number; y: number } | null {
    const s = this.squads.get(id);
    return s ? this.project(s.x, this.height(s.x, s.z) + (s.kind === "rider" ? 3.1 : 2.6), s.z) : null;
  }
  overCell(c: number): { x: number; y: number } {
    const { x, z } = spot(c);
    return this.project(x, this.height(x, z) + 0.2, z);
  }
  private project(x: number, y: number, z: number): { x: number; y: number } {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight };
  }
}

const O = new THREE.Object3D();
const ARROW = ((): THREE.BufferGeometry => {
  const m = new Model(2);
  m.beam([0, 0, -0.45], [0, 0, 0.45], 0.05, C.wood);
  m.add(new THREE.ConeGeometry(0.06, 0.18, 5), 0xd9dde0, { at: [0, 0, 0.5], rot: [Math.PI / 2, 0, 0] });
  m.box(0.16, 0.02, 0.2, C.sail, [0, 0, -0.42]);
  return (m.build().children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;
})();
