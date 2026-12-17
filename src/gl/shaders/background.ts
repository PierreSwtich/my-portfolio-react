import { CONSTANTS, EASINGS_GLSL } from "./common";

/**
 * Grid lines and instanced plus-marks on a half cylinder (IS_ROUND) or a flat plane (IS_FLAT).
 * The cylinder is what makes the hero read as a curved screen behind the letter.
 */
export const GRID_VERT = /* glsl */ `
varying vec2 vUv;
uniform vec3 uScale; uniform float uScroll;
${CONSTANTS}
#ifdef IS_CROSS
attribute vec2 instanceId;
#endif
void main(){
  vec2 localPos = position.xy;
  #ifdef IS_CROSS
  vec2 loopPos = instanceId;
  loopPos.y = mod(loopPos.y + uScroll * 0.1, 1.0);
  localPos = loopPos - 0.5;
  #endif
  float theta = localPos.x * PI;
  vec3 rounded = vec3(0.0);
  #ifdef IS_ROUND
  rounded = vec3(sin(theta) * 0.5 * uScale.x, localPos.y * uScale.y * 1.5, -cos(theta) * uScale.x * 0.5);
  #endif
  #ifdef IS_FLAT
  rounded = vec3(localPos.x * uScale.x, localPos.y * uScale.y, 0.0);
  #endif
  vec3 pos = vec3(0.0);
  #ifdef IS_GRID
  pos = rounded;
  #endif
  #ifdef IS_CROSS
  pos = position * 0.15;
  #ifdef IS_ROUND
  pos.xz *= rotate2d(-theta);
  #endif
  pos += rounded;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  vUv = uv;
}
`;

export const GRID_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec2 uGrid; uniform float uScroll; uniform sampler2D uFluidsTex;
void main(){
  vec2 gridUv = vUv * uGrid;
  gridUv.y -= uScroll * 1.5;
  float threshold = 0.46;
  #ifdef IS_THIN
  threshold = 0.44;
  #endif
  float line = smoothstep(threshold, 0.5, abs(fract(gridUv.x) - 0.5));
  line = max(line, smoothstep(threshold, 0.5, abs(fract(gridUv.y) - 0.5)));
  #ifdef IS_DARK
  gl_FragColor = vec4(vec3(0.0), 0.1);
  #else
  vec4 fluids = texture2D(uFluidsTex, vUv);
  vec3 col = vec3(1.0);
  col.xy -= fluids.xy * 0.005;
  gl_FragColor = vec4(col, 0.5);
  #endif
  #ifdef IS_THIN
  gl_FragColor.a *= line * 0.05;
  #else
  gl_FragColor.a *= line * 0.2;
  #endif
}
`;

export const CROSS_FRAG = /* glsl */ `
varying vec2 vUv;
void main(){
  vec2 g = vUv - 0.5;
  float w = 0.08;
  float line = smoothstep(w, 0.01, abs(g.x));
  line = max(line, smoothstep(w, w * 0.1, abs(g.y)));
  #ifdef IS_DARK
  gl_FragColor = vec4(vec3(0.0), 0.2);
  #else
  gl_FragColor = vec4(vec3(1.0), 0.3);
  #ifdef IS_THIN
  gl_FragColor.a *= 0.5;
  #endif
  #endif
  gl_FragColor.a *= line;
}
`;

/** Three pattern generators fed by the drifting noise texture; the tiles cycle between them. */
export const PATTERN_FRAGS = [
  /* glsl */ `
uniform sampler2D uNoiseTex; varying vec2 vUv;
void main(){
  vec4 n = texture2D(uNoiseTex, vUv);
  vec3 o = vec3(smoothstep(0.5, 1.0, n.x), smoothstep(0.2, 1.0, n.y), smoothstep(0.0, 1.0, n.z));
  o *= vec3(0.3, 0.4, 0.6) * 2.0;
  gl_FragColor = vec4(o, 1.0);
}`,
  /* glsl */ `
uniform sampler2D uNoiseTex; varying vec2 vUv;
void main(){
  vec4 n = texture2D(uNoiseTex, vUv);
  float w = step(0.5, fract(n.w * 9.0));
  gl_FragColor = vec4(vec3(w), 1.0);
}`,
  /* glsl */ `
uniform sampler2D uNoiseTex; varying vec2 vUv;
void main(){
  vec4 n = texture2D(uNoiseTex, vUv);
  vec3 c = vec3(0.345, 0.098, 0.992) * vec3(0.6, 0.6, 1.0);
  c = mix(c, vec3(0.698, 0.929, 1.0), smoothstep(0.5, 0.9, n.w));
  c = mix(c, vec3(0.992, 0.372, 0.047), smoothstep(0.5, 1.0, n.y));
  gl_FragColor = vec4(c, 1.0);
}`,
];

/**
 * Instanced quadtree tiles on the same cylinder as the grid. Each tile samples the current and
 * next pattern in screen space, shifts its UVs now and then, blacks out at random, tiles the
 * wordmark in one of three ways, and shows the current work image when the works section is in.
 */
export const TILES_VERT = /* glsl */ `
attribute vec3 instancePosition; attribute vec2 instanceScale; attribute vec4 instanceID; attribute float instanceDepth;
uniform vec3 uScale; uniform sampler2D uFluidsTex; uniform float uScreenAspectRatio;
uniform float uUVShift; uniform float uUVShiftPower; uniform float uUVShiftHash;
uniform float uBlackOut; uniform float uBlackOutHash;
uniform float uPatternSelect; uniform float uPatternSelectType;
uniform float uHide; uniform float uWorksTitleProgress;
uniform float uWorksVisible; uniform float uWorksAspect;
varying vec2 vUv; varying vec2 vScreenUv; varying vec2 vGlobalUv; varying vec3 vScreenOffsetPos;
varying float vSideFace; varying float vEmitSide; varying float vBlackOut; varying float vPatternSelect;
varying vec4 vInstanceID; varying vec2 vWorksTitleUv; varying vec2 vWorksUv; varying float vDisplayWorks;
${CONSTANTS}
${EASINGS_GLSL}
void main(){
  vec3 pos = position;
  float hide = smoothstep(0.2, 0.8, -instanceID.z + uHide * 2.0);
  pos *= 1.0 - hide;
  pos.xy *= 1.0 - 0.003 * pow(2.0, instanceDepth);
  pos.xy *= instanceScale;
  pos.xz *= rotate2d((instanceID.x - 0.5) * hide * PI * 2.0);
  pos.y += hide * 0.05 * instanceID.z;
  vec3 pos2 = pos;
  vec4 offsetMV = modelViewMatrix * vec4(instancePosition * uScale, 1.0);
  vec4 offsetScreen = projectionMatrix * offsetMV;
  offsetScreen.xyz /= offsetScreen.w;
  vScreenOffsetPos = offsetScreen.xyz;
  vec4 fluids = texture2D(uFluidsTex, offsetScreen.xy * 0.5 + 0.5);
  vec2 screenPosUv = offsetScreen.xy * 0.5 + 0.5;
  float displayWorks = smoothstep(0.0, 0.3, -screenPosUv.x + uWorksVisible * 1.6);
  vDisplayWorks = displayWorks;
  vPatternSelect = 0.0;
  if (uPatternSelectType == 0.0) {
    vPatternSelect = step(0.5, uPatternSelect);
  } else if (uPatternSelectType == 1.0) {
    vPatternSelect = step(instanceID.x, uPatternSelect);
  } else {
    float fade = smoothstep(0.0, 1.0, -(instancePosition.x + 0.5) + uPatternSelect * 2.0);
    fade = exponentialOut(fade);
    vPatternSelect = fade;
    pos.xz *= rotate2d(fade * TPI);
  }
  pos += instancePosition;
  pos2 += instancePosition;
  pos2.x *= uScale.x;
  pos2.y *= uScale.y;
  float roundTheta = pos.x * PI;
  vec3 resultPos = pos;
  resultPos.x = 0.0;
  resultPos.xz *= rotate2d(HPI);
  resultPos.z -= uScale.x / 2.0;
  resultPos.y *= uScale.y * 1.5;
  resultPos.xz *= rotate2d(-roundTheta);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(resultPos, 1.0);
  vSideFace = abs(normal.z);
  vEmitSide = length(fluids.xy);
  vUv = uv;
  vGlobalUv = instancePosition.xy + 0.5 + (uv - 0.5) * instanceScale;
  vec4 suMV = modelViewMatrix * vec4(pos2 * 0.5, 1.0);
  vec4 suScreen = projectionMatrix * suMV;
  vScreenUv = suScreen.xy / suScreen.w * 0.5 + 0.5;
  float shiftHash = floor(uUVShiftHash * 5.0) / 5.0;
  vec2 us = vec2(random(instanceID.xy + shiftHash), random(instanceID.xy + shiftHash + 10.0)) - 0.5;
  us *= uUVShiftPower * step(random(instanceID.xy + shiftHash), uUVShift);
  vScreenUv += us;
  float blackHash = floor(uBlackOutHash * 5.0) / 5.0;
  vBlackOut = step(random(instanceID.xy + blackHash), uBlackOut);
  float titleScale = max(1.0, 0.8 / uScreenAspectRatio * 2.0);
  vec2 titleUv = vScreenUv - 0.5;
  titleUv *= titleScale;
  titleUv.x *= uScreenAspectRatio;
  titleUv *= rotate2d(-0.15);
  titleUv.y *= 4.5;
  titleUv.x *= 1.2;
  titleUv *= rotate2d(-0.015);
  titleUv.x -= -0.18 + uWorksTitleProgress * 0.3;
  titleUv += 0.5;
  vWorksTitleUv = titleUv;
  vec2 worksUv = vScreenUv - us;
  if (uScreenAspectRatio < uWorksAspect) { worksUv.x = (worksUv.x - 0.5) * uScreenAspectRatio / uWorksAspect + 0.5; }
  else { worksUv.y = (worksUv.y - 0.5) / (uScreenAspectRatio / uWorksAspect) + 0.5; }
  vWorksUv = worksUv;
  vInstanceID = instanceID;
}
`;

export const TILES_FRAG = /* glsl */ `
uniform float uTime; uniform vec2 uScreenResolution;
uniform sampler2D uLogoTex; uniform float uLogoAspect; uniform sampler2D uPatternCurrent; uniform sampler2D uPatternNext;
uniform float uLogoDisplayType; uniform sampler2D uWorksTitleTex; uniform float uWorksTitleProgress; uniform float uHideQuad;
uniform sampler2D uWorksTex; uniform float uWorksLoaded;
varying vec2 vUv; varying vec2 vGlobalUv; varying float vSideFace; varying float vEmitSide; varying vec2 vScreenUv;
varying float vBlackOut; varying float vPatternSelect; varying vec4 vInstanceID; varying vec2 vWorksTitleUv;
varying vec2 vWorksUv; varying float vDisplayWorks;
${CONSTANTS}
vec3 hsv2rgb(vec3 hsv){ return ((clamp(abs(fract(hsv.x + vec3(0, 2, 1) / 3.) * 6. - 3.) - 1., 0., 1.) - 1.) * hsv.y + 1.) * hsv.z; }
vec3 rgb2hsv(vec3 rgb){
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(rgb.bg, K.wz), vec4(rgb.gb, K.xy), step(rgb.b, rgb.g));
  vec4 q = mix(vec4(p.xyw, rgb.r), vec4(rgb.r, p.yzx), step(p.x, rgb.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
void main(){
  vec4 o = vec4(0.0, 0.0, 0.0, 1.0);
  float wt = smoothstep(0.1, 0.3, uWorksTitleProgress) * smoothstep(1.0, 0.9, uWorksTitleProgress);
  vec4 pat1 = texture2D(uPatternCurrent, vScreenUv);
  vec4 pat2 = texture2D(uPatternNext, vScreenUv);
  o.rgb = mix(pat1.rgb, pat2.rgb, vPatternSelect);
  o.rgb *= 1.0 - wt * 0.5;
  o.rgb *= 1.0 - vBlackOut;
  vec2 logoUv = vScreenUv;
  if (uLogoDisplayType == 0.0) {
    logoUv = vGlobalUv - 0.5;
    logoUv.y *= uLogoAspect;
    logoUv += 0.5;
    vec2 tileUv = logoUv * 2.0;
    tileUv.x += sin(floor(tileUv.y) * 3.0 + uTime) * 0.1;
    logoUv = fract(tileUv) * 1.3;
  } else if (uLogoDisplayType == 1.0) {
    logoUv = vGlobalUv - 0.5;
    logoUv.y *= uLogoAspect;
    logoUv *= 1.1;
    logoUv += 0.5;
    vec2 tileUv = logoUv;
    tileUv.x += uTime * 0.05 * sign(floor(tileUv.y));
    logoUv = fract(tileUv);
    if (abs(floor(tileUv.y)) < 0.5) logoUv = vec2(0.0);
  } else {
    logoUv = vUv - 0.5;
    logoUv.x /= uLogoAspect;
    logoUv += 0.5;
    logoUv.y -= uTime * 0.5 * vInstanceID.x;
    logoUv.y = fract(logoUv.y);
    logoUv -= 0.5;
    logoUv *= 1.3 + vInstanceID.z * 5.0;
    logoUv += 0.5;
    logoUv.x -= 0.38;
    if (logoUv.x > 0.23 || logoUv.x < 0.0 || logoUv.y > 1.0 || logoUv.y < 0.0 || vInstanceID.y < 0.0) logoUv = vec2(0.0);
  }
  vec4 logo = texture2D(uLogoTex, logoUv);
  float logoW = step(0.5, logo.a) * step(0.0, logoUv.y) * step(logoUv.y, 1.0);
  o.rgb += logoW * 0.2 * (1.0 - wt);
  float hideKv = smoothstep(0.0, 1.0, -vInstanceID.x + uHideQuad * 2.0);
  vec2 flashUv = (vUv - 0.5) * vec2(1.0, 1.0 + hideKv * 50.0);
  o.rgb = mix(o.rgb, (o.rgb + 0.1) * 20.0 * vInstanceID.z, step(0.01, hideKv));
  float turnOff = step(length(flashUv.y) + hideKv * 0.9, 1.0) * step(length(flashUv.x) + pow(hideKv, 3.0), 1.0);
  o.rgb *= turnOff;
  vec3 titleCol = texture2D(uWorksTitleTex, vWorksTitleUv).rgb * wt;
  vec3 worksCol = texture2D(uWorksTex, vWorksUv).rgb * uWorksLoaded;
  worksCol *= mix(1.0, random(gl_FragCoord.xy / 1000.0), 0.1);
  vec3 hsv = rgb2hsv(worksCol);
  worksCol = hsv2rgb(vec3(hsv.x, hsv.y * 2.0, hsv.z));
  o.rgb = mix(o.rgb, worksCol, vDisplayWorks);
  o.rgb *= smoothstep(1.9, 0.1, length(vUv - 0.5));
  o.rgb += titleCol * step(vWorksTitleUv.x, 1.0) * step(0.01, vWorksTitleUv.x);
  float dotw = smoothstep(0.5, 0.2, length(fract(vGlobalUv * 1800.0 * 0.23) - 0.5));
  dotw = mix(dotw, 1.0, 0.6) * 0.9;
  o.rgb *= dotw;
  o.rgb *= smoothstep(0.55, 0.05, length(vGlobalUv - 0.5));
  o.rgb *= vSideFace;
  o.rgb += (1.0 - vSideFace) * 0.8 * vEmitSide * (mix(0.05, 1.0, turnOff) + vDisplayWorks);
  o.rgb *= 0.5;
  gl_FragColor = o;
}
`;

/** The flat wordmark behind the letter, fading with uVisibility. */
export const WORDMARK_FRAG = /* glsl */ `
varying vec2 vUv; uniform sampler2D uTex; uniform float uVisibility;
void main(){
  vec4 logo = texture2D(uTex, vUv);
  logo.rgb *= 1.5;
  logo.a *= uVisibility;
  gl_FragColor = logo;
}
`;

/** "WORKS" letters on a band that orbits the letter as the works section arrives. */
export const WORKS_TITLE_VERT = /* glsl */ `
uniform float uProgress; varying vec2 vUv; varying float vAlpha; varying vec3 vPos; varying vec4 vGLPosition;
${CONSTANTS}
void main(){
  vec3 pos = vec3(0.0);
  float rotMul = TPI * 1.3;
  float theta = rotMul + position.x * TPI;
  theta -= (uProgress * 3.0) * rotMul;
  float clampedTheta = clamp(theta, -TPI - PI, PI);
  float rad = 3.0;
  pos.x = sin(clampedTheta + PI) * rad;
  pos.z = cos(clampedTheta + PI) * rad;
  pos.y = position.y;
  float viewIn = max(0.0, theta - PI);
  float viewOut = min(0.0, theta + TPI + PI);
  pos.x += viewIn * 2.0;
  pos.x += viewOut * 2.0;
  pos.xy *= rotate2d(0.2);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vAlpha = smoothstep(2.5, 0.0, viewIn) * smoothstep(-2.5, 0.0, viewOut);
  vPos = pos;
  vGLPosition = gl_Position;
}
`;

export const WORKS_TITLE_FRAG = /* glsl */ `
uniform float uProgress; uniform sampler2D uTex; uniform float uTime;
varying vec2 vUv; varying float vAlpha; varying vec3 vPos; varying vec4 vGLPosition;
void main(){
  vec4 tex = texture2D(uTex, vUv * vec2(4.0, 1.0) + vec2(uTime * 0.1 - uProgress * 13.0, 0.0));
  float p3 = uProgress * 3.0;
  float edge = smoothstep(1.0, 0.0, p3) + smoothstep(2.0, 3.0, p3);
  tex.a *= smoothstep(0.0, 0.2 * edge, vUv.x);
  tex.a *= smoothstep(1.0, 1.0 - 0.2 * edge, vUv.x);
  gl_FragColor = vec4(vec3(1.0), tex.a * vAlpha);
  if (vPos.z > 0.4) discard;
}
`;

/** A 16:9 slab bent into a shallow arc; the image is lens-distorted with RGB split. */
export const THUMB_VERT = /* glsl */ `
uniform float uTexAspect; uniform float uScrollVelocity;
#define MESH_ASPECT (16.0 / 9.0)
varying vec2 vUv; varying vec2 vMeshUv; varying vec3 vNormal; varying vec3 vNormalGeo; varying float vFront;
${CONSTANTS}
void main(){
  vec3 pos = position;
  pos.z *= 0.2;
  pos.z += cos(pos.x / 4.0 * PI / 2.0 * 0.5) * 1.5 - 1.0;
  vUv = uv;
  vMeshUv = uv;
  if (uTexAspect <= MESH_ASPECT) { vUv.y = (vUv.y - 0.5) * uTexAspect / MESH_ASPECT + 0.5; }
  else { vUv.x = (vUv.x - 0.5) / (uTexAspect / MESH_ASPECT) + 0.5; }
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  vNormalGeo = normal;
  vNormal = normalMatrix * normal;
  vFront = step(0.5, normal.z);
}
`;

export const THUMB_FRAG = /* glsl */ `
uniform sampler2D uTex; uniform float uLoaded; uniform float uAlpha; uniform float uScrollVelocity;
varying vec2 vUv; varying vec2 vMeshUv; varying vec3 vNormal; varying vec3 vNormalGeo; varying float vFront;
vec2 lens(vec2 r, float a){ return r * (1.0 - a * dot(r, r)); }
void main(){
  vec2 uv = vUv;
  vec2 meshCuv = vMeshUv - 0.5;
  float frontDir = dot(normalize(vNormal), vec3(0.0, 0.0, 1.0));
  vec2 normalOffset = -vNormal.xy * 0.5 * smoothstep(0.8, 1.0, frontDir);
  vec4 col = vec4(0.0);
  if (vFront < 0.5) {
    uv.x *= 0.01;
    uv.x += 1.0 - vNormalGeo.x * 0.19;
    uv.x += -vNormal.x * 0.5;
  }
  for (int i = 0; i < 4; i++) {
    float fi = float(i) / 4.0;
    vec2 cuv = (uv - 0.5) * 1.3;
    cuv.x *= 0.9;
    float d = 0.1 + fi * 0.03;
    col.x += texture2D(uTex, lens(cuv, d + 0.10) + 0.5 + normalOffset * 1.00).x;
    col.y += texture2D(uTex, lens(cuv, d + 0.12) + 0.5 + normalOffset * 1.01).y;
    col.z += texture2D(uTex, lens(cuv, d + 0.14) + 0.5 + normalOffset * 1.02).z;
  }
  col.rgb /= 4.0;
  col.a = 1.0;
  col.rgb *= smoothstep(0.9, 0.49, length(meshCuv));
  col.a *= uLoaded * uAlpha;
  gl_FragColor = col;
}
`;
