// A classic stable-fluids solver on a small float texture: curl → velocity (pointer force)
// → divergence → pressure (Jacobi) → gradient subtract → advect. Data layout: xy velocity,
// z pressure, w divergence.

const SAMPLE = /* glsl */ `
uniform vec2 dataSize;
uniform sampler2D dataTex;
vec2 vel(vec2 px){ return texture2D(dataTex, px / dataSize).xy; }
float pres(vec2 px){ return texture2D(dataTex, px / dataSize).z; }
`;

export const CURL = /* glsl */ `
uniform sampler2D dataTex; uniform vec2 dataSize; uniform float curl;
void main(){
  vec2 p = gl_FragCoord.xy;
  float l = texture2D(dataTex, (p - vec2(1.0, 0.0)) / dataSize).y;
  float r = texture2D(dataTex, (p + vec2(1.0, 0.0)) / dataSize).y;
  float t = texture2D(dataTex, (p - vec2(0.0, 1.0)) / dataSize).x;
  float b = texture2D(dataTex, (p + vec2(0.0, 1.0)) / dataSize).x;
  gl_FragColor = vec4(curl * (r - l - b + t), 0.0, 0.0, 1.0);
}
`;

export const VELOCITY = /* glsl */ `
${SAMPLE}
uniform sampler2D curlTex;
uniform vec2 pointerPos; uniform vec2 pointerVec; uniform float pointerSize; uniform float screenAspect;
void main(){
  vec2 p = gl_FragCoord.xy;
  vec2 uv = p / dataSize;
  float l = texture2D(curlTex, (p - vec2(1.0, 0.0)) / dataSize).x;
  float r = texture2D(curlTex, (p + vec2(1.0, 0.0)) / dataSize).x;
  float t = texture2D(curlTex, (p - vec2(0.0, 1.0)) / dataSize).x;
  float b = texture2D(curlTex, (p + vec2(0.0, 1.0)) / dataSize).x;
  float c = texture2D(curlTex, uv).x;
  vec2 force = 0.5 * vec2(abs(b) - abs(t), abs(r) - abs(l));
  force /= length(force) + 0.0001;
  force *= c;
  force.y *= -1.0;
  vec4 data = texture2D(dataTex, uv);
  vec2 d = uv - pointerPos;
  if (screenAspect < 1.0) d.x *= screenAspect; else d.y /= screenAspect;
  float pv = smoothstep(0.01, 1.0, length(pointerVec));
  float w = smoothstep(0.01 + 0.1 * min(0.5, pv), 0.0, length(d));
  vec2 power = pointerVec * 30.0;
  if (screenAspect < 1.0) power.x /= screenAspect; else power.y *= screenAspect;
  power = min(abs(power), vec2(2.0)) * sign(power);
  gl_FragColor = vec4(data.xy + w * power + force, data.zw);
}
`;

export const DIVERGENCE = /* glsl */ `
${SAMPLE}
void main(){
  vec2 p = gl_FragCoord.xy;
  vec4 data = texture2D(dataTex, p / dataSize);
  vec2 l = vel(p - vec2(1.0, 0.0)), r = vel(p + vec2(1.0, 0.0)), t = vel(p - vec2(0.0, 1.0)), b = vel(p + vec2(0.0, 1.0));
  gl_FragColor = vec4(data.xyz, ((r.x - l.x) + (b.y - t.y)) * 0.5);
}
`;

export const PRESSURE = /* glsl */ `
${SAMPLE}
void main(){
  vec2 p = gl_FragCoord.xy;
  vec4 data = texture2D(dataTex, p / dataSize);
  float l = pres(p - vec2(1.0, 0.0)), r = pres(p + vec2(1.0, 0.0)), t = pres(p - vec2(0.0, 1.0)), b = pres(p + vec2(0.0, 1.0));
  gl_FragColor = vec4(data.xy, ((l + r + t + b) - data.w) * 0.25, data.w);
}
`;

export const GRADIENT_SUBTRACT = /* glsl */ `
${SAMPLE}
void main(){
  vec2 p = gl_FragCoord.xy;
  vec4 data = texture2D(dataTex, p / dataSize);
  float l = pres(p - vec2(1.0, 0.0)), r = pres(p + vec2(1.0, 0.0)), t = pres(p - vec2(0.0, 1.0)), b = pres(p + vec2(0.0, 1.0));
  data.xy -= vec2(r - l, b - t);
  gl_FragColor = data;
}
`;

export const ADVECT = /* glsl */ `
${SAMPLE}
uniform float velocityAttenuation; uniform float pressureAttenuation;
void main(){
  vec2 p = gl_FragCoord.xy;
  vec2 back = p - vel(p);
  gl_FragColor = vec4(vel(back) * velocityAttenuation, pres(p) * pressureAttenuation, 0.0);
}
`;
