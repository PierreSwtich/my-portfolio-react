import { SIMPLEX_3D } from "./common";

/** 64×64 float texture of four slowly drifting noise fields, re-rendered every frame. */
export const NOISE_FRAG = /* glsl */ `
uniform float uTime; uniform float uScreenAspectRatio;
varying vec2 vUv;
${SIMPLEX_3D}
void main(){
  float t = uTime * 0.1;
  vec2 aspUv = vUv * vec2(uScreenAspectRatio, 1.0) - 0.5;
  vec2 nuv = aspUv * 0.5;
  float n1 = snoise(vec3(nuv + 1234.0, t));
  float n2 = snoise(vec3(nuv + 5678.0, t + 10.0));
  vec2 uv = aspUv * 0.6 + vec2(n1, n2) * 0.7;
  vec4 col = vec4(0.0);
  col.x = snoise(vec3(uv + 1.0, t));
  col.y = snoise(vec3(uv + 2.0, t + 1.0));
  col.z = snoise(vec3(uv + 3.0, t + 2.0));
  col.w = snoise(vec3(aspUv + snoise(vec3(nuv + 1234.0, 0.0)), t * 0.05 + 3.0));
  gl_FragColor = col * 0.5 + 0.5;
}
`;
