import * as THREE from "three";
import { WONDER_SLOT } from "../data/wonder.ts";
import { setGlow } from "./kit.ts";

export type Hour = "matin" | "midi" | "couchant" | "nuit";

interface Mood {
  sun: [number, number, number];
  sunColor: number;
  sunPower: number;
  sky: number;
  ground: number;
  fill: number;
  zenith: number;
  horizon: number;
  fog: [number, number];
  night: number;
}

/** The four lights of the day (docs/direction-artistique.md). */
const MOODS: Record<Hour, Mood> = {
  matin: {
    sun: [46, 34, 30],
    sunColor: 0xffdfb8,
    sunPower: 3.1,
    sky: 0xcfe4f5,
    ground: 0xd9c39c,
    fill: 1.25,
    zenith: 0x5fa6d8,
    horizon: 0xf6e3cb,
    fog: [110, 330],
    night: 0,
  },
  midi: {
    sun: [-26, 62, 34],
    sunColor: 0xfff4dc,
    sunPower: 2.9,
    sky: 0xc4e3fa,
    ground: 0xdcc79c,
    fill: 1.35,
    zenith: 0x3d93d6,
    horizon: 0xcfe8f2,
    fog: [130, 380],
    night: 0,
  },
  couchant: {
    sun: [-56, 19, 22],
    sunColor: 0xff9a55,
    sunPower: 3.6,
    sky: 0xb7a4cf,
    ground: 0xc78e6a,
    fill: 1.05,
    zenith: 0x5b6fa8,
    horizon: 0xffb783,
    fog: [100, 310],
    night: 0.75,
  },
  nuit: {
    sun: [30, 46, 26],
    sunColor: 0x9db9f0,
    sunPower: 0.62,
    sky: 0x4a6296,
    ground: 0x38405c,
    fill: 0.42,
    zenith: 0x0a1430,
    horizon: 0x2b426d,
    fog: [90, 300],
    night: 1,
  },
};

export class Daylight {
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.HemisphereLight();
  private readonly fog = new THREE.Fog(0xffffff, 100, 300);
  private readonly lamps: THREE.PointLight[] = [];
  /** Fire of the colossus, dark until it is finished. */
  private readonly beacon = new THREE.PointLight(0xffa24d, 0, 34, 1.5);
  beaconLit = false;
  private readonly zenith = { value: new THREE.Color() };
  private readonly horizon = { value: new THREE.Color() };
  private target: Mood = MOODS.matin;
  private night = 0;

  constructor(scene: THREE.Scene, shadowSize: number, lamps: readonly (readonly [number, number, number])[]) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    Object.assign(this.sun.shadow.camera, { left: -56, right: 56, top: 48, bottom: -48, near: 1, far: 190 });
    this.sun.target.position.set(0, 0, -14);
    scene.add(this.sun, this.sun.target, this.fill, sky(this.zenith, this.horizon));
    scene.fog = this.fog;
    this.beacon.position.set(WONDER_SLOT.x + 1, 9.5, WONDER_SLOT.z + 7);
    scene.add(this.beacon);
    for (const [x, y, z] of lamps) {
      const lamp = new THREE.PointLight(0xffa24d, 0, 15, 1.6);
      lamp.position.set(x, y, z);
      this.lamps.push(lamp);
      scene.add(lamp);
    }
    this.blend(1);
  }

  set(hour: Hour): void {
    this.target = MOODS[hour];
  }

  /** Jumps to the chosen light. */
  snap(): void {
    this.blend(1);
  }

  /** Eases towards the chosen light; `dt` in seconds. */
  update(dt: number): void {
    this.blend(1 - Math.exp(-dt * 2.2));
  }

  private blend(k: number): void {
    const m = this.target;
    this.sun.position.lerp(V.set(m.sun[0], m.sun[1], m.sun[2] - 14), k);
    this.sun.color.lerp(K.set(m.sunColor), k);
    this.sun.intensity += (m.sunPower - this.sun.intensity) * k;
    this.fill.color.lerp(K.set(m.sky), k);
    this.fill.groundColor.lerp(K.set(m.ground), k);
    this.fill.intensity += (m.fill - this.fill.intensity) * k;
    this.zenith.value.lerp(K.set(m.zenith), k);
    this.horizon.value.lerp(K.set(m.horizon), k);
    this.fog.color.copy(this.horizon.value);
    this.fog.near += (m.fog[0] - this.fog.near) * k;
    this.fog.far += (m.fog[1] - this.fog.far) * k;
    this.night += (m.night - this.night) * k;
    setGlow(this.night);
    for (const lamp of this.lamps) lamp.intensity = this.night * 22;
    this.beacon.intensity = this.beaconLit ? this.night * 160 : 0;
  }
}

const V = new THREE.Vector3();
const K = new THREE.Color();

function sky(zenith: { value: THREE.Color }, horizon: { value: THREE.Color }): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { zenith, horizon },
    vertexShader:
      "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 zenith; uniform vec3 horizon; varying vec3 vDir;
      void main() {
        float h = normalize(vDir).y;
        gl_FragColor = vec4(mix(horizon, zenith, smoothstep(0.0, 0.42, h)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), material);
  mesh.frustumCulled = false;
  return mesh;
}
