import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GL } from "./pipeline";
import { state } from "@/lib/state";

/**
 * The single WebGL canvas, fixed behind the page. The pipeline owns the render loop; React
 * only mounts it, forwards pointer and resize, and tears it down.
 */
export function GLCanvas({ onReady }: { onReady?: (gl: GL) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
    let gl: GL;
    try {
      gl = new GL(renderer);
    } catch (e) {
      console.error("GL init failed", e);
      return;
    }
    const resize = () => {
      const parent = canvas.parentElement!;
      gl.resize(parent.clientWidth, parent.clientHeight);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement!);

    const onMove = (e: PointerEvent) => {
      state.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      state.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      state.pointer.has = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let raf = 0;
    let prev = performance.now();
    let visible = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const dt = (now - prev) / 1000;
      prev = now;
      gl.update(dt);
    };
    raf = requestAnimationFrame(loop);
    const onVis = () => {
      visible = document.visibilityState === "visible";
      prev = performance.now();
    };
    document.addEventListener("visibilitychange", onVis);
    onReady?.(gl);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      gl.dispose();
      renderer.dispose();
    };
  }, [onReady]);

  return <canvas ref={ref} className="gl-canvas" aria-hidden="true" />;
}
