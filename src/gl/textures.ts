import * as THREE from "three";

/** Draws a word on a transparent canvas and returns it as a texture plus its aspect ratio. */
export function createWordmarkTexture(text: string, font = "700 300px Barlow, sans-serif", letterSpacing = 0.04) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  const size = 300;
  const spacing = size * letterSpacing;
  let width = 0;
  for (const ch of text) width += ctx.measureText(ch).width + spacing;
  width -= spacing;
  canvas.width = Math.ceil(width + size * 0.2);
  canvas.height = Math.ceil(size * 1.1);
  ctx.font = font;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  let x = size * 0.1;
  for (const ch of text) {
    ctx.fillText(ch, x, canvas.height / 2);
    x += ctx.measureText(ch).width + spacing;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { texture: tex, aspect: canvas.width / canvas.height };
}

/** A repeating band of a word, used for the orbiting "WORKS" title. */
export function createBandTexture(text: string, font = "700 220px Barlow, sans-serif") {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  const gap = 120;
  const tw = ctx.measureText(text).width;
  canvas.width = Math.ceil(tw + gap);
  canvas.height = 260;
  ctx.font = font;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, gap / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A poster for a work without a screenshot: two hues blended with a diagonal, the title set
 * large, the tags small. Replaced by the real image as soon as one exists.
 */
export function createPosterTexture(title: string, meta: string, hue: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  g.addColorStop(0, `oklch(0.32 0.09 ${hue[0]})`);
  g.addColorStop(1, `oklch(0.22 0.08 ${hue[1]})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "600 88px Barlow, sans-serif";
  ctx.textBaseline = "alphabetic";
  const words = title.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > canvas.width - 200 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, 100, 300 + i * 100));
  ctx.font = "400 30px 'IBM Plex Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(meta, 100, canvas.height - 100);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

/** A procedural environment cube: a dark studio with one broad soft light and a floor gradient. */
export function createEnvironmentCube() {
  const size = 128;
  const faces: HTMLCanvasElement[] = [];
  const make = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    draw(ctx);
    faces.push(c);
  };
  const dark = (ctx: CanvasRenderingContext2D, top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  // px, nx: side walls with a soft vertical light bar
  make((ctx) => {
    dark(ctx, "#3a3d4a", "#0a0b12");
    const g = ctx.createLinearGradient(0, 0, size, 0);
    g.addColorStop(0.2, "rgba(255,255,255,0)");
    g.addColorStop(0.3, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0)");
    g.addColorStop(0.65, "rgba(200,220,255,0)");
    g.addColorStop(0.75, "rgba(200,220,255,0.8)");
    g.addColorStop(0.85, "rgba(200,220,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  make((ctx) => {
    dark(ctx, "#2c2f3a", "#0a0b12");
    const g = ctx.createLinearGradient(0, 0, size, 0);
    g.addColorStop(0.45, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,0.9)");
    g.addColorStop(0.65, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  // py: ceiling with a bright soft box
  make((ctx) => {
    dark(ctx, "#5a5e70", "#2a2c36");
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  // ny: floor
  make((ctx) => dark(ctx, "#0a0b10", "#000000"));
  // pz, nz
  make((ctx) => {
    dark(ctx, "#343848", "#0a0b12");
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0.3, "rgba(120,140,255,0)");
    g.addColorStop(0.5, "rgba(170,190,255,0.9)");
    g.addColorStop(0.7, "rgba(120,140,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  make((ctx) => dark(ctx, "#2a2d3a", "#0a0b12"));
  const tex = new THREE.CubeTexture(faces);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** The blueprint: construction lines, circles and the A outline on black, shown while loading. */
export function createBlueprintTexture(size = 1024) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  const cx = size / 2;
  const cy = size / 2;
  const line = (x1: number, y1: number, x2: number, y2: number, dash: number[] = []) => {
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const circle = (r: number, dash: number[] = []) => {
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  circle(size * 0.3, [3, 6]);
  circle(size * 0.19, [3, 6]);
  line(0, cy - size * 0.3, size, cy - size * 0.3);
  line(0, cy + size * 0.12, size, cy + size * 0.12);
  line(0, cy + size * 0.16, size, cy + size * 0.16);
  line(cx - size * 0.25, 0, cx - size * 0.25, size);
  line(cx + size * 0.25, 0, cx + size * 0.25, size);
  line(cx, 0, cx, size, [2, 8]);
  // the A diagonals
  for (const o of [-6, 0, 6]) {
    line(cx + o, cy - size * 0.33, cx - size * 0.3 + o, size);
    line(cx + o, cy - size * 0.33, cx + size * 0.3 + o, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
