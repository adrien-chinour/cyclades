import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { clamp, lerp, smoothstep } from "../core/math.ts";
import { mulberry32 } from "../core/rng.ts";
import { ELDER_SPOTS, HOME, ISLAND_IDS, ISLANDS, LAIR, MIST, type IslandId } from "../data/archipelago.ts";
import { siteNow, wobble } from "../data/relief.ts";
import { SITES } from "../data/sites.ts";
import { house } from "./buildings.ts";
import { C, geometry, Model, paint } from "./kit.ts";
import { boat } from "./life.ts";
import { Daylight, type Hour } from "./light.ts";
import { Mist } from "./mist.ts";
import { Puffs } from "./puffs.ts";
import { buildSea, type Sea } from "./sea.ts";
import { drawWonder } from "./wonder.ts";

export type ElderId = "elder0" | "elder1" | "elder2";
export type Place = IslandId | ElderId | "home" | "lair" | "mist";
/** Places with ground under them. */
type Land = Exclude<Place, "mist">;

/** A ship that goes somewhere and comes back. */
export interface Route {
  to: Place;
  leaves: number;
  returns: number;
}

/** The older cities join them when the map is drawn. */
const PLACES = { home: HOME, lair: LAIR, ...ISLANDS } as Partial<Record<Land, typeof HOME>> as Record<
  Land,
  typeof HOME
>;
const SPOTS = { ...PLACES, mist: MIST } as Record<Place, typeof HOME>;
export const isElder = (place: Place): place is ElderId => place.startsWith("elder");
/** Places with a village as large as a city. */
const cityLike = (id: Land): boolean => id === "home" || isElder(id);
/** Bare rock colour of each island: the goods show from afar. */
const ROCKS = {
  home: 0xbfae93,
  lair: 0x5d5560,
  syros: 0xa99a78,
  delos: 0xd9c79c,
  naxos: 0xf0ece4,
  milos: 0xdcc35a,
  thera: 0x7d6a72,
  kea: 0xb59a80,
} as Record<Land, number>;

const nearest = (x: number, z: number): { id: Land; d: number } => {
  let best: { id: Land; d: number } = { id: "home", d: -Infinity };
  for (const [id, p] of Object.entries(PLACES) as [Land, typeof HOME][]) {
    const d = 1 - Math.hypot((x - p.x) / 1.15, z - p.z) / p.r + wobble(x * 1.6, z * 1.6) * 0.14;
    // Compared in world units, so that small islands keep their shallows.
    if (d * p.r > best.d) best = { id, d: d * p.r };
  }
  return best;
};

function heightAt(x: number, z: number): number {
  const { id, d } = nearest(x, z);
  if (d < 0) return Math.max(-5, d * 0.9);
  const p = PLACES[id];
  const k = clamp(d / p.r, 0, 1);
  // Théra is a sunken crater.
  const cone = id === "thera" ? smoothstep(0, 0.45, k) * (1 - smoothstep(0.5, 0.85, k) * 0.75) : k ** 1.25;
  return 0.25 + p.peak * cone + wobble(x * 2.4, z * 2.4) * 0.35 * k;
}

function land(): THREE.Mesh {
  const rng = mulberry32(19);
  const step = 0.85;
  const [x0, z0, nx, nz] = [-42, -28, 104, 74];
  const points: THREE.Vector3[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + (i + (rng() - 0.5) * 0.6) * step;
      const z = z0 + (j + (rng() - 0.5) * 0.6) * step;
      points.push(new THREE.Vector3(x, heightAt(x, z), z));
    }
  const pos: number[] = [];
  const col: number[] = [];
  const [sand, grass, dry, rock, tone] = [
    new THREE.Color(0xeedcae),
    new THREE.Color(0x93a857),
    new THREE.Color(0xc9b672),
    new THREE.Color(),
    new THREE.Color(),
  ];
  const face = (...t: THREE.Vector3[]): void => {
    if (Math.max(...t.map((p) => p.y)) < -2.2) return;
    const [x, y, z] = (["x", "y", "z"] as const).map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3);
    const { id } = nearest(x, z);
    rock.set(ROCKS[id]);
    tone.copy(grass).lerp(dry, smoothstep(-0.2, 0.6, wobble(x, z)));
    tone.lerp(sand, 1 - smoothstep(0.35, 0.9, y));
    tone.lerp(rock, smoothstep(PLACES[id].peak * 0.35, PLACES[id].peak * 0.62, y)).multiplyScalar(0.94 + rng() * 0.12);
    for (const p of t) {
      pos.push(p.x, p.y, p.z);
      col.push(tone.r, tone.g, tone.b);
    }
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const at = j * (nx + 1) + i;
      const [a, b, c, d] = [points[at], points[at + 1], points[at + nx + 1], points[at + nx + 2]];
      face(a, c, b);
      face(b, c, d);
    }
  const mesh = new THREE.Mesh(geometry(pos, col), paint);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function pennant(m: Model, color: number, foot: number): void {
  m.beam([0, foot, 0], [0, foot + 2.4, 0], 0.12, C.woodDark);
  m.flag(1.5, 0.8, color, [0.8, foot + 1.9, 0]);
}

/** A colony: a few houses of ours by the shore, under a clay-red banner. */
function colony(id: IslandId): THREE.Group {
  const m = new Model(50);
  const p = PLACES[id];
  for (const [i, a] of [-0.45, 0, 0.45].entries()) {
    const [x, z] = [p.x + Math.sin(a) * p.r * 0.66, p.z + Math.cos(a) * p.r * 0.66];
    m.group({ at: [x, heightAt(x, z) - 0.1, z], scale: [0.5, 0.5, 0.5] }, () => {
      house(m, 2.4, 2, 1.8, 1, true);
      if (i === 1) pennant(m, C.crimson, 1.8);
    });
  }
  return m.build();
}

/** Villages, trees and the goods of each island. */
function settle(): THREE.Group {
  const m = new Model(31);
  for (const [id, p] of Object.entries(PLACES) as [Land, typeof HOME][]) {
    let homes = 0;
    for (let i = 0; i < 90; i++) {
      const a = m.rng() * Math.PI * 2;
      const r = p.r * (0.35 + m.rng() * 0.55);
      const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
      const y = heightAt(x, z);
      if (y < 0.5 || y > p.peak * 0.75) continue;
      if (id !== "lair" && homes < (cityLike(id) ? 14 : 7) && z > p.z - 1) {
        homes++;
        m.group({ at: [x, y - 0.08, z], rot: [0, m.rng() - 0.5, 0], scale: [0.36, 0.36, 0.36] }, () =>
          house(m, 2, 1.7, 1.4, 1, i % 3 === 0),
        );
      } else if (i % 2) m.add(new THREE.ConeGeometry(0.14, 0.75, 5), C.leafDark, { at: [x, y + 0.33, z] });
      else if (i % 3) m.tree([x, y, z], 0.55);
      else if (id === "naxos") m.box(0.5, 0.36, 0.36, 0xffffff, [x, y, z], a);
      else if (id === "milos") m.add(new THREE.DodecahedronGeometry(0.3), 0xeed23c, { at: [x, y + 0.1, z] });
      else if (id === "thera")
        m.add(new THREE.OctahedronGeometry(0.3), 0x9fe3ee, { at: [x, y + 0.25, z], scale: [0.6, 1.5, 0.6] });
    }
  }
  // The pirates' tower and its black flag.
  m.group({ at: [LAIR.x + 0.4, heightAt(LAIR.x + 0.4, LAIR.z + 1.6) - 0.3, LAIR.z + 1.6] }, () => {
    m.cyl(0.85, 0.65, 2.6, 0x6d5f58, [0, 0, 0], 8);
    m.cyl(0.85, 0.85, 0.4, 0x4c4240, [0, 2.6, 0], 8);
    pennant(m, 0x1c1719, 3);
  });
  // Our acropolis, to know home at a glance, and those of the older cities.
  for (const [id, { x, z, r }] of (Object.entries(PLACES) as [Land, typeof HOME][]).filter(([id]) => cityLike(id))) {
    const size = id === "home" ? 0.42 : 0.3;
    m.group({ at: [x, heightAt(x, z) - 0.15, z], scale: [size, size, size] }, () => acropolis(m));
    // The colossus still stands there.
    if (id !== "home")
      m.group({ at: [x + r * 0.95, 0.1, z + r * 0.62], scale: [0.3, 0.3, 0.3] }, () => drawWonder(m, 5));
  }
  return m.build();
}

function acropolis(m: Model): void {
  m.box(4, 0.4, 5.6, C.marble);
  for (const x of [-1.4, 1.4]) m.colonnade([x, 0.4, -2.2], [x, 0.4, 2.2], 5, 2, 0.2);
  m.box(1.8, 2, 3.6, C.limeShade, [0, 0.4, 0]);
  m.group({ at: [0, 2.4, 0], rot: [0, Math.PI / 2, 0] }, () => m.gable(5.4, 3.8, 1, [0, 0, 0]));
}

/** Second scene of the game: the seven islands seen from high above, and the ships on their way. */
export class ArchipelagoView {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 2, 1100);
  private readonly controls: MapControls;
  private readonly daylight: Daylight;
  private readonly sea: Sea;
  private readonly ships: THREE.Group[] = [];
  private readonly colonies = new Map<IslandId, THREE.Group>();
  private readonly hits: THREE.Mesh[] = [];
  private readonly ring: THREE.Mesh;
  private readonly corsair = boat(0.7, 0x231c20, true, 40);
  private readonly smoke = new Puffs();
  private readonly mist = new Mist(MIST);
  /** When the pirates reach the city, or 0. */
  raidAt = 0;
  private readonly rest = new THREE.Vector3();
  private glide: THREE.Vector3 | null = null;

  /** `elders`: sites of the cities founded before, oldest first. The map has room for the last three. */
  constructor(canvas: HTMLCanvasElement, elders: readonly number[]) {
    ROCKS.home = siteNow().palette.rock;
    for (const [i, site] of elders.slice(-ELDER_SPOTS.length).entries()) {
      const id = `elder${i}` as ElderId;
      PLACES[id] = SPOTS[id] = ELDER_SPOTS[i];
      ROCKS[id] = SITES[site].palette.rock;
    }
    this.sea = buildSea(heightAt);
    this.daylight = new Daylight(this.scene, 2048, [[HOME.x, 6, HOME.z + 5]]);
    this.scene.add(this.sea.mesh, land(), settle());
    for (const [id, p] of Object.entries(SPOTS) as [Place, typeof HOME][]) {
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(p.r, p.r * 1.1, p.peak + 2, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(p.x, p.peak / 2, p.z);
      hit.userData.place = id;
      this.hits.push(hit);
      this.scene.add(hit);
    }
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.016, 6, 64).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }),
    );
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.smoke.set([
      { x: LAIR.x + 0.4, y: heightAt(LAIR.x + 0.4, LAIR.z + 1.6) + 2.6, z: LAIR.z + 1.6, kind: "smoke" },
      { x: 24, y: heightAt(24, 24) + 0.2, z: 24, kind: "smoke" },
    ]);
    this.scene.add(this.corsair, this.smoke.mesh, this.mist.mesh);
    this.controls = new MapControls(this.camera, canvas);
    this.controls.addEventListener("start", () => {
      this.glide = null;
    });
    Object.assign(this.controls, {
      enabled: false,
      enableDamping: true,
      dampingFactor: 0.08,
      minDistance: 45,
      maxDistance: 150,
      minPolarAngle: 0.35,
      maxPolarAngle: 1.1,
      minAzimuthAngle: -0.8,
      maxAzimuthAngle: 0.8,
      zoomToCursor: true,
    });
  }

  set active(on: boolean) {
    this.controls.enabled = on;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.rest.set(aspect < 0.9 ? 6 : -3, 0, 5);
    this.glide = null;
    this.controls.target.copy(this.rest);
    this.camera.position.setFromSphericalCoords(aspect < 0.9 ? 145 : 104, 0.82, 0).add(this.controls.target);
    this.controls.update();
  }

  /** Shows our houses on the islands of `ids`. */
  setColonies(ids: readonly IslandId[]): void {
    for (const id of ids)
      if (!this.colonies.has(id)) {
        const group = colony(id);
        this.colonies.set(id, group);
        this.scene.add(group);
      }
    for (const [id, group] of this.colonies) group.visible = ids.includes(id);
  }

  setHour(hour: Hour): void {
    this.daylight.set(hour);
  }

  /** Glides to an island, out from under the panel; to the whole archipelago without one. */
  focus(place: Place | null): void {
    if (!place) {
      this.glide = this.rest.clone();
      return;
    }
    const p = SPOTS[place];
    const far = this.controls.getDistance();
    this.glide =
      this.camera.aspect < 0.9
        ? new THREE.Vector3(p.x, 0, p.z + far * 0.17)
        : new THREE.Vector3(p.x + far * 0.1, 0, p.z + 2);
  }

  settle(): void {
    if (this.glide) {
      this.camera.position.add(this.glide).sub(this.controls.target);
      this.controls.target.copy(this.glide);
      this.glide = null;
    }
    this.daylight.snap();
  }

  pick(ray: THREE.Raycaster, pointer: THREE.Vector2): Place | null {
    ray.setFromCamera(pointer, this.camera);
    const hit = ray.intersectObjects(this.hits, false)[0];
    return hit ? (hit.object.userData.place as Place) : null;
  }

  highlight(place: Place | null): void {
    this.ring.visible = place !== null;
    if (!place) return;
    const p = SPOTS[place];
    this.ring.position.set(p.x, 0.3, p.z);
    this.ring.scale.set(p.r * 1.35, 6, p.r * 1.2);
  }

  /** Projected position of an island's name, from -1 to 1. */
  anchor(place: Place): THREE.Vector3 {
    const p = SPOTS[place];
    return new THREE.Vector3(p.x, p.peak + (place === "home" ? 3 : isElder(place) ? 2.4 : 1.6), p.z).project(
      this.camera,
    );
  }

  /** Ships follow a curve out, and come back along it. */
  private place(voyages: readonly Route[], now: number, t: number): void {
    while (this.ships.length < voyages.length) {
      const ship = boat(0.62, [C.crimson, C.saffron, C.aegean][this.ships.length % 3], true, this.ships.length + 20);
      this.ships.push(ship);
      this.scene.add(ship);
    }
    for (const [i, ship] of this.ships.entries()) {
      ship.visible = i < voyages.length;
      if (!ship.visible) continue;
      const v = voyages[i];
      const k = clamp((now - v.leaves) / (v.returns - v.leaves), 0, 1);
      const u = k < 0.5 ? k * 2 : 2 - k * 2;
      const [from, to] = [HOME, SPOTS[v.to]];
      const far = Math.hypot(to.x - from.x, to.z - from.z);
      // From shore to shore, bent sideways so that two ships of one route do not overlap.
      const [a, b] = [(from.r * 1.12) / far, 1 - (to.r * 1.12) / far];
      const bend = 0.16 + (i % 3) * 0.07;
      const point = (w: number): [number, number] => {
        const s = lerp(a, b, w);
        const side = Math.sin(w * Math.PI) * bend * (i % 2 ? 1 : -1);
        return [lerp(from.x, to.x, s) - (to.z - from.z) * side, lerp(from.z, to.z, s) + (to.x - from.x) * side];
      };
      const [x, z] = point(u);
      const [ax, az] = point(Math.min(1, u + 0.02));
      const [bx, bz] = point(Math.max(0, u - 0.02));
      const way = k < 0.5 ? 1 : -1;
      ship.position.set(x, 0.05 + Math.sin(t + i) * 0.04, z);
      ship.rotation.set(0, Math.atan2((ax - bx) * way, (az - bz) * way), Math.sin(t * 0.8 + i) * 0.06);
    }
  }

  /** The pirates wait around their island, then come for the city in the last quarter of an hour. */
  private prowl(now: number, t: number): void {
    const left = this.raidAt - now;
    this.corsair.visible = left > 0;
    if (left <= 0) return;
    const near = 1 - left / 900_000;
    if (near > 0) {
      const from = LAIR.z + LAIR.r * 1.6;
      const to = HOME.z - HOME.r * 1.15;
      this.corsair.position.set(lerp(LAIR.x + 5, HOME.x + 3, near), 0.05, lerp(from, to, near));
      this.corsair.rotation.set(0, 0, Math.sin(t * 0.8) * 0.06);
      return;
    }
    const a = t * 0.12;
    this.corsair.position.set(LAIR.x + Math.cos(a) * 7.4, 0.05, LAIR.z + Math.sin(a) * 6.6);
    this.corsair.rotation.set(0, Math.atan2(-Math.sin(a) * 7.4, Math.cos(a) * 6.6), Math.sin(t * 0.8) * 0.06);
  }

  frame(renderer: THREE.WebGLRenderer, voyages: readonly Route[], now: number, t: number, dt: number): void {
    this.sea.time.value = t;
    this.daylight.update(dt);
    this.place(voyages, now, t);
    this.prowl(now, t);
    this.smoke.update(t);
    this.mist.update(t);
    const target = this.controls.target;
    if (this.glide) {
      const move = this.glide
        .clone()
        .sub(target)
        .multiplyScalar(1 - Math.exp(-dt * 5));
      target.add(move);
      this.camera.position.add(move);
      if (move.length() < 0.002) this.glide = null;
    }
    target.set(clamp(target.x, -48, 48), 0, clamp(target.z, -22, 54));
    this.controls.update(dt);
    renderer.render(this.scene, this.camera);
  }
}

export const PLACE_IDS: readonly Place[] = ["home", "lair", "mist", ...ISLAND_IDS];
