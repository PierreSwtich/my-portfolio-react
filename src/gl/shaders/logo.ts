import { CONSTANTS } from "./common";

/**
 * Shared vertex shader for the glass A, its outline and its side screen. `uVisionRotate` and
 * `uServiceRotate` turn the letter as the light sections arrive; `uServiceRotate` also mixes
 * the projected position toward a screen-aligned quad so the A becomes a flat display.
 */
export const LOGO_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
uniform float uVisionRotate; uniform float uServiceIn; uniform float uServiceRotate; uniform float uScreenAspectRatio;
${CONSTANTS}
void main(){
  vec3 pos = position;
  vec3 nml = normal;
  pos.xz *= rotate2d((uVisionRotate * 0.15 + uServiceRotate * 0.5) * HPI);
  pos.yz *= rotate2d(uVisionRotate * -0.1 - uServiceRotate * 0.2);
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  vec4 orthoPos = projectionMatrix * mvPosition;
  orthoPos.xyz /= orthoPos.w;
  orthoPos.w = 1.0;
  vec3 scPos = position;
  #ifdef IS_OUTLINE
  scPos -= nml * 0.001 * smoothstep(0.0, 0.2, uServiceIn);
  #endif
  scPos.xz *= rotate2d(HPI);
  vec4 screenPos = vec4(scPos.x * (7.0 + (1.0 / uScreenAspectRatio) * 1.2), scPos.y * (1.7 + uScreenAspectRatio * 0.7) - 0.08, orthoPos.z, 1.0);
  gl_Position = mix(orthoPos, screenPos, uServiceRotate);
  vUv = uv;
  vNormal = normalMatrix * nml;
  vViewPos = -mvPosition.xyz;
}
`;

/**
 * Glass: screen-space refraction of whatever was rendered behind the letter (uTrnsTex), with
 * jittered samples and RGB split, roughness from the noise texture, GGX highlight, fresnel
 * reflection of the environment cube.
 */
export const LOGO_FRAG = /* glsl */ `
uniform sampler2D uTrnsTex; uniform sampler2D uNoiseTex; uniform samplerCube uEnvMap;
uniform vec2 uScreenResolution; uniform float uRoughness; uniform float uNoiseScale; uniform vec3 uMaterialColor;
varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
${CONSTANTS}
#define SAMPLES 8
float ggx(float dNH, float roughness){
  float a2 = roughness * roughness; a2 = a2 * a2;
  float d2 = dNH * dNH;
  if (d2 <= 0.0) return 0.0;
  return a2 / (PI * pow(d2 * (a2 - 1.0) + 1.0, 2.0));
}
float fresnel(float d){ float f0 = 0.1; return f0 + (1.0 - f0) * pow(1.0 - d, 5.0); }
void main(){
  vec3 c = vec3(0.0);
  vec2 trnsUv = gl_FragCoord.xy / uScreenResolution;
  vec4 noise = texture2D(uNoiseTex, vUv * uNoiseScale);
  vec4 noise2 = texture2D(uNoiseTex, vUv + (noise.xy - 0.5) * 2.0);
  float roughness = smoothstep(0.3, 0.8, noise2.y) * uRoughness;
  vec3 normal = normalize(vNormal);
  float refractPower = 0.1;
  vec2 refractNormal = normal.xy * (1.0 - normal.z * 0.7);
  vec3 refractCol = vec3(0.0);
  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    float slide = 0.005 + random(trnsUv + fi * 0.2) * 0.007;
    vec2 roughDir = vec2(random(trnsUv + fi * 0.1) - 0.5, random(trnsUv + fi * 0.2) - 0.5) * roughness * 0.3;
    vec2 uvR = roughDir + trnsUv - refractNormal * (refractPower + slide * 1.0);
    vec2 uvG = roughDir + trnsUv - refractNormal * (refractPower + slide * 2.0);
    vec2 uvB = roughDir + trnsUv - refractNormal * (refractPower + slide * 4.0);
    refractCol += vec3(texture2D(uTrnsTex, uvR).x, texture2D(uTrnsTex, uvG).y, texture2D(uTrnsTex, uvB).z) * 0.9;
  }
  refractCol /= float(SAMPLES);
  c += refractCol;
  vec3 viewDir = normalize(vViewPos);
  vec3 L = normalize(vec3(-1.0, 0.8, -1.0));
  vec3 H = normalize(viewDir + L);
  c += ggx(dot(normal, H), 0.003 + roughness * 0.4);
  float F = fresnel(dot(viewDir, normal));
  c += mix(c, textureCube(uEnvMap, reflect(viewDir, normal)).rgb * 1.6, F * 0.9) * (1.0 - F);
  c *= 1.2;
  c *= uMaterialColor;
  gl_FragColor = vec4(c, 1.0);
}
`;

/** The outline rendered in the light sections: an invisible depth base plus white lines. */
export const LOGO_OUTLINE_FRAG = /* glsl */ `
uniform float uOutlineAlpha;
void main(){
  #ifdef IS_BASE
  gl_FragColor = vec4(0.84, 0.86, 0.86, 0.0);
  #endif
  #ifdef IS_OUTLINE
  gl_FragColor = vec4(vec3(1.0), uOutlineAlpha);
  #endif
}
`;

/** The iridescent side screen that appears on the long face of the A in the vision section. */
export const LOGO_SCREEN_FRAG = /* glsl */ `
uniform sampler2D uSceneTex; uniform sampler2D uNoiseTex; uniform vec2 uScreenResolution;
uniform float uServiceIn; uniform float uScreenNoiseScale; uniform float uVisionRotate;
varying vec2 vUv;
${CONSTANTS}
vec2 lens(vec2 r, float a){ return r * (1.0 - a * dot(r, r)); }
void main(){
  vec2 geoUV = vUv;
  geoUV.x = (geoUV.x - 0.5) * 0.15 + 0.5;
  vec2 screenUv = gl_FragCoord.xy / uScreenResolution;
  vec2 uv = mix(geoUV, screenUv, pow(uServiceIn, 0.2));
  vec4 n1 = texture2D(uNoiseTex, geoUV * uScreenNoiseScale);
  vec4 n2 = texture2D(uNoiseTex, geoUV * 0.3 * uScreenNoiseScale + n1.xy * (2.3 + random(screenUv) * 0.2));
  vec3 effectCol = n2.xyz;
  vec3 sceneCol = vec3(0.0);
  float inv = 1.0 - uServiceIn;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) / 5.0;
    vec2 d = uv + (n2.xy - 0.5) * inv;
    float power = inv * 5.0 + fi * 0.2 * inv;
    sceneCol.x += texture2D(uSceneTex, lens(d - 0.5, 1.0 * power) + 0.5).x;
    sceneCol.y += texture2D(uSceneTex, lens(d - 0.5, 1.05 * power) + 0.5).y;
    sceneCol.z += texture2D(uSceneTex, lens(d - 0.5, 1.1 * power) + 0.5).z;
  }
  sceneCol /= 5.0;
  sceneCol *= 1.0 + inv * 3.0;
  sceneCol *= mix(0.5 + effectCol, vec3(1.0), uServiceIn);
  // the colour field hands over to the scene late and unevenly: hold the hues past the midpoint
  float w = smoothstep(0.0, smoothstep(0.0, 1.0, n2.z), -n2.y - 0.25 + uServiceIn * 1.7);
  vec3 outCol = mix(effectCol, sceneCol, w);
  gl_FragColor = vec4(outCol, smoothstep(0.0, 0.1, uVisionRotate));
}
`;
