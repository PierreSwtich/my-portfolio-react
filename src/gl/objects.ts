import * as THREE from "three";
import { Animator } from "@/lib/animator";
import { Easings } from "@/lib/easings";
import { Lerper } from "@/lib/lerper";
import { ProceduralTexture } from "./compute";
import { createLetterA, createQuadTreeGeometry, createSideScreen, createThumbnailGeometry } from "./geometry";
import { BASIC_VERT, QUAD_VERT } from "./shaders/common";
import { CROSS_FRAG, GRID_FRAG, GRID_VERT, PATTERN_FRAGS, THUMB_FRAG, THUMB_VERT, TILES_FRAG, TILES_VERT, WORDMARK_FRAG, WORKS_TITLE_FRAG, WORKS_TITLE_VERT } from "./shaders/background";
import { LOGO_FRAG, LOGO_OUTLINE_FRAG, LOGO_SCREEN_FRAG, LOGO_VERT } from "./shaders/logo";
import { createBandTexture, createPosterTexture, createWordmarkTexture } from "./textures";
import { state } from "@/lib/state";
import type { Work } from "@/content/works";

export type Uniforms = Record<string, THREE.IUniform>;
export type Frame = { dt: number; adt: number; time: number; spWeight: number; camera: THREE.Camera };

const merge = (...sets: Uniforms[]): Uniforms => Object.assign({}, ...sets);

/** Keeps the world-unit size of the view at z = 0 so background meshes fill the screen. */
export function viewScale(camera: THREE.PerspectiveCamera, out: THREE.Vector3) {
  const fov = (camera.userData.baseFov ?? camera.fov) as number;
  const z = Math.abs((camera.userData.basePos as THREE.Vector3 | undefined)?.z ?? camera.position.z);
  const h = 2 * z * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const w = h * camera.aspect;
  const s = Math.max(w, h);
  out.set(s, s, 1);
}

// ---------------------------------------------------------------------------------------------
// Grid: lines plus instanced plus-marks on a half cylinder or a flat plane
// ---------------------------------------------------------------------------------------------
export class Grid extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  readonly uniforms: Uniforms;
  private cross: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(tone: "light" | "dark", shape: "round" | "flat", common: Uniforms, thin = false) {
    const grid = new THREE.Vector2(64, 64);
    const uniforms = merge(common, { uGrid: { value: grid }, uScale: { value: new THREE.Vector3(1, 1, 1) }, uScroll: { value: 0 } });
    const defines: Record<string, string> = { IS_GRID: "", [`IS_${shape.toUpperCase()}`]: "", [`IS_${tone.toUpperCase()}`]: "" };
    if (thin) defines.IS_THIN = "";
    super(
      new THREE.PlaneGeometry(1, 1, 64, 64),
      new THREE.ShaderMaterial({ uniforms, vertexShader: GRID_VERT, fragmentShader: GRID_FRAG, transparent: true, defines, depthWrite: false, depthTest: false }),
    );
    this.renderOrder = -999;
    this.uniforms = uniforms;

    const crossGrid = new THREE.Vector2(grid.x / 8, grid.y / 8);
    const ids: number[] = [];
    for (let y = 0; y <= crossGrid.y; y++) for (let x = 0; x <= crossGrid.x; x++) ids.push(x / crossGrid.x, y / crossGrid.y);
    const plane = new THREE.PlaneGeometry(1, 1, 1, 1);
    const inst = new THREE.InstancedBufferGeometry();
    inst.setAttribute("position", plane.getAttribute("position"));
    inst.setAttribute("uv", plane.getAttribute("uv"));
    inst.setAttribute("instanceId", new THREE.InstancedBufferAttribute(new Float32Array(ids), 2));
    inst.setIndex(plane.getIndex());
    inst.instanceCount = ids.length / 2;
    const crossDefines = { ...defines };
    delete crossDefines.IS_GRID;
    crossDefines.IS_CROSS = "";
    this.cross = new THREE.Mesh(
      inst,
      new THREE.ShaderMaterial({ uniforms, vertexShader: GRID_VERT, fragmentShader: CROSS_FRAG, transparent: true, defines: crossDefines, depthWrite: false, depthTest: false }),
    );
    this.cross.renderOrder = -999;
    this.add(this.cross);
  }

  resize(camera: THREE.PerspectiveCamera) {
    viewScale(camera, this.uniforms.uScale.value as THREE.Vector3);
  }

  setScroll(v: number) {
    this.uniforms.uScroll.value = v;
  }
}

// ---------------------------------------------------------------------------------------------
// Tiles: the instanced quadtree screen behind everything
// ---------------------------------------------------------------------------------------------
type PatternParams = { blackOut: number; blackOutRandom: number; blackOutInterval: number; uvShift: number; uvShiftRandom: number; uvShiftInterval: number };
const PATTERN_PARAMS: PatternParams[] = [
  { blackOut: 0.3, blackOutRandom: 0.3, blackOutInterval: 2, uvShift: 0.2, uvShiftRandom: 0.3, uvShiftInterval: 1.5 },
  { blackOut: 0.5, blackOutRandom: 0.4, blackOutInterval: 1, uvShift: 0.4, uvShiftRandom: 0.4, uvShiftInterval: 0.8 },
  { blackOut: 0.2, blackOutRandom: 0.3, blackOutInterval: 2.5, uvShift: 0.1, uvShiftRandom: 0.3, uvShiftInterval: 2 },
];

export class Tiles extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  readonly uniforms: Uniforms;
  private animator = new Animator();
  private patterns: ProceduralTexture[];
  private current = 0;
  private next = 1;
  private geos: THREE.InstancedBufferGeometry[];
  private timers = { geo: 0, blackOut: 0, uvShift: 0, pattern: 0 };
  private waits = { geo: 4, blackOut: 2, uvShift: 1.5, pattern: 3 };
  private section = "kv";
  private worksTex: THREE.Texture | null = null;

  constructor(renderer: THREE.WebGLRenderer, common: Uniforms, logo: { texture: THREE.Texture; aspect: number }, titleTex: THREE.Texture) {
    const a = new Animator();
    const uniforms = merge(common, {
      uPatternCurrent: { value: null },
      uPatternNext: { value: null },
      uPatternSelect: a.add("pattern", 0, Easings.linear),
      uPatternSelectType: { value: 0 },
      uLogoTex: { value: logo.texture },
      uLogoAspect: { value: logo.aspect },
      uUVShift: a.add("uvShift", 0, Easings.linear),
      uUVShiftPower: a.add("uvShiftPower", 0, Easings.easeOutCubic),
      uUVShiftHash: a.add("uvShiftHash", 0, Easings.linear),
      uBlackOut: a.add("blackOut", 0, Easings.linear),
      uBlackOutHash: a.add("blackOutHash", 0, Easings.linear),
      uLogoDisplayType: { value: 0 },
      uHide: a.add("hide", 0, Easings.cubicBezier(0.06, 0.59, 0.04, 0.99)),
      uHideQuad: { value: 0 },
      uWorksTitleTex: { value: titleTex },
      uWorksTitleProgress: { value: 0 },
      uWorksVisible: { value: 0 },
      uWorksAspect: { value: 16 / 9 },
      uWorksTex: { value: null },
      uWorksLoaded: { value: 0 },
      uScale: { value: new THREE.Vector3(1, 1, 1) },
    });
    const geos = [createQuadTreeGeometry(0.11), createQuadTreeGeometry(0.37), createQuadTreeGeometry(0.61), createQuadTreeGeometry(0.83)];
    super(geos[0], new THREE.ShaderMaterial({ uniforms, vertexShader: TILES_VERT, fragmentShader: TILES_FRAG, transparent: true, depthWrite: false }));
    this.animator = a;
    this.uniforms = uniforms;
    this.geos = geos;
    this.renderOrder = -1000;
    this.frustumCulled = false;
    const size = new THREE.Vector2(512, 512);
    this.patterns = PATTERN_FRAGS.map((frag) => new ProceduralTexture(renderer, frag, merge(common), size));
    uniforms.uPatternCurrent.value = this.patterns[0].texture;
    uniforms.uPatternNext.value = this.patterns[1].texture;
    uniforms.uLogoDisplayType.value = Math.floor(Math.random() * 3);
  }

  changeSection(name: string) {
    this.section = name;
    const show = name === "kv" || name === "works_intro" || name === "works";
    this.animator.animate("hide", show ? 0 : 1, show ? 1.5 : 1.2);
  }

  setWorkTexture(tex: THREE.Texture | null, aspect: number) {
    this.worksTex = tex;
    this.uniforms.uWorksTex.value = tex;
    this.uniforms.uWorksAspect.value = aspect;
    this.uniforms.uWorksLoaded.value = tex ? 1 : 0;
  }

  private changePattern() {
    this.current = this.next;
    let n = Math.floor(Math.random() * this.patterns.length);
    if (n === this.current) n = (n + 1) % this.patterns.length;
    this.next = n;
    this.uniforms.uPatternCurrent.value = this.patterns[this.current].texture;
    this.uniforms.uPatternNext.value = this.patterns[this.next].texture;
    let type = Math.floor(Math.random() * 3);
    if (this.section !== "kv") type = 0;
    const dur = [0, 0.3, 3][type];
    this.uniforms.uPatternSelectType.value = type;
    this.animator.setValue("pattern", 0);
    this.animator.animate("pattern", 1, dur);
    return dur;
  }

  update(f: Frame) {
    const dt = f.dt;
    this.animator.update(f.adt);
    for (const p of this.patterns) p.render();
    const params = PATTERN_PARAMS[this.current];
    const t = this.timers;
    const w = this.waits;
    if ((t.geo += dt) > w.geo) {
      t.geo = 0;
      if (this.section === "kv") this.geometry = this.geos[Math.floor(Math.random() * this.geos.length)];
    }
    if ((t.blackOut += dt) > w.blackOut) {
      t.blackOut = 0;
      w.blackOut = params.blackOutInterval + Math.random() * 1.5;
      this.animator.setValue("blackOut", params.blackOut + Math.random() * params.blackOutRandom);
      this.animator.animate("blackOutHash", Math.random(), 0.3);
    }
    if ((t.uvShift += dt) > w.uvShift) {
      t.uvShift = 0;
      w.uvShift = params.uvShiftInterval + Math.random();
      this.animator.setValue("uvShift", params.uvShift + params.uvShiftRandom * Math.random());
      this.animator.animate("uvShiftPower", Math.random(), 0.8);
      this.animator.animate("uvShiftHash", Math.random(), 0.3);
    }
    if ((t.pattern += dt) > w.pattern) {
      t.pattern = 0;
      const d = this.changePattern();
      w.pattern = Math.random() + d + 1;
      this.uniforms.uLogoDisplayType.value = Math.floor(Math.random() * 3);
    }
    this.uniforms.uWorksLoaded.value = this.worksTex ? 1 : 0;
  }

  resize(camera: THREE.PerspectiveCamera) {
    viewScale(camera, this.uniforms.uScale.value as THREE.Vector3);
  }

  dispose() {
    for (const p of this.patterns) p.dispose();
    for (const g of this.geos) g.dispose();
    this.material.dispose();
  }
}

// ---------------------------------------------------------------------------------------------
// Wordmark: the flat name far behind the letter
// ---------------------------------------------------------------------------------------------
export class Wordmark extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  readonly uniforms: Uniforms;
  private animator = new Animator();

  constructor(common: Uniforms, text: string) {
    const a = new Animator();
    const { texture, aspect } = createWordmarkTexture(text);
    const uniforms = merge(common, { uTex: { value: texture }, uVisibility: a.add("visibility", 0) });
    super(new THREE.PlaneGeometry(28, 28 / aspect), new THREE.ShaderMaterial({ vertexShader: BASIC_VERT, fragmentShader: WORDMARK_FRAG, uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.animator = a;
    this.uniforms = uniforms;
  }

  changeSection(name: string) {
    this.animator.animate("visibility", name === "kv" ? 1 : 0, 0.5);
  }

  update(f: Frame) {
    this.animator.update(f.adt);
  }
}

// ---------------------------------------------------------------------------------------------
// GlassLogo: the letter, its outline and its side screen
// ---------------------------------------------------------------------------------------------
type RotationConfig = { animationIntensity: number; baseRotationSpeed: number; returnToOriginForce: number; scrollSpeedRotationFactor: number; hoverRotationMultiplier: number };
const ROTATION: Record<string, RotationConfig> = {
  default: { animationIntensity: 0, baseRotationSpeed: 0, returnToOriginForce: 2, scrollSpeedRotationFactor: 0, hoverRotationMultiplier: 0 },
  kv: { animationIntensity: 0, baseRotationSpeed: 0, returnToOriginForce: 2, scrollSpeedRotationFactor: 0, hoverRotationMultiplier: 1 },
  works_intro: { animationIntensity: 1, baseRotationSpeed: 0.5, returnToOriginForce: 0.4, scrollSpeedRotationFactor: 0.001, hoverRotationMultiplier: 0.2 },
  works: { animationIntensity: 1, baseRotationSpeed: 0.5, returnToOriginForce: 0.1, scrollSpeedRotationFactor: 0.001, hoverRotationMultiplier: 0.2 },
  mission: { animationIntensity: 0, baseRotationSpeed: 0, returnToOriginForce: 2, scrollSpeedRotationFactor: 0, hoverRotationMultiplier: 0 },
  vision: { animationIntensity: 0, baseRotationSpeed: 0, returnToOriginForce: 1.5, scrollSpeedRotationFactor: 0, hoverRotationMultiplier: 0 },
  service: { animationIntensity: 0, baseRotationSpeed: 0, returnToOriginForce: 1.8, scrollSpeedRotationFactor: 0, hoverRotationMultiplier: 1 },
};

export class GlassLogo extends THREE.Object3D {
  readonly uniforms: Uniforms;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Rendered in the light scene: the outline and the side screen, following the glass mesh. */
  readonly outline = new THREE.Object3D();
  readonly screen: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly params = { roughness: 0.1, noiseScale: 9, screenNoiseScale: 1 };
  private animator = new Animator();
  private lerper = new Lerper();
  private tmpEuler = new THREE.Euler();
  private mouseRot = new THREE.Quaternion();
  private config = ROTATION.default;
  private lines: THREE.LineSegments<THREE.EdgesGeometry, THREE.ShaderMaterial>;

  constructor(common: Uniforms, trnsTex: THREE.Texture, envMap: THREE.CubeTexture, noiseTex: THREE.Texture, serviceTex: THREE.Texture) {
    super();
    this.animator.add("worksRotate", 0);
    this.uniforms = merge(common, {
      uVisionRotate: { value: 0 },
      uServiceIn: { value: 0 },
      uServiceRotate: { value: 0 },
      uTrnsTex: { value: trnsTex },
      uEnvMap: { value: envMap },
      uNoiseTex: { value: noiseTex },
      uRoughness: { value: this.params.roughness },
      uNoiseScale: { value: this.params.noiseScale },
      uMaterialColor: { value: new THREE.Vector3(1, 1, 1) },
      uSceneTex: { value: serviceTex },
      uScreenNoiseScale: { value: this.params.screenNoiseScale },
      uOutlineAlpha: { value: 1 },
    });
    const geometry = createLetterA();
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: LOGO_VERT, fragmentShader: LOGO_FRAG, uniforms: this.uniforms, transparent: true }));
    // the letter is 1.2 units tall; the reference letter was 0.41 at scale 3, so ~1.0 here
    this.mesh.scale.setScalar(1.02);
    this.add(this.mesh);

    const base = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: LOGO_VERT, fragmentShader: LOGO_OUTLINE_FRAG, uniforms: this.uniforms, defines: { IS_BASE: "" }, transparent: true }));
    base.renderOrder = 10;
    this.lines = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), new THREE.ShaderMaterial({ vertexShader: LOGO_VERT, fragmentShader: LOGO_OUTLINE_FRAG, uniforms: this.uniforms, defines: { IS_OUTLINE: "" }, transparent: true }));
    this.lines.renderOrder = 11;
    this.screen = new THREE.Mesh(createSideScreen(geometry), new THREE.ShaderMaterial({ vertexShader: LOGO_VERT, fragmentShader: LOGO_SCREEN_FRAG, uniforms: this.uniforms, defines: { IS_SCREEN: "" }, transparent: true, side: THREE.DoubleSide }));
    this.screen.renderOrder = 12;
    this.outline.add(base, this.lines, this.screen);
    this.outline.matrixAutoUpdate = false;
    this.outline.matrixWorldAutoUpdate = false;
  }

  hover(x: number, y: number) {
    this.lerper.set("hx", x, 1);
    this.lerper.set("hy", y, 1);
  }

  changeSection(name: string) {
    this.config = ROTATION[name] ?? ROTATION.default;
    this.animator.animate("worksRotate", this.config.animationIntensity, 1);
  }

  update(f: Frame, scroll: { lenisVelocity: number; vision: number; serviceIn: number; serviceRotate: number }) {
    const dt = f.dt;
    this.animator.update(f.adt);
    this.lerper.tick(f.adt);
    const c = this.config;
    const works = this.animator.get("worksRotate");
    const hx = this.lerper.value("hx");
    const hy = this.lerper.value("hy");
    const vx = this.lerper.velocity("hx") * dt;
    const vy = this.lerper.velocity("hy") * dt;
    const r = Math.hypot(hx, hy);
    const m = 0.01 * Math.max(0, 1 - r * 1.5) * c.hoverRotationMultiplier;
    this.tmpEuler.set(this.tmpEuler.x - vy * m * (1 - works * 0.7), this.tmpEuler.y + vx * m, 0);
    const decay = 1 - dt;
    this.tmpEuler.x *= decay;
    this.tmpEuler.y *= decay;
    this.mouseRot.setFromEuler(this.tmpEuler);
    const lv = this.lerper.set("lenis", THREE.MathUtils.clamp(scroll.lenisVelocity, -30, 30), 0.5);
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -dt * c.baseRotationSpeed * works - lv * c.scrollSpeedRotationFactor);
    this.mesh.quaternion.premultiply(this.mouseRot).premultiply(spin);
    const g = c.returnToOriginForce * (1 - works * 0.8);
    this.mesh.quaternion.slerp(new THREE.Quaternion(), Math.min(1, dt * g));
    this.uniforms.uVisionRotate.value = this.lerper.set("vision", scroll.vision, 0.5);
    this.uniforms.uServiceIn.value = scroll.serviceIn;
    this.uniforms.uServiceRotate.value = this.lerper.set("serviceRotate", scroll.serviceRotate, 1);
    this.uniforms.uRoughness.value = this.params.roughness;
    this.uniforms.uNoiseScale.value = this.params.noiseScale;
    this.uniforms.uScreenNoiseScale.value = this.params.screenNoiseScale;
    this.mesh.updateMatrixWorld();
    this.outline.matrixWorld.copy(this.mesh.matrixWorld);
    this.outline.children.forEach((ch) => ch.updateMatrixWorld(true));
  }
}

// ---------------------------------------------------------------------------------------------
// WorksTitle: the orbiting band of letters
// ---------------------------------------------------------------------------------------------
export class WorksTitle extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  readonly uniforms: Uniforms;

  constructor(common: Uniforms, text: string) {
    const uniforms = merge(common, { uProgress: { value: 0 }, uTex: { value: createBandTexture(text) } });
    super(new THREE.PlaneGeometry(1, 1, 64, 1), new THREE.ShaderMaterial({ vertexShader: WORKS_TITLE_VERT, fragmentShader: WORKS_TITLE_FRAG, uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.uniforms = uniforms;
    this.renderOrder = 999;
    this.frustumCulled = false;
  }

  setProgress(p: number) {
    this.uniforms.uProgress.value = p;
    this.visible = p > 0.001 && p < 0.999;
  }
}

// ---------------------------------------------------------------------------------------------
// WorksRing: one bent thumbnail per work, orbiting as the works section scrolls
// ---------------------------------------------------------------------------------------------
class Thumb extends THREE.Object3D {
  readonly uniforms: Uniforms;
  readonly mesh: THREE.Mesh;
  private animator = new Animator();
  texture: THREE.Texture;
  aspect = 16 / 9;

  constructor(common: Uniforms, work: Work, geometry: THREE.BufferGeometry) {
    super();
    const a = this.animator;
    this.uniforms = merge(common, { uTex: { value: null }, uLoaded: a.add("loaded", 0), uTexAspect: { value: 16 / 9 }, uAlpha: { value: 0 }, uScrollVelocity: { value: 0 } });
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: THUMB_VERT, fragmentShader: THUMB_FRAG, uniforms: this.uniforms, transparent: true, side: THREE.FrontSide }));
    this.mesh.name = `thumb_${work.slug}`;
    this.add(this.mesh);
    const poster = createPosterTexture(work.title, `${work.date.slice(0, 4)} · ${work.tags.join(" · ")}`, work.hue);
    this.texture = poster;
    this.uniforms.uTex.value = poster;
    a.animate("loaded", 1, 1);
    if (work.image) {
      new THREE.TextureLoader().load(work.image, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
        this.texture = tex;
        this.aspect = tex.image.width / tex.image.height;
        this.uniforms.uTex.value = tex;
        this.uniforms.uTexAspect.value = this.aspect;
      });
    }
  }

  setAlpha(a: number) {
    this.uniforms.uAlpha.value = a;
    this.visible = a > 0.01;
  }

  update(dt: number) {
    this.animator.update(dt);
  }
}

export class WorksRing extends THREE.Object3D {
  readonly thumbs: Thumb[] = [];
  readonly uniforms: Uniforms;
  private lerper = new Lerper();
  current = 0;

  constructor(common: Uniforms, works: Work[]) {
    super();
    this.uniforms = merge(common, { uScrollVelocity: { value: 0 } });
    const geometry = createThumbnailGeometry();
    for (const w of works) {
      const t = new Thumb(this.uniforms, w, geometry);
      this.thumbs.push(t);
      this.add(t);
    }
  }

  get meshes() {
    return this.thumbs.map((t) => t.mesh);
  }

  update(f: Frame, progress: number) {
    this.lerper.tick(f.adt);
    const n = this.thumbs.length;
    const o = this.lerper.set("progress", progress, 1) * (n + 1);
    const c = Math.round(o);
    const u = this.lerper.set("index", c - (c - o) * 0.4, 0.5);
    this.current = THREE.MathUtils.clamp(c - 1, 0, n - 1);
    const vel = this.lerper.set("velocity", this.lerper.velocity("progress") / 60, 0.5);
    this.uniforms.uScrollVelocity.value = vel;
    const fadeIn = Math.min(1, u * 2);
    const fadeOut = Math.min(1, (n + 1 - u) * 2);
    this.thumbs.forEach((t, i) => {
      const x = i + 1 - u;
      t.position.x = Math.sin(x) * 11;
      t.position.z = Math.cos(x) * 5 - 6;
      t.position.y = -x;
      t.rotation.y = x * 0.6;
      t.scale.setScalar(0.9 + 0.1 * f.spWeight + 0.2 * (1 - Math.min(1, Math.abs(x))));
      t.setAlpha((1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.8, 2.5)) * fadeIn * fadeOut);
      t.update(f.adt);
    });
  }
}

/** Pattern texture helpers reused by the service background. */
export function makePattern(renderer: THREE.WebGLRenderer, common: Uniforms, frag: string, size = 512) {
  return new ProceduralTexture(renderer, frag, merge(common), new THREE.Vector2(size, size));
}

export { QUAD_VERT, state };
