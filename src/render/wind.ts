import type * as THREE from "three";

/** Shared by every material that the wind or the clouds touch. */
export const wind = { time: { value: 0 }, clouds: { value: 1 } };

/** Shade of the drifting clouds at a point of the ground, 0 to 1. */
export const CLOUDS = `
float cloudAt(vec2 p, float t) {
  float c = sin(p.x * 0.075 - t * 0.1) + sin(p.y * 0.095 + p.x * 0.03 - t * 0.06) + sin((p.x + p.y) * 0.05 - t * 0.08 + 2.0);
  return smoothstep(0.5, 1.3, c);
}`;

/** Trees bend from the foot, each at its own moment. */
const SWAY = `
  float foot = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.2;
  float bend = transformed.y * transformed.y * 0.024;
  transformed.x += bend * (sin(uTime * 1.5 + foot) + 0.4 * sin(uTime * 3.7 + foot * 3.0));
  transformed.z += bend * 0.5 * sin(uTime * 1.9 + foot * 1.7);`;
/** Flags ripple along their length. */
const RIPPLE = `
  float ripple = sin(uTime * 5.0 - (position.x + position.z) * 4.0) * 0.14;
  transformed.x += ripple;
  transformed.y += ripple * 0.3;`;

/** Cloud shadows on a material, and movement for leaves or cloth. */
export function weather<M extends THREE.Material>(material: M, moves: "still" | "sway" | "ripple" = "still"): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: wind.time, uClouds: wind.clouds });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec2 vGround;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${moves === "sway" ? SWAY : moves === "ripple" ? RIPPLE : ""}
        vec4 groundPoint = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          groundPoint = instanceMatrix * groundPoint;
        #endif
        vGround = (modelMatrix * groundPoint).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uTime;\nuniform float uClouds;\nvarying vec2 vGround;\n${CLOUDS}`,
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.34 * uClouds * cloudAt(vGround, uTime);",
      );
  };
  material.customProgramCacheKey = () => `weather-${moves}`;
  return material;
}
