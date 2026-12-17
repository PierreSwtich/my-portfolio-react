import type { GL } from "./pipeline";

/** Tweakpane, only with `?debug` in the URL. Loaded on demand so it never ships in the hot path. */
export async function mountDebug(gl: GL) {
  const { Pane } = await import("tweakpane");
  const pane = new Pane({ title: "Glass A" }) as any;
  const f = pane.addFolder({ title: "Material" });
  f.addBinding(gl.logo.params, "roughness", { min: 0, max: 1, step: 0.01 });
  f.addBinding(gl.logo.params, "noiseScale", { min: 0.1, max: 20, step: 0.1 });
  f.addBinding(gl.logo.params, "screenNoiseScale", { min: 0.1, max: 5, step: 0.1 });
  const fl = pane.addFolder({ title: "Fluids" });
  fl.addBinding(gl.fluids.parameter, "curl", { min: 0, max: 0.2, step: 0.001 });
  fl.addBinding(gl.fluids.parameter, "velocityAttenuation", { min: 0.9, max: 1, step: 0.001 });
  fl.addBinding(gl.fluids.parameter, "solverIteration", { min: 1, max: 12, step: 1 });
  const el = pane.element;
  el.style.position = "fixed";
  el.style.right = "16px";
  el.style.bottom = "16px";
  el.style.zIndex = "1000";
  document.body.appendChild(el);
}
