import * as THREE from "three";
import { GPUCompute } from "./compute";
import { ADVECT, CURL, DIVERGENCE, GRADIENT_SUBTRACT, PRESSURE, VELOCITY } from "./shaders/fluids";

export class StableFluids {
  readonly parameter = {
    solverIteration: 4,
    screenAspect: 1,
    pointerSize: 0.1,
    curl: 0.02,
    velocityAttenuation: 0.99,
    pressureAttenuation: 0,
  };
  private gc: GPUCompute;
  private kernels;
  private fluidData;
  private curlData;
  private tmp = new THREE.Vector2();

  constructor(renderer: THREE.WebGLRenderer) {
    this.gc = new GPUCompute(renderer, new THREE.Vector2(256, 144));
    this.kernels = {
      curl: this.gc.createKernel(CURL, { dataTex: { value: null }, curl: { value: this.parameter.curl } }),
      divergence: this.gc.createKernel(DIVERGENCE, { dataTex: { value: null } }),
      velocity: this.gc.createKernel(VELOCITY, {
        dataTex: { value: null },
        curlTex: { value: null },
        pointerPos: { value: new THREE.Vector2(0.5, 0.5) },
        pointerVec: { value: new THREE.Vector2() },
        screenAspect: { value: 1 },
        pointerSize: { value: this.parameter.pointerSize },
      }),
      gradientSubtract: this.gc.createKernel(GRADIENT_SUBTRACT, { dataTex: { value: null } }),
      pressure: this.gc.createKernel(PRESSURE, { dataTex: { value: null } }),
      advect: this.gc.createKernel(ADVECT, {
        dataTex: { value: null },
        velocityAttenuation: { value: this.parameter.velocityAttenuation },
        pressureAttenuation: { value: this.parameter.pressureAttenuation },
      }),
    };
    this.fluidData = this.gc.createData();
    this.curlData = this.gc.createData();
  }

  get texture() {
    return this.fluidData.buffer.texture;
  }

  /** pointer in NDC (-1..1), velocity in NDC units per frame-ish */
  setPointer(pos: THREE.Vector2, vel: THREE.Vector2) {
    const k = this.kernels.velocity.uniforms;
    (k.pointerPos.value as THREE.Vector2).set(pos.x * 0.5 + 0.5, pos.y * 0.5 + 0.5);
    this.tmp.copy(vel);
    this.tmp.x = Math.sign(this.tmp.x) * Math.pow(Math.abs(this.tmp.x), 1.6);
    this.tmp.y = Math.sign(this.tmp.y) * Math.pow(Math.abs(this.tmp.y), 1.6);
    const pv = k.pointerVec.value as THREE.Vector2;
    pv.x += this.tmp.x;
    pv.y -= this.tmp.y;
    pv.clampScalar(-1, 1);
  }

  update() {
    const k = this.kernels;
    const p = this.parameter;
    k.curl.uniforms.curl.value = p.curl;
    k.velocity.uniforms.screenAspect.value = p.screenAspect;
    k.velocity.uniforms.pointerSize.value = p.pointerSize;
    k.advect.uniforms.velocityAttenuation.value = p.velocityAttenuation;
    k.advect.uniforms.pressureAttenuation.value = p.pressureAttenuation;

    k.curl.uniforms.dataTex.value = this.fluidData.buffer.texture;
    this.gc.compute(k.curl, this.curlData);
    k.velocity.uniforms.dataTex.value = this.fluidData.buffer.texture;
    k.velocity.uniforms.curlTex.value = this.curlData.buffer.texture;
    this.gc.compute(k.velocity, this.fluidData);
    k.divergence.uniforms.dataTex.value = this.fluidData.buffer.texture;
    this.gc.compute(k.divergence, this.fluidData);
    for (let i = 0; i < p.solverIteration; i++) {
      k.pressure.uniforms.dataTex.value = this.fluidData.buffer.texture;
      this.gc.compute(k.pressure, this.fluidData);
    }
    k.gradientSubtract.uniforms.dataTex.value = this.fluidData.buffer.texture;
    this.gc.compute(k.gradientSubtract, this.fluidData);
    k.advect.uniforms.dataTex.value = this.fluidData.buffer.texture;
    this.gc.compute(k.advect, this.fluidData);
    (k.velocity.uniforms.pointerVec.value as THREE.Vector2).multiplyScalar(0.5);
  }

  resize(size: THREE.Vector2) {
    this.parameter.screenAspect = size.x / size.y;
    this.gc.resize(size);
  }

  dispose() {
    this.gc.dispose();
  }
}
