import * as THREE from "three";
import { QUAD_VERT } from "./shaders/common";

type Data = { buffer: THREE.WebGLRenderTarget };
type Kernel = { material: THREE.ShaderMaterial; uniforms: Record<string, THREE.IUniform> };

const isAppleGPU = () =>
  /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Ping-pong float render targets driven by fullscreen fragment "kernels". */
export class GPUCompute {
  readonly dataSize: THREE.Vector2;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private mesh: THREE.Mesh;
  private temp: Data;
  private targets: THREE.WebGLRenderTarget[] = [];

  constructor(private renderer: THREE.WebGLRenderer, size: THREE.Vector2) {
    this.dataSize = size.clone();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene.add(this.mesh);
    this.temp = this.createData();
  }

  createData(): Data {
    const rt = new THREE.WebGLRenderTarget(this.dataSize.x, this.dataSize.y, {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: isAppleGPU() ? THREE.HalfFloatType : THREE.FloatType,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.targets.push(rt);
    return { buffer: rt };
  }

  createKernel(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): Kernel {
    const all = { ...uniforms, dataSize: { value: this.dataSize } };
    const material = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader, uniforms: all });
    return { material, uniforms: all };
  }

  compute(kernel: Kernel, data: Data) {
    this.mesh.material = kernel.material;
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.temp.buffer);
    this.renderer.render(this.scene, this.camera);
    const t = data.buffer;
    data.buffer = this.temp.buffer;
    this.temp.buffer = t;
    this.renderer.setRenderTarget(prev);
  }

  resize(size: THREE.Vector2) {
    this.dataSize.copy(size);
    for (const rt of this.targets) rt.setSize(size.x, size.y);
  }

  dispose() {
    this.mesh.geometry.dispose();
    for (const rt of this.targets) rt.dispose();
  }
}

/** A texture rendered from a fragment shader, refreshed on demand. */
export class ProceduralTexture {
  readonly target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private material: THREE.ShaderMaterial;

  constructor(
    private renderer: THREE.WebGLRenderer,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
    size: THREE.Vector2,
    options: THREE.RenderTargetOptions = {},
  ) {
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
      stencilBuffer: false,
      ...options,
    });
    this.material = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader, uniforms });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  get texture() {
    return this.target.texture;
  }

  get uniforms() {
    return this.material.uniforms;
  }

  render() {
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(prev);
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
  }
}
