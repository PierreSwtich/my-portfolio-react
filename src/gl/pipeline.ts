import * as THREE from "three";
import { Animator } from "@/lib/animator";
import { Easings } from "@/lib/easings";
import { Lerper } from "@/lib/lerper";
import { state } from "@/lib/state";
import { works } from "@/content/works";
import { site } from "@/content/site";
import { ProceduralTexture } from "./compute";
import { StableFluids } from "./fluids";
import { GlassLogo, Grid, Tiles, Wordmark, WorksRing, WorksTitle, type Frame, type Uniforms } from "./objects";
import { NOISE_FRAG } from "./shaders/noise";
import { QUAD_VERT } from "./shaders/common";
import { BLOOM_BLUR_FRAG, BLOOM_BRIGHT_FRAG, COMPOSITE_FRAG, COPY_FRAG, FINAL_FRAG, MIXER_FRAG } from "./shaders/post";
import { createBlueprintTexture, createEnvironmentCube, createWordmarkTexture } from "./textures";

const merge = (...sets: Uniforms[]): Uniforms => Object.assign({}, ...sets);

class Pass extends THREE.ShaderMaterial {
  renderTarget: THREE.WebGLRenderTarget | null;
  resolution = new THREE.Vector2(1, 1);
  resolutionInv = new THREE.Vector2(1, 1);
  constructor(opts: { fragmentShader: string; uniforms?: Uniforms; defines?: Record<string, string>; renderTarget?: THREE.WebGLRenderTarget | null; ratio?: number; passThrough?: boolean }) {
    const uniforms = merge(opts.uniforms ?? {}, { uResolution: { value: new THREE.Vector2(1, 1) }, uResolutionInv: { value: new THREE.Vector2(1, 1) }, uBackBuffer: { value: null } });
    super({ vertexShader: QUAD_VERT, fragmentShader: opts.fragmentShader, uniforms, defines: opts.defines ?? {}, depthTest: false, depthWrite: false });
    this.renderTarget = opts.renderTarget === undefined ? new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }) : opts.renderTarget;
    this.resolution = uniforms.uResolution.value;
    this.resolutionInv = uniforms.uResolutionInv.value;
    this.ratio = opts.ratio ?? 1;
    this.passThrough = opts.passThrough ?? false;
  }
  ratio: number;
  passThrough: boolean;
  resize(size: THREE.Vector2) {
    this.resolution.copy(size).multiplyScalar(this.ratio).floor();
    this.resolutionInv.set(1 / this.resolution.x, 1 / this.resolution.y);
    this.renderTarget?.setSize(this.resolution.x, this.resolution.y);
  }
}

class PostProcess {
  private scene = new THREE.Scene();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private camera = new THREE.Camera();
  constructor(private renderer: THREE.WebGLRenderer, readonly passes: Pass[]) {
    this.scene.add(this.quad);
  }
  render(input: THREE.Texture | null) {
    const prev = this.renderer.getRenderTarget();
    const autoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    let back = input;
    for (const pass of this.passes) {
      this.quad.material = pass;
      pass.uniforms.uBackBuffer.value = back;
      this.renderer.setRenderTarget(pass.renderTarget);
      this.renderer.render(this.scene, this.camera);
      if (!pass.passThrough && pass.renderTarget) back = pass.renderTarget.texture;
    }
    this.renderer.setRenderTarget(prev);
    this.renderer.autoClear = autoClear;
  }
  resize(size: THREE.Vector2) {
    for (const p of this.passes) p.resize(size);
  }
  get output() {
    for (let i = this.passes.length - 1; i >= 0; i--) if (!this.passes[i].passThrough && this.passes[i].renderTarget) return this.passes[i].renderTarget!.texture;
    return null;
  }
}

const lerpMatrix = (a: THREE.Matrix4, b: THREE.Matrix4, t: number, out: THREE.Matrix4) => {
  const ea = a.elements;
  const eb = b.elements;
  const eo = out.elements;
  for (let i = 0; i < 16; i++) eo[i] = ea[i] + (eb[i] - ea[i]) * t;
  return out;
};

/**
 * Owns every scene, render target and pass. One `update(dt)` per frame: pointer → fluids,
 * noise, the four scenes into their targets, the post chain, and the final composite to screen.
 */
export class GL {
  readonly common: Uniforms;
  readonly camera: THREE.PerspectiveCamera;
  readonly animator = new Animator();
  readonly lerper = new Lerper();
  readonly logo: GlassLogo;
  readonly tiles: Tiles;
  readonly ring: WorksRing;
  readonly fluids: StableFluids;
  spWeight = 0;
  private resolution = new THREE.Vector2(1, 1);
  private noise: ProceduralTexture;
  private mainScene = new THREE.Scene();
  private logoScene = new THREE.Scene();
  private lightScene = new THREE.Scene();
  private serviceScene = new THREE.Scene();
  private thumbScene = new THREE.Scene();
  private grid: Grid;
  private lightGrid: Grid;
  private serviceGrid: Grid;
  private wordmark: Wordmark;
  private worksTitle: WorksTitle;
  private rtBg: THREE.WebGLRenderTarget;
  private rtMain: THREE.WebGLRenderTarget;
  private rtLight: THREE.WebGLRenderTarget;
  private rtService: THREE.WebGLRenderTarget;
  private rtThumb: THREE.WebGLRenderTarget;
  private copyPass: Pass;
  private mixer: Pass;
  private scenePost: PostProcess;
  private finalPost: PostProcess;
  private composite: Pass;
  private final: Pass;
  private orthoProjection = new THREE.Matrix4();
  private mouse = new THREE.Vector2();
  private mouseOffset = new THREE.Vector2();
  private time = 0;
  private cameraBase = new THREE.Vector3(0, 0, 10);
  private pointerPrev = new THREE.Vector2();
  private worksTextureIndex = -1;
  private unsubscribe: () => void;

  constructor(readonly renderer: THREE.WebGLRenderer) {
    // every pass is a hand-written shader: keep colours raw end to end, no sRGB round trips
    THREE.ColorManagement.enabled = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setPixelRatio(1);
    renderer.autoClear = true;
    this.animator.add("transition", 0);
    this.animator.add("loaded", 0, Easings.easeOutCubic);
    this.animator.add("kvZoom", 1);
    this.animator.add("brightness", 1, Easings.easeInOutCubic);

    this.common = {
      uScreenResolution: { value: new THREE.Vector2(1, 1) },
      uScreenAspectRatio: { value: 1 },
      uTime: { value: 0 },
      uFluidsTex: { value: null },
      uNoiseTex: { value: null },
      uTransition: this.animator.box("transition"),
      uLoaded: this.animator.box("loaded"),
      uSPWeight: { value: 0 },
    };

    this.fluids = new StableFluids(renderer);
    this.common.uFluidsTex.value = this.fluids.texture;
    this.noise = new ProceduralTexture(renderer, NOISE_FRAG, merge(this.common), new THREE.Vector2(64, 64), { type: THREE.FloatType });
    this.common.uNoiseTex.value = this.noise.texture;

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
    this.camera.position.copy(this.cameraBase);
    this.camera.userData.basePos = this.cameraBase.clone();
    this.camera.userData.baseFov = 35;

    const half = { type: THREE.HalfFloatType, depthBuffer: true };
    this.rtBg = new THREE.WebGLRenderTarget(1, 1, half);
    this.rtMain = new THREE.WebGLRenderTarget(1, 1, half);
    this.rtLight = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    this.rtService = new THREE.WebGLRenderTarget(1, 1, half);
    this.rtThumb = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });

    const envMap = createEnvironmentCube();
    const wordmarkTex = createWordmarkTexture(site.initial === "A" ? "ADAM" : site.name.split(" ")[0].toUpperCase());

    // main (dark) scene: curved grid, tiles, wordmark, orbiting title
    this.grid = new Grid("light", "round", this.common);
    this.tiles = new Tiles(renderer, this.common, wordmarkTex, new WorksTitle(this.common, "WORKS").uniforms.uTex.value as THREE.Texture);
    this.wordmark = new Wordmark(this.common, "ADAM");
    this.wordmark.position.set(0, 0, -15);
    this.worksTitle = new WorksTitle(this.common, "WORKS");
    this.mainScene.add(this.grid, this.tiles, this.wordmark, this.worksTitle);
    this.mainScene.background = new THREE.Color(0x000000);

    // the letter, refracting what the main scene rendered
    this.logo = new GlassLogo(this.common, this.rtBg.texture, envMap, this.noise.texture, this.rtService.texture);
    this.logo.scale.setScalar(4.1);
    this.logo.position.set(0, 0.25, 0);
    this.logoScene.add(this.logo);

    // light scene: paper, flat dark grid, the outline and the side screen
    // the composite multiplies by 1.3, so this lands at the pale paper of the tokens
    this.lightScene.background = new THREE.Color(0xa9aeb2);
    this.lightGrid = new Grid("dark", "flat", this.common, true);
    this.lightScene.add(this.lightGrid, this.logo.outline);

    // service scene: black, perspective grid with large plus-marks
    this.serviceScene.background = new THREE.Color(0x000000);
    this.serviceGrid = new Grid("light", "flat", this.common);
    // a wall seen at an angle: lines converge to the right, as a corridor would
    this.serviceGrid.rotation.set(-0.35, 0.75, 0);
    this.serviceGrid.scale.set(3, 2.2, 1);
    this.serviceGrid.position.set(4, 0, -6);
    this.serviceScene.add(this.serviceGrid);

    // thumbnails, rendered with alpha and laid over everything at the end
    this.ring = new WorksRing(this.common, works);
    this.ring.position.set(0, 0, 0);
    this.thumbScene.add(this.ring);
    state.worksCount = works.length;

    // post chain
    this.copyPass = new Pass({ fragmentShader: COPY_FRAG, renderTarget: this.rtMain });
    this.mixer = new Pass({
      fragmentShader: MIXER_FRAG,
      renderTarget: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
      uniforms: merge(this.common, {
        uMainTex: { value: this.rtMain.texture },
        uLightTex: { value: this.rtLight.texture },
        uServiceTex: { value: this.rtService.texture },
        uVisibleLight: { value: 0 },
        uVisibleLightBlur: { value: 0 },
        uVisibleService: { value: 0 },
        uVisibleServiceBlur: { value: 0 },
      }),
    });
    const bright = new Pass({ fragmentShader: BLOOM_BRIGHT_FRAG, uniforms: merge(this.common, { threshold: { value: 0.9 } }), passThrough: true });
    const count = 3;
    const weights = this.gauss(count);
    const blurs: Pass[] = [];
    const bloomTextures: THREE.Texture[] = [];
    let src = bright.renderTarget!.texture;
    let div = 4;
    for (let i = 0; i < count; i++) {
      const v = new Pass({ fragmentShader: BLOOM_BLUR_FRAG, uniforms: merge(this.common, { uWeights: { value: weights }, uIsVertical: { value: true }, uBloomBackBuffer: { value: src } }), defines: { GAUSS_WEIGHTS: String(count) }, ratio: 1 / div, passThrough: true });
      const h = new Pass({ fragmentShader: BLOOM_BLUR_FRAG, uniforms: merge(this.common, { uWeights: { value: weights }, uIsVertical: { value: false }, uBloomBackBuffer: { value: v.renderTarget!.texture } }), defines: { GAUSS_WEIGHTS: String(count) }, ratio: 1 / div, passThrough: true });
      blurs.push(v, h);
      bloomTextures.push(h.renderTarget!.texture);
      src = h.renderTarget!.texture;
      div *= 2;
    }
    this.composite = new Pass({
      fragmentShader: COMPOSITE_FRAG,
      uniforms: merge(this.common, { uBloom0: { value: bloomTextures[0] }, uBloom1: { value: bloomTextures[1] }, uBloom2: { value: bloomTextures[2] }, uBrightness: this.animator.box("brightness") }),
    });
    this.final = new Pass({
      fragmentShader: FINAL_FRAG,
      renderTarget: null,
      uniforms: merge(this.common, { uThumbTex: { value: this.rtThumb.texture }, uLoadingTex: { value: createBlueprintTexture() } }),
    });
    this.scenePost = new PostProcess(renderer, [this.mixer, bright, ...blurs, this.composite]);
    this.finalPost = new PostProcess(renderer, [this.final]);

    this.unsubscribe = state.onSection((name) => this.changeSection(name));
    this.changeSection(state.section);
  }

  private gauss(n: number) {
    const w = new Array<number>(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = 1 + 2 * i;
      let g = Math.exp((-0.5 * x * x) / 100);
      w[i] = g;
      if (i > 0) g *= 2;
      sum += g;
    }
    return w.map((v) => v / sum);
  }

  changeSection(name: string) {
    const base = name.replace(/_(intro|outro|in|out)$/, "");
    this.logo.changeSection(name in { works_intro: 1, works: 1, kv: 1 } ? name : base);
    this.tiles.changeSection(name);
    this.wordmark.changeSection(name);
    this.animator.animate("kvZoom", name === "kv" ? 1 : 0, 1);
  }

  onLoaded(immediate = false) {
    this.animator.animate("loaded", 1, immediate ? 0 : 3);
  }

  resize(width: number, height: number) {
    this.resolution.set(Math.max(1, width), Math.max(1, height));
    const aspect = width / height;
    const wide = 16 / 9;
    const tall = 9 / 16;
    this.spWeight = THREE.MathUtils.clamp((wide - aspect) / (wide - tall), 0, 1);
    this.common.uSPWeight.value = this.spWeight;
    this.common.uScreenAspectRatio.value = aspect;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const res = this.resolution.clone().multiplyScalar(dpr).floor();
    (this.common.uScreenResolution.value as THREE.Vector2).copy(res);
    this.renderer.setSize(res.x, res.y, false);
    this.camera.aspect = aspect;
    this.camera.userData.baseFov = 35 + (1 / aspect) * 18;
    this.camera.fov = this.camera.userData.baseFov;
    this.camera.updateProjectionMatrix();
    const h = 2 * this.cameraBase.z * Math.tan(THREE.MathUtils.degToRad(this.camera.userData.baseFov) / 2);
    const w = h * aspect;
    this.orthoProjection.makeOrthographic(-w / 2, w / 2, h / 2, -h / 2, 0.1, 1000);
    for (const rt of [this.rtBg, this.rtMain, this.rtLight, this.rtService, this.rtThumb]) rt.setSize(res.x, res.y);
    this.scenePost.resize(res);
    this.finalPost.resize(res);
    this.copyPass.resize(res);
    const fluidSize = new THREE.Vector2(256, 256);
    if (aspect < 1) fluidSize.x = Math.floor(256 * aspect);
    else fluidSize.y = Math.floor(256 / aspect);
    this.fluids.resize(fluidSize);
    this.grid.resize(this.camera);
    this.lightGrid.resize(this.camera);
    this.serviceGrid.resize(this.camera);
    this.tiles.resize(this.camera);
    this.ring.position.set(0, 0.8 * this.spWeight, 0);
    this.ring.scale.setScalar(1 - 0.4 * this.spWeight);
    this.logo.position.set(0, 0.25 + 0.6 * this.spWeight, 0);
    this.wordmark.scale.setScalar(1 - 0.45 * this.spWeight);
    this.wordmark.position.set(0, 1 * this.spWeight, -15);
  }

  update(rawDt: number) {
    // simulation steps are capped (fluids, spins) but tweens and lerps follow wall-clock time,
    // so a throttled tab does not stretch a 3 s reveal into a minute
    const dt = Math.min(rawDt, 1 / 30);
    const adt = Math.min(rawDt, 0.5);
    this.time += dt;
    this.common.uTime.value = this.time;
    this.animator.update(adt);
    this.lerper.tick(adt);
    const p = state.progress;

    // pointer → fluids and logo hover
    const px = state.pointer.x;
    const py = state.pointer.y;
    const sx = this.lerper.set("px", px, 1);
    const sy = this.lerper.set("py", py, 1);
    const vx = this.lerper.set("pvx", (sx - this.pointerPrev.x) / Math.max(dt, 1e-3) / 60, 2);
    const vy = this.lerper.set("pvy", -(sy - this.pointerPrev.y) / Math.max(dt, 1e-3) / 60, 2);
    this.pointerPrev.set(sx, sy);
    if (state.pointer.has && !state.reducedMotion) {
      this.fluids.setPointer(new THREE.Vector2(sx, sy), new THREE.Vector2(vx, vy));
      this.logo.hover(px, py);
    }
    this.fluids.update();
    this.noise.render();

    // camera: parallax, hero zoom, projection lerp toward ortho in the works outro
    const outro = this.lerper.set("worksOutro", p.worksOutro, 1);
    this.mouse.set(px, py).multiplyScalar(0.5 * (1 - outro));
    this.mouseOffset.lerp(this.mouse, Math.min(1, 3 * dt));
    const zoom = this.animator.get("kvZoom");
    this.camera.position.set(this.cameraBase.x + this.mouseOffset.x, this.cameraBase.y + this.mouseOffset.y, this.cameraBase.z - zoom * 0.5);
    this.camera.fov = this.camera.userData.baseFov - zoom * 4;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0, 0);
    const persp = this.camera.projectionMatrix.clone();
    lerpMatrix(persp, this.orthoProjection, outro, this.camera.projectionMatrix);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();

    const frame: Frame = { dt, adt, time: this.time, spWeight: this.spWeight, camera: this.camera };
    const worksVisible = this.lerper.set("worksVisible", state.section === "works" || state.section === "works_outro" ? 1 : 0, 0.8);
    const titleProgress = this.lerper.set("worksTitle", p.worksIntro, 0.3);
    this.worksTitle.setProgress(titleProgress);
    this.tiles.uniforms.uWorksTitleProgress.value = titleProgress;
    this.tiles.uniforms.uWorksVisible.value = worksVisible * (1 - outro);
    this.tiles.uniforms.uHideQuad.value = this.lerper.set("hideQuad", state.section === "kv" ? 0 : 1, 0.6);
    this.tiles.update(frame);
    this.wordmark.update(frame);
    this.grid.setScroll(this.lerper.set("gridScroll", p.works * 2, 1));
    const visibleLight = this.lerper.set("light", p.missionIn, 1.5);
    const visibleVision = this.lerper.set("vision", p.vision, 1);
    const visibleService = this.lerper.set("service", p.service > 0 || state.section === "service" || state.section === "contact" || state.section === "footer" ? 1 : p.serviceIn, 0.5);
    // the side screen grows into a full-screen quad (serviceRotate) while its picture resolves from
    // noise to the service render (serviceIn); the mixer cuts to the service scene once that is done
    this.logo.update(frame, { lenisVelocity: state.lenisVelocity, vision: visibleVision, serviceIn: visibleService, serviceRotate: p.serviceIn });
    this.ring.update(frame, p.works);
    if (this.ring.current !== this.worksTextureIndex) {
      this.worksTextureIndex = this.ring.current;
      const t = this.ring.thumbs[this.ring.current];
      if (t) this.tiles.setWorkTexture(t.texture, t.aspect);
      state.currentWork = this.ring.current;
    }
    this.ring.visible = state.section.startsWith("works") || visibleLight < 0.99;

    this.render(visibleLight, visibleVision, visibleService);
  }

  private render(visibleLight: number, visibleVision: number, visibleService: number) {
    const r = this.renderer;
    const cam = this.camera;
    r.setClearAlpha(1);
    if (visibleLight < 0.99) {
      // background first, then the letter refracting it
      r.setRenderTarget(this.rtBg);
      r.clear();
      r.render(this.mainScene, cam);
      r.setRenderTarget(this.rtMain);
      r.clear();
      this.copyPass.uniforms.uBackBuffer.value = this.rtBg.texture;
      r.autoClear = false;
      this.blit(this.copyPass, this.rtMain);
      r.render(this.logoScene, cam);
      r.autoClear = true;
    }
    if (visibleVision > 0.01 || visibleService > 0.001) {
      r.setRenderTarget(this.rtService);
      r.clear();
      r.render(this.serviceScene, cam);
    }
    if (visibleLight > 0.01 && visibleService < 0.9999) {
      r.setRenderTarget(this.rtLight);
      r.clear();
      r.render(this.lightScene, cam);
    }
    const m = this.mixer.uniforms;
    const d = visibleLight - m.uVisibleLight.value;
    const blurD = d - m.uVisibleLightBlur.value;
    m.uVisibleLightBlur.value += blurD * 0.5;
    m.uVisibleLight.value += d * 0.5;
    m.uVisibleService.value = visibleService;

    r.setRenderTarget(this.rtThumb);
    r.setClearAlpha(0);
    r.clear();
    r.render(this.thumbScene, cam);
    r.setClearAlpha(1);

    this.scenePost.render(this.rtMain.texture);
    this.finalPost.render(this.scenePost.output);
    r.setRenderTarget(null);
  }

  private blitScene = new THREE.Scene();
  private blitQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private blitCamera = new THREE.Camera();
  private blit(pass: Pass, target: THREE.WebGLRenderTarget) {
    if (!this.blitQuad.parent) this.blitScene.add(this.blitQuad);
    this.blitQuad.material = pass;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.blitScene, this.blitCamera);
  }

  dispose() {
    this.unsubscribe();
    this.fluids.dispose();
    this.noise.dispose();
    this.tiles.dispose();
    for (const rt of [this.rtBg, this.rtMain, this.rtLight, this.rtService, this.rtThumb]) rt.dispose();
  }
}
