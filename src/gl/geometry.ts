import * as THREE from "three";

/**
 * The letter "A" as a slab: a triangle with a triangular counter, two feet and a shallow recess
 * between them, extruded with a small bevel. Width 1, height ~1.2, depth 0.3 (the proportions of
 * a cast display letter, deep enough to refract).
 */
export function createLetterA(depth = 0.3) {
  const w = 0.5;
  const top = 0.62;
  const bottom = -0.58;
  const foot = 0.17; // width of each foot
  const recess = 0.045; // how far the bottom edge lifts between the feet

  const outer = new THREE.Shape();
  outer.moveTo(0, top);
  outer.lineTo(w, bottom);
  outer.lineTo(w - foot, bottom);
  outer.lineTo(w - foot - 0.04, bottom + recess);
  outer.lineTo(-(w - foot - 0.04), bottom + recess);
  outer.lineTo(-(w - foot), bottom);
  outer.lineTo(-w, bottom);
  outer.closePath();

  const hole = new THREE.Path();
  const hTop = 0.14;
  const hBottom = -0.22;
  const hHalf = 0.22;
  hole.moveTo(0, hTop);
  hole.lineTo(-hHalf, hBottom);
  hole.lineTo(hHalf, hBottom);
  hole.closePath();
  outer.holes.push(hole);

  const geometry = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A quad lying exactly on the long left face of the letter, used as the "side screen". Built from
 * the letter's own bounding box so it tracks the geometry: the face runs from the apex to the
 * left foot, spans the full depth, and sits a hair outside the surface.
 */
export function createSideScreen(letter: THREE.BufferGeometry) {
  letter.computeBoundingBox();
  const bb = letter.boundingBox!;
  const apex = new THREE.Vector3(0, bb.max.y, 0);
  const foot = new THREE.Vector3(bb.min.x, bb.min.y, 0);
  const depth = bb.max.z - bb.min.z;
  const up = apex.clone().sub(foot);
  const len = up.length();
  up.normalize();
  const normal = new THREE.Vector3(up.y, -up.x, 0); // outward, pointing left
  if (normal.x > 0) normal.negate();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize(); // along z
  const bevel = 0.014;
  const geo = new THREE.PlaneGeometry(depth - bevel * 2, len - bevel * 3, 1, 32);
  const m = new THREE.Matrix4().makeBasis(right, up, normal);
  const mid = apex.clone().add(foot).multiplyScalar(0.5).add(normal.clone().multiplyScalar(0.004));
  m.setPosition(mid);
  geo.applyMatrix4(m);
  return geo;
}

/**
 * Instanced quadtree tiles: the unit square is split at random into 1..4 levels; each leaf
 * becomes one box instance with its centre, size, a random id vector and its depth.
 */
export function createQuadTreeGeometry(seed = Math.random()) {
  let s = seed * 1e6;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const leaves: { x: number; y: number; w: number; h: number; d: number }[] = [];
  const split = (x: number, y: number, w: number, h: number, d: number) => {
    const chance = d === 0 ? 1 : d === 1 ? 0.85 : d === 2 ? 0.5 : 0.2;
    if (d < 4 && rnd() < chance) {
      const hw = w / 2;
      const hh = h / 2;
      split(x, y, hw, hh, d + 1);
      split(x + hw, y, hw, hh, d + 1);
      split(x, y + hh, hw, hh, d + 1);
      split(x + hw, y + hh, hw, hh, d + 1);
    } else {
      leaves.push({ x, y, w, h, d });
    }
  };
  split(0, 0, 1, 1, 0);

  const box = new THREE.BoxGeometry(1, 1, 0.012);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  geo.setAttribute("uv", box.getAttribute("uv"));
  geo.setIndex(box.getIndex());
  const n = leaves.length;
  const pos = new Float32Array(n * 3);
  const scale = new Float32Array(n * 2);
  const id = new Float32Array(n * 4);
  const depth = new Float32Array(n);
  leaves.forEach((l, i) => {
    pos[i * 3] = l.x + l.w / 2 - 0.5;
    pos[i * 3 + 1] = l.y + l.h / 2 - 0.5;
    pos[i * 3 + 2] = 0;
    scale[i * 2] = l.w;
    scale[i * 2 + 1] = l.h;
    id[i * 4] = rnd();
    id[i * 4 + 1] = rnd() * 2 - 1;
    id[i * 4 + 2] = rnd();
    id[i * 4 + 3] = rnd();
    depth[i] = l.d;
  });
  geo.setAttribute("instancePosition", new THREE.InstancedBufferAttribute(pos, 3));
  geo.setAttribute("instanceScale", new THREE.InstancedBufferAttribute(scale, 2));
  geo.setAttribute("instanceID", new THREE.InstancedBufferAttribute(id, 4));
  geo.setAttribute("instanceDepth", new THREE.InstancedBufferAttribute(depth, 1));
  geo.instanceCount = n;
  return geo;
}

/** A 16:9 slab for the works thumbnails, bent by the vertex shader. */
export function createThumbnailGeometry() {
  const w = 8;
  const h = w / (16 / 9);
  return new THREE.BoxGeometry(w, h, 0.1, 32, 2, 1);
}
