import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { clamp } from "../core/math.ts";
import { heightAt, siteNow } from "../data/relief.ts";
import type { IslandId } from "../data/archipelago.ts";
import { kindOn, newGame, slotOf, type GameState } from "../game/state.ts";
import { ArchipelagoView, type Place, type Route } from "./archipelago.ts";
import type { GodId } from "../data/ages.ts";
import type { RelicId } from "../data/odyssey.ts";
import { SLOTS, type BuildingKind, type Slot, type Tier } from "../data/city.ts";
import { buildBuilding, buildScaffold, house } from "./buildings.ts";
import { C, dispose, flicker, Model } from "./kit.ts";
import { boat, buildLife, MILLS, type Life } from "./life.ts";
import { Daylight, type Hour } from "./light.ts";
import { buildNature } from "./nature.ts";
import { buildFarIslands, buildSea, swell, type Sea } from "./sea.ts";
import { houseSpots, type Ground, type Spot } from "./settle.ts";
import { Petals } from "./petals.ts";
import { drawGod } from "./gods.ts";
import { RELIC_MODELS } from "./relics.ts";
import { Puffs, type Source } from "./puffs.ts";
import { STAGES, WONDER_SLOT } from "../data/wonder.ts";
import { buildWonder } from "./wonder.ts";
import { wind } from "./wind.ts";
import { buildStreets, buildTerrain, groundProbe } from "./terrain.ts";

export type Tiers = Record<BuildingKind, Tier>;

const MAX_HOUSES = 62;
/** Lanterns of the city, lit at night. */
const LAMPS: readonly (readonly [number, number, number])[] = [
  [0, 3.4, 1],
  [1, 7, -8],
  [-9.6, 13.5, -20],
  [11, 4, 5],
  [4, 3.5, 12],
];
/** Where a visitor drops anchor, and how far out at sea the ship is first seen. */
const ANCHORAGE = { x: -3.4, z: 18.8, out: 46 };
/** Shadows move slowly: redrawing them one frame in three is enough. */
const SHADOW_EVERY = 3;

/** The city in 3D: owns the renderer, the camera and the scene. Reads the state it is given, never changes it. */
export class CityView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 2, 1100);
  private readonly controls: MapControls;
  private readonly daylight: Daylight;
  private readonly sea: Sea;
  private readonly life: Life;
  private readonly ground: Ground;
  private readonly spots: Spot[];
  private readonly buildings = new Map<string, { look: string; root: THREE.Group }>();
  private plots = newGame(0).plots;
  private readonly hits: THREE.Mesh[] = [];
  private readonly ring: THREE.Mesh;
  private readonly petals = new Petals();
  private readonly puffs = new Puffs();
  private airs = "";
  private patron: { id: GodId; root: THREE.Group } | null = null;
  private wonder: { key: string; root: THREE.Group } | null = null;
  /** The visitor’s ship, with how far it is from its anchorage (0 to 1) and where it is heading. */
  private guest: { root: THREE.Group; hit: THREE.Mesh; away: number; leaving: boolean } | null = null;
  private relics: { key: string; root: THREE.Group } | null = null;
  private readonly canvas: HTMLCanvasElement;
  /** Sites of the older cities, for the map. */
  private readonly elders: readonly number[];
  private hour: Hour = "matin";
  /** Built on the first visit. */
  private archipelago: ArchipelagoView | null = null;
  private atSea = false;
  private readonly sharpest: number;
  private frames = 0;
  private slow = 0;
  private houses: THREE.Group | null = null;
  private houseCount = -1;
  private work: { id: string; root: THREE.Group } | null = null;
  /** Where the camera is gliding to, if it is. */
  private glide: THREE.Vector3 | null = null;
  /** What is left of the opening move, from 1 to 0. */
  private arrival = 0;
  /** Buildings that just changed, growing from the ground. */
  private readonly rising = new Map<THREE.Object3D, number>();

  constructor(canvas: HTMLCanvasElement, touch: boolean, elders: readonly number[]) {
    this.elders = elders;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.canvas = canvas;
    this.sharpest = Math.min(window.devicePixelRatio, touch ? 1.75 : 2);
    this.renderer.setPixelRatio(this.sharpest);
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    const terrain = buildTerrain();
    this.ground = groundProbe(terrain);
    this.spots = houseSpots(this.ground, MAX_HOUSES);
    this.sea = buildSea(heightAt);
    this.life = buildLife(this.ground);
    const taken = [...this.spots, ...MILLS.map((m) => ({ ...m, y: 0 }))];
    this.scene.add(
      terrain,
      buildStreets(this.ground),
      buildNature(this.ground, taken),
      this.sea.mesh,
      buildFarIslands(),
      this.life.group,
    );
    this.daylight = new Daylight(this.scene, touch ? 2048 : 4096, LAMPS);

    for (const slot of [...SLOTS, WONDER_SLOT]) {
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(slot.r, slot.r, 4.5, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(slot.x, slot.y + 2, slot.z);
      hit.userData.slot = slot;
      this.hits.push(hit);
      this.scene.add(hit);
    }
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.028, 6, 56).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }),
    );
    this.ring.visible = false;
    this.scene.add(this.petals.mesh, this.puffs.mesh);
    this.scene.add(this.ring);

    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.08,
      minDistance: 24,
      maxDistance: 150,
      minPolarAngle: 0.5,
      maxPolarAngle: 1.25,
      minAzimuthAngle: -1.1,
      maxAzimuthAngle: 1.1,
      zoomToCursor: true,
    });
    this.controls.addEventListener("start", () => {
      this.glide = null;
      this.arrival = 0;
    });
    this.resize();
    this.home();
  }

  /** Default framing: the bay in front, the acropolis at the back, whatever the screen shape. */
  home(): void {
    const tall = this.camera.aspect < 0.9;
    this.look(0, 1, tall ? -9 : -7.5, tall ? 112 : 90, 0.95);
  }

  /** Points the camera at the ground (x, z) from `distance`. */
  look(x: number, y: number, z: number, distance: number, polar = 0.98, azimuth = 0): void {
    this.controls.target.set(x, y, z);
    this.camera.position.setFromSphericalCoords(distance, polar, azimuth).add(this.controls.target);
    this.controls.update();
  }

  /** Glides to a slot, kept in the upper half of a tall screen where the panel does not cover it. */
  focus(slot: Slot): void {
    this.arrival = 0;
    const far = this.controls.getDistance();
    // Within the bounds of `frame`, or the glide would never arrive.
    this.glide = new THREE.Vector3(slot.x, slot.y, Math.min(36, slot.z + (this.camera.aspect < 0.9 ? far * 0.2 : 1)));
  }

  /** Ends the running transitions at once, for screenshots. */
  settle(): void {
    if (this.arrival) {
      this.arrival = 0;
      this.home();
    }
    this.daylight.snap();
    this.archipelago?.settle();
    // An update without damping drops the inertia left by the last gesture.
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    if (this.glide) {
      this.camera.position.add(this.glide).sub(this.controls.target);
      this.controls.target.copy(this.glide);
      this.glide = null;
    }
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.archipelago?.resize(w / h);
  }

  /** Switches between the city and the map of the islands. */
  sail(out: boolean): void {
    if (out === this.atSea) return;
    if (!this.archipelago) {
      this.archipelago = new ArchipelagoView(this.canvas, this.elders);
      this.archipelago.setHour(this.hour);
      this.archipelago.settle();
      this.archipelago.resize(this.camera.aspect);
    }
    this.atSea = out;
    this.controls.enabled = !out;
    this.archipelago.active = out;
    this.frames = 0;
  }

  focusIsland(place: Place | null): void {
    this.archipelago?.focus(place);
  }

  highlightIsland(place: Place | null): void {
    this.archipelago?.highlight(place);
  }

  setHour(hour: Hour): void {
    this.hour = hour;
    this.archipelago?.setHour(hour);
    this.daylight.set(hour);
  }

  /** Rebuilds only what differs from the last call. */
  setColonies(ids: readonly IslandId[]): void {
    this.archipelago?.setColonies(ids);
  }

  setCity(tiers: Tiers, plots: GameState["plots"], population: number, work: BuildingKind | null): void {
    this.plots = plots;
    const houses = Math.min(MAX_HOUSES, Math.round(population / 5));
    this.setWork(work);
    const first = this.buildings.size === 0;
    for (const slot of SLOTS) {
      const kind = kindOn(plots, slot);
      const tier = kind ? tiers[kind] : 0;
      const look = tier ? `${kind}${tier}` : "";
      const old = this.buildings.get(slot.id);
      if (old?.look === look) continue;
      if (old) this.drop(old.root);
      const root = buildBuilding(kind, tier, slot.r);
      root.position.set(slot.x, slot.y, slot.z);
      root.rotation.y = slot.turn;
      this.scene.add(root);
      this.buildings.set(slot.id, { look, root });
      if (!first) this.rising.set(root, 0);
    }
    if (houses !== this.houseCount) {
      if (this.houses) this.drop(this.houses);
      this.houses = buildHouses(this.ground, this.spots.slice(0, houses));
      this.houseCount = houses;
      this.scene.add(this.houses);
      this.life.setCrowd(8 + houses);
    }
    this.setAir(tiers, houses);
  }

  /** Smoke over one house in five and the tavern, the fountain, and dust where people build. */
  private setAir(tiers: Tiers, houses: number): void {
    const key = `${tiers.tavern}${tiers.market}${houses}${this.work?.id}`;
    if (key === this.airs) return;
    this.airs = key;
    const sources: Source[] = [];
    const site = this.slot(this.work?.id ?? null);
    if (site) sources.push({ x: site.x, y: site.y, z: site.z, kind: "dust" });
    const at = (id: string): Slot => SLOTS.find((s) => s.id === id)!;
    if (tiers.market) {
      const { x, y, z } = at("agora");
      for (let i = 0; i < 3; i++) sources.push({ x, y: y + 1.5, z, kind: "water" });
    }
    if (tiers.tavern) {
      const { x, y, z } = at("tavern");
      sources.push({ x: x - 0.2, y: y + 1.9, z: z - 1.6, kind: "smoke" });
    }
    for (const spot of this.spots.slice(0, houses).filter((_, i) => i % 5 === 1))
      sources.push({ x: spot.x, y: spot.y + 1.7, z: spot.z, kind: "smoke" });
    const { crater } = siteNow();
    if (crater)
      for (let i = 0; i < 4; i++)
        sources.push({ x: crater[0] + i * 0.8 - 1.2, y: crater[1], z: crater[2], kind: "smoke" });
    this.puffs.set(sources);
  }

  /** Statue of the god of the city, beside the temple. */
  setPatron(id: GodId | null): void {
    if ((this.patron?.id ?? null) === id) return;
    if (this.patron) this.drop(this.patron.root);
    this.patron = null;
    if (!id) return;
    const slot = SLOTS.find((s) => s.kind === "temple")!;
    const m = new Model(91);
    m.group({ at: [4.7, 0, 3.4], rot: [0, -0.2, 0] }, () => {
      m.box(2, 0.3, 2, C.marble);
      m.box(1.5, 0.8, 1.5, C.limeShade, [0, 0.3, 0]);
      m.group({ at: [0, 1.1, 0], scale: [1.25, 1.25, 1.25] }, () => drawGod(m, id));
    });
    const root = m.build();
    root.position.set(slot.x, slot.y, slot.z);
    root.rotation.y = slot.turn;
    this.scene.add(root);
    this.patron = { id, root };
    this.rising.set(root, 0);
  }

  /** The rock in the bay and the colossus on it. */
  setWonder(stage: number, work: boolean): void {
    const key = `${stage}${work}`;
    if (this.wonder?.key === key) return;
    const first = !this.wonder;
    if (this.wonder) this.drop(this.wonder.root);
    const root = buildWonder(stage, work);
    root.position.set(WONDER_SLOT.x, WONDER_SLOT.y, WONDER_SLOT.z);
    this.scene.add(root);
    this.wonder = { key, root };
    this.daylight.beaconLit = stage === STAGES.length;
    if (!first) this.rising.set(root, 0.5);
  }

  /** Petals over the colossus, all the way up. */
  celebrateWonder(): void {
    for (const y of [4, 8, 12]) this.petals.burst(WONDER_SLOT.x, y, WONDER_SLOT.z);
  }

  /** A ship under purple sails comes to anchor, or leaves. */
  setVisitor(here: boolean, first: boolean): void {
    if (this.guest) this.guest.leaving = !here;
    if (this.guest || !here) return;
    const root = boat(1.45, C.saffron, true, 23, C.grape);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 2;
    root.add(hit);
    this.scene.add(root);
    this.guest = { root, hit, away: first ? 0 : 1, leaving: false };
  }

  /** True when a screen point is on the visitor’s ship. */
  pickVisitor(px: number, py: number): boolean {
    if (!this.guest || this.guest.leaving) return false;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer(px, py), this.camera);
    return ray.intersectObject(this.guest.hit, false).length > 0;
  }

  /** Points the camera at the visitor’s ship. */
  focusVisitor(): void {
    this.arrival = 0;
    this.glide = new THREE.Vector3(ANCHORAGE.x, 0, ANCHORAGE.z - 3);
  }

  private sailGuest(t: number, dt: number): void {
    const guest = this.guest;
    if (!guest) return;
    guest.away = clamp(guest.away + (guest.leaving ? dt : -dt) / 6, 0, 1);
    if (guest.leaving && guest.away === 1) {
      this.scene.remove(guest.root);
      dispose(guest.root);
      this.guest = null;
      return;
    }
    // Eases into the anchorage, and gathers speed on the way out.
    const far = guest.away ** 2 * ANCHORAGE.out;
    const x = ANCHORAGE.x - far * 0.45;
    const z = ANCHORAGE.z + far;
    guest.root.position.set(x, swell(x, z, t), z);
    guest.root.rotation.set(Math.sin(t * 0.8) * 0.03, guest.leaving ? 2.7 + guest.away : 0.5 - guest.away * 0.2, 0);
  }

  /** The relics on show, on pedestals along the front of the square. */
  setRelics(ids: readonly RelicId[]): void {
    const key = ids.join();
    if ((this.relics?.key ?? "") === key) return;
    if (this.relics) this.drop(this.relics.root);
    this.relics = null;
    if (!ids.length) return;
    const square = SLOTS.find((s) => s.id === "agora")!;
    const m = new Model(90);
    for (const [i, id] of ids.entries()) {
      const a = [-0.62, 0.62, 0][i];
      m.group({ at: [Math.sin(a) * 4.3, 0.1, Math.cos(a) * 4.3], rot: [0, a * 0.5, 0] }, () => {
        m.box(0.8, 0.22, 0.8, C.marble);
        m.box(0.58, 0.85, 0.58, C.marble, [0, 0.22, 0]);
        m.box(0.7, 0.1, 0.7, C.aegean, [0, 1.07, 0]);
        m.group({ at: [0, 1.17, 0], scale: [0.5, 0.5, 0.5] }, () => RELIC_MODELS[id](m));
      });
    }
    const root = m.build();
    root.position.set(square.x, square.y, square.z);
    this.scene.add(root);
    this.relics = { key, root };
    this.rising.set(root, 0);
  }

  /** The pirates' ship shows on the map while a raid is on its way. */
  setRaid(at: number): void {
    if (this.archipelago) this.archipelago.raidAt = at;
  }

  /** First sight of the city: the camera comes down from the open sea. */
  arrive(): void {
    this.arrival = 1;
  }

  /** Scaffolding around the building being worked on. */
  private setWork(kind: BuildingKind | null): void {
    const slot = kind && slotOf(this.plots, kind);
    if (this.work?.id === slot?.id) return;
    if (this.work) this.drop(this.work.root);
    this.work = null;
    this.life.setSite(slot ?? null);
    if (!slot) return;
    const root = buildScaffold(slot.r);
    root.position.set(slot.x, slot.y, slot.z);
    root.rotation.y = slot.turn;
    this.scene.add(root);
    this.work = { id: slot.id, root };
  }

  /** A building just gained a level: it hops, under a shower of petals. */
  celebrate(kind: BuildingKind): void {
    const slot = slotOf(this.plots, kind);
    const root = slot && this.buildings.get(slot.id)?.root;
    if (root && !this.rising.has(root)) this.rising.set(root, 0.6);
    if (slot) this.petals.burst(slot.x, slot.y + 3, slot.z);
  }

  private drop(root: THREE.Group): void {
    this.scene.remove(root);
    this.rising.delete(root);
    dispose(root);
  }

  /** Island under a screen point, or null. */
  pickIsland(px: number, py: number): Place | null {
    return this.archipelago?.pick(new THREE.Raycaster(), pointer(px, py)) ?? null;
  }

  /** Screen position of an island's name, in CSS pixels. */
  islandAnchor(place: Place): { x: number; y: number } {
    return onScreen(this.archipelago?.anchor(place) ?? new THREE.Vector3());
  }

  /** Slot under a screen point, or null. */
  pick(px: number, py: number): Slot | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer(px, py), this.camera);
    const hit = ray.intersectObjects(this.hits, false)[0];
    return hit ? (hit.object.userData.slot as Slot) : null;
  }

  slot(id: string | null): Slot | null {
    return id === WONDER_SLOT.id ? WONDER_SLOT : (SLOTS.find((s) => s.id === id) ?? null);
  }

  highlight(slot: Slot | null): void {
    this.ring.visible = slot !== null;
    if (!slot) return;
    this.ring.position.set(slot.x, slot.y + 0.12, slot.z);
    this.ring.scale.set(slot.r, 1.6, slot.r);
  }

  /** Screen position of the label above a slot, in CSS pixels. */
  anchor(slot: Slot, lift = 4.6): { x: number; y: number } {
    return onScreen(new THREE.Vector3(slot.x, slot.y + lift, slot.z).project(this.camera));
  }

  /** Gives up some sharpness when the machine cannot follow, and says no more about it. */
  private adapt(dt: number): void {
    // Long pauses are a sleeping tab or a scene being built, not a slow machine.
    if (dt < 0.09) this.slow += dt > 0.024 ? 1 : -1;
    this.slow = clamp(this.slow, 0, 50);
    const ratio = this.renderer.getPixelRatio();
    if (this.slow < 50 || ratio <= this.sharpest * 0.6) return;
    this.slow = 0;
    this.renderer.setPixelRatio(Math.max(this.sharpest * 0.6, ratio - this.sharpest * 0.15));
  }

  /** Draws a frame; `t` and `dt` in seconds, `now` in game time. */
  frame(t: number, dt: number, voyages: readonly Route[], now: number): void {
    this.adapt(dt);
    wind.time.value = t;
    flicker(t);
    if (this.frames++ % SHADOW_EVERY === 0) this.renderer.shadowMap.needsUpdate = true;
    if (this.atSea) {
      this.archipelago!.frame(this.renderer, voyages, now, t, dt);
      return;
    }
    this.sea.time.value = t;
    this.life.update(t);
    this.puffs.update(t);
    this.sailGuest(t, dt);
    if (this.arrival) {
      this.arrival = Math.max(0, this.arrival - dt / 2.6);
      const k = this.arrival ** 3;
      const tall = this.camera.aspect < 0.9;
      this.look(0, 1, (tall ? -9 : -7.5) + k * 10, (tall ? 112 : 90) + k * 36, 0.95 + k * 0.2, k * -0.5);
    }
    this.daylight.update(dt);
    this.petals.update(dt);
    for (const [root, age] of this.rising) {
      const k = clamp(age + dt / 0.55, 0, 1);
      // Small overshoot, like a piece set down on the model.
      root.scale.y = k === 1 ? 1 : 1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.12;
      if (k === 1) this.rising.delete(root);
      else this.rising.set(root, k);
    }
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

    target.set(clamp(target.x, -40, 40), clamp(target.y, 0, 12), clamp(target.z, -40, 36));
    this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  get stats(): { calls: number; triangles: number } {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }
}

const pointer = (px: number, py: number): THREE.Vector2 =>
  new THREE.Vector2((px / window.innerWidth) * 2 - 1, 1 - (py / window.innerHeight) * 2);
const onScreen = (p: THREE.Vector3): { x: number; y: number } => ({
  x: ((p.x + 1) / 2) * window.innerWidth,
  y: ((1 - p.y) / 2) * window.innerHeight,
});

function buildHouses(ground: Ground, spots: Spot[]): THREE.Group {
  const m = new Model(60);
  for (const [i, s] of spots.entries()) {
    const w = 1.75 + m.rng() * 0.7;
    const d = 1.55 + m.rng() * 0.45;
    const low = Math.min(...[-1, 1].flatMap((a) => [-1, 1].map((b) => ground(s.x + a, s.z + b))));
    const top = Math.max(low + 0.15, s.y + 0.1);
    m.group({ at: [s.x, top, s.z], rot: [0, s.turn, 0] }, () => {
      m.box(w + 0.35, top - low + 0.6, d + 0.45, C.stone, [0, low - top - 0.6, 0]);
      house(m, w, d, 1.25 + m.rng() * 0.3, i % 3 === 0 ? 2 : 1, i % 5 < 2);
    });
  }
  return m.build();
}
