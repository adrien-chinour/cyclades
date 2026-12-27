import * as THREE from "three";
import { mulberry32 } from "../core/rng.ts";
import { CLOUDS } from "./wind.ts";

export interface Sea {
  mesh: THREE.Mesh;
  time: { value: number };
}

/** Same waves on the processor, to float the boats. */
export const swell = (x: number, z: number, t: number): number =>
  Math.sin(x * 0.55 + t * 0.9) * 0.05 + Math.sin(z * 0.7 - t * 0.7 + x * 0.2) * 0.05;

/** Faceted sea: fine around the island, stretched to the horizon, coloured by the depth below. */
export function buildSea(heightAt: (x: number, z: number) => number): Sea {
  const n = 170;
  const rng = mulberry32(3);
  const reach = (u: number): number => u * 74 + Math.sign(u) * Math.max(0, Math.abs(u) - 0.72) ** 2 * 5200;
  const pos: number[] = [];
  const depth: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = reach(((i + (rng() - 0.5) * 0.6) / n) * 2 - 1);
      const z = reach(((j + (rng() - 0.5) * 0.6) / n) * 2 - 1) - 8;
      pos.push(x, 0, z);
      depth.push(Math.max(-1, -heightAt(x, z)));
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1));
  g.setIndex(index);
  g.computeVertexNormals();

  const time = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    flatShading: true,
    roughness: 0.32,
    metalness: 0,
    transparent: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aDepth;\nuniform float uTime;\nvarying float vDepth;\nvarying vec2 vSea;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vDepth = aDepth;
        vSea = position.xz;
        // The far mesh is too stretched to carry waves.
        float calm = 1.0 - smoothstep(48.0, 72.0, length(position.xz + vec2(0.0, 8.0)));
        transformed.y += calm * (sin(position.x * 0.55 + uTime * 0.9) * 0.05 + sin(position.z * 0.7 - uTime * 0.7 + position.x * 0.2) * 0.05);
        transformed.y += calm * sin(position.x * 1.7 - position.z * 1.3 + uTime * 1.6) * 0.035 * smoothstep(0.0, 1.5, aDepth);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uTime;\nvarying float vDepth;\nvarying vec2 vSea;\n${CLOUDS}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 shallow = vec3(0.13, 0.62, 0.62);
        vec3 lagoon = vec3(0.025, 0.33, 0.47);
        vec3 deep = vec3(0.008, 0.115, 0.27);
        vec3 water = mix(shallow, lagoon, smoothstep(0.1, 1.9, vDepth));
        water = mix(water, deep, smoothstep(1.6, 5.0, vDepth));
        float ragged = sin(vSea.x * 1.9 + uTime * 0.4) * 0.05 + sin(vSea.y * 2.3 - uTime * 0.3) * 0.05;
        float d = vDepth + ragged;
        float foam = 1.0 - smoothstep(0.1, 0.2, d);
        float ring = fract(d * 1.35 + uTime * 0.11);
        foam = max(foam, smoothstep(0.86, 0.95, ring) * (1.0 - smoothstep(0.45, 1.25, d)) * 0.65);
        diffuseColor.rgb = mix(water, vec3(0.95), foam);
        // The far sea keeps its even colour.
        diffuseColor.rgb *= 1.0 - 0.28 * cloudAt(vSea, uTime) * (1.0 - smoothstep(60.0, 110.0, length(vSea)));
        diffuseColor.a = mix(mix(0.62, 0.97, smoothstep(0.1, 2.2, vDepth)), 0.95, foam);`,
      );
  };
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return { mesh, time };
}

/** Neighbouring islands, pale shapes in the haze. */
export function buildFarIslands(): THREE.Group {
  const rng = mulberry32(9);
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0xa79f86, flatShading: true, roughness: 1 });
  for (const [x, z, r, h] of [
    [-150, -170, 46, 26],
    [-85, -230, 34, 16],
    [120, -210, 52, 34],
    [215, -90, 40, 20],
    [-230, -40, 44, 24],
    [190, 90, 30, 13],
  ]) {
    const g = new THREE.ConeGeometry(1, 1, 11, 4);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.5;
      const k = 0.8 + 0.4 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + x) * (1 - y);
      p.setXYZ(i, p.getX(i) * k, (y ** 0.8 - 0.04) * (0.88 + rng() * 0.24), p.getZ(i) * k);
    }
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(x, 0, z);
    mesh.scale.set(r, h, r * 0.7);
    group.add(mesh);
  }
  return group;
}
