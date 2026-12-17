import { CONSTANTS } from "./common";

export const COPY_FRAG = /* glsl */ `
uniform sampler2D uBackBuffer; varying vec2 vUv;
void main(){ gl_FragColor = texture2D(uBackBuffer, vUv); }
`;

/**
 * Mixes the dark main render with the light "paper" render by scroll progress: a horizontal
 * edge that sweeps up the screen, bowed by the wipe's own velocity, with fluid-displaced uvs.
 */
export const MIXER_FRAG = /* glsl */ `
uniform sampler2D uMainTex; uniform sampler2D uLightTex; uniform sampler2D uServiceTex;
uniform sampler2D uFluidsTex; uniform vec2 uResolution; uniform float uSPWeight;
uniform float uVisibleLight; uniform float uVisibleLightBlur; uniform float uVisibleService; uniform float uVisibleServiceBlur;
varying vec2 vUv;
${CONSTANTS}
void main(){
  vec2 uv = vUv;
  vec2 cuv = uv - 0.5;
  float len = length(cuv);
  vec4 fluids = texture2D(uFluidsTex, uv);
  float fl = length(fluids.xy);
  vec3 main = texture2D(uMainTex, uv + fluids.xy * 0.01).rgb;
  main *= smoothstep(1.2, 0.0, len);
  main *= 1.0 + fl * 0.8;
  vec3 light = texture2D(uLightTex, uv - fluids.xy * 0.01).rgb;
  float range = 1.0 / uResolution.y + abs(uVisibleLightBlur) * 0.2;
  float bow = -cos((uv.x - 0.5) * PI) * uVisibleLightBlur * (1.0 - uSPWeight * 0.8);
  float sel = uVisibleLightBlur > 0.0
    ? smoothstep(0.0, range, -uv.y + uVisibleLight * (1.0 + range) + bow)
    : smoothstep(0.0, range, -uv.y + uVisibleLight + bow);
  light *= 1.0 + fl * 0.1;
  light *= smoothstep(1.5, 0.3, len);
  vec3 o = mix(main, light, sel);
  vec3 service = texture2D(uServiceTex, uv + fluids.xy * 0.01).rgb;
  service *= 1.0 + fl * 0.8;
  service *= smoothstep(1.5, 0.3, len);
  o = mix(o, service, step(0.9999, uVisibleService));
  gl_FragColor = vec4(o, 1.0);
}
`;

export const BLOOM_BRIGHT_FRAG = /* glsl */ `
uniform sampler2D uBackBuffer; uniform float threshold; varying vec2 vUv;
void main(){
  vec4 c = texture2D(uBackBuffer, vUv);
  vec3 f = max(vec3(0.0), c.rgb - threshold);
  gl_FragColor = vec4(c.rgb * f, 1.0);
}
`;

export const BLOOM_BLUR_FRAG = /* glsl */ `
uniform sampler2D uBloomBackBuffer; uniform vec2 uResolutionInv; uniform bool uIsVertical;
uniform float uWeights[GAUSS_WEIGHTS];
varying vec2 vUv;
void main(){
  vec2 dir = uIsVertical ? vec2(0.0, uResolutionInv.y) : vec2(uResolutionInv.x, 0.0);
  vec3 c = texture2D(uBloomBackBuffer, vUv).rgb * uWeights[0];
  for (int i = 1; i < GAUSS_WEIGHTS; i++) {
    float o = float(i) * 2.0 - 0.5;
    c += texture2D(uBloomBackBuffer, vUv + dir * o).rgb * uWeights[i];
    c += texture2D(uBloomBackBuffer, vUv - dir * o).rgb * uWeights[i];
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

export const COMPOSITE_FRAG = /* glsl */ `
uniform sampler2D uBackBuffer; uniform sampler2D uBloom0; uniform sampler2D uBloom1; uniform sampler2D uBloom2;
uniform sampler2D uFluidsTex; uniform float uBrightness;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec4 fluids = texture2D(uFluidsTex, uv);
  uv -= fluids.xy * 0.001;
  vec3 col = texture2D(uBackBuffer, uv).rgb;
  col += texture2D(uBloom0, uv).rgb * 0.5 * 0.15;
  col += texture2D(uBloom1, uv).rgb * 1.0 * 0.15;
  col += texture2D(uBloom2, uv).rgb * 1.5 * 0.15;
  col *= 1.3 * uBrightness;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * The last pass: lays the works ring (rendered with alpha) over the scene, and while loading
 * runs the reveal: a radial mask grows from the centre, the scene zooms from half size, the
 * edge bends, and the blueprint texture fades.
 */
export const FINAL_FRAG = /* glsl */ `
uniform sampler2D uBackBuffer; uniform sampler2D uThumbTex; uniform sampler2D uLoadingTex;
uniform float uLoaded; uniform float uScreenAspectRatio; uniform float uTransition;
varying vec2 vUv;
${CONSTANTS}
void main(){
  vec2 uv = vUv;
  vec4 col = vec4(0.0, 0.0, 0.0, 1.0);
  if (uLoaded < 0.999) {
    vec2 cuv = uv - 0.5;
    if (uScreenAspectRatio > 1.0) cuv.y /= uScreenAspectRatio; else cuv.x *= uScreenAspectRatio;
    float r = smoothstep(0.0, 0.2 + uLoaded * 0.7, -length(cuv) + uLoaded * 1.4);
    vec2 n = length(cuv) > 0.0001 ? normalize(cuv) : vec2(0.0);
    vec2 sceneUv = (uv - 0.5) * (0.5 + uLoaded * 0.5) + 0.5;
    sceneUv -= sin(r * PI) * n * 0.1;
    vec2 luv = uv - sin(r * PI) * n * 0.1;
    vec4 back = texture2D(uBackBuffer, sceneUv);
    vec4 thumb = texture2D(uThumbTex, sceneUv);
    col = back;
    col.rgb = mix(col.rgb, thumb.rgb, thumb.a * (1.0 - uTransition));
    vec2 loadingUv = luv - 0.5;
    float mask = 1.0;
    if (uScreenAspectRatio > 1.0) { loadingUv.y /= uScreenAspectRatio; loadingUv /= 0.8; mask = smoothstep(0.5, 0.4, abs(loadingUv.x)); }
    else { loadingUv.x *= uScreenAspectRatio; }
    loadingUv += 0.5;
    vec3 loading = texture2D(uLoadingTex, loadingUv).rgb * mask;
    col.rgb = mix(loading, col.rgb, smoothstep(0.0, 0.5, r));
  } else {
    vec4 back = texture2D(uBackBuffer, uv);
    vec4 thumb = texture2D(uThumbTex, uv);
    col = back;
    col.rgb = mix(col.rgb, thumb.rgb, thumb.a * (1.0 - uTransition));
  }
  gl_FragColor = vec4(col.rgb, 1.0);
}
`;
