# alche.studio, reverse engineering notes

Written 2026-12-17 from the live site, its bundles and its licence page. This is the reference the new
portfolio is rebuilt from. Nothing from Alche's assets (model, textures, images, sound, Lottie files) is
reused; only the technique is.

## Stack (from `meta generator`, bundles and `/license/`)

| Layer | What they use | What we use |
| --- | --- | --- |
| Framework | Astro 5.13, page transitions by Swup (fade, preload, head, scripts plugins) | Vite 8 + React 19 + TypeScript, single page, hash routes later if needed |
| 3D | three.js r177, custom `ShaderMaterial`s, one `WebGLRenderer` at pixel ratio 1, several `WebGLRenderTarget`s | three r177 through `@react-three/fiber` 9, same multi-target pipeline driven from one `useFrame` |
| Motion | GSAP 3.13 (ScrollTrigger, SplitText, ScrambleText), Lenis 1.3 smooth scroll, Lottie for the loading lines, their own `Animator` + `Lerper` helpers | GSAP 3.13 (now free with all plugins), Lenis, our own `Animator`/`Lerper` port, SVG + GSAP instead of Lottie |
| Debug | Tweakpane 4 + rotation plugin (left visible in production: "MainLogo Material", "MainLogo Quaternion") | Tweakpane behind `?debug` |
| Sound | Howler (BGM + SE, opt-in modal on first visit, muted by default) | Not in the first build (no audio material) |
| Fonts | Noto Sans JP, IBM Plex Sans JP, Roboto, IBM Plex Mono, Google Sans Code, Barlow, Share Tech, Anton, Bodoni (fontsource) + acumin-pro / kozuka (Typekit) | Barlow (titles) + IBM Plex Mono (labels, nav, dates, tags), both from fontsource |
| Content | microCMS | `src/content/*.ts` |
| Build | Rollup + Babel + microbundle for the GL lib, postcss modules (`Block__element` class names) | Vite, CSS modules |

## Page anatomy (top page, desktop)

Scroll sections, each a `[data-top_section]` with its own ScrollTrigger; `body[data-current_section]` drives
DOM visibility through CSS:

1. **kv** (100svh) — the hero. 3D glass "A" in front of a flat white "ALCHE" wordmark, both on a curved
   screen of grid tiles. News list bottom right, "scroll to explore" bottom centre, section rail on the left.
2. **works_intro** (20vh) — the "WORKS" title scrolls in as a band of white letters orbiting the A; the A
   starts spinning (`sectionRotationSettings.works_intro`).
3. **works** (one 100lvh item per work, snap 1/(n-1)) — curved 16:9 thumbnails orbit on a ring
   (`x = sin(t)*11, z = cos(t)*5-6, y = -t, rotY = t*0.6`), the current one centred, neighbours at the edges.
   Title, date, tags and an optional "impression" chip are DOM, fixed bottom left; "More works ↗" bottom right.
   The background tiles show the current and next work image through `uWorks1Tex/uWorks2Tex` with a
   horizontal wipe.
4. **works_outro** (150lvh) — the A stops, returns to origin, the thumbnails fade.
5. **mission_in / mission** — the light theme wipes in from the bottom (`topSceneMixer`: a vertical mask
   with motion-blur rounding). The A becomes a white outline on a pale grey grid with plus-marks. Mission
   copy on the left, marker highlight animates line by line.
6. **vision / vision_out** — VISION outline title top left, vision copy right-aligned. The A's long
   diagonal face turns into a "side screen" that displays a noise-driven iridescent texture; the whole A
   rotates about Y by `uVisionRotate`.
7. **service_in / service** — dark again. Perspective grid with plus-marks. Two service items (Fortnite,
   Unreal) with a logo image, title, JP body, EN notes. The A flattens into a screen quad (`uServiceRotate`
   mixes ortho position to a screen-space quad) that shows the service scene render.
8. **stellla** (250lvh, sticky inner) — a product card with corner crosses and a framed rect.
9. **footer** — the giant wordmark, outlines of the construction grid, links, year.

Fixed chrome: header (wordmark, 4 nav links with scramble-on-hover, "Contact / Recruit" slot button, sound
toggle), left section rail (`TopScrollIndicator`, `mix-blend-mode: difference`), hamburger side menu.

## Render pipeline (`GL`, `RenderPipeline`)

Per frame (`deltaTime` clamped to 1/30):

1. **Stable fluids** (`StableFluids`, 256px on the long edge, skipped on mobile): curl → velocity (pointer
   force) → divergence → 4 pressure Jacobi iterations → gradient subtract → advect. Output `uFluidsTex`
   (xy velocity, z pressure) is shared by every material.
2. **Procedural noise** (`noiseFrag`): 64×64 float texture of simplex noise, re-rendered every frame,
   used for the glass roughness, the side screen, the background patterns.
3. **Main scene** → `rtMainScene` (HalfFloat): `Grid` (round, light), `BGQuadTree` (renderOrder -1000),
   `TransparentBufferRenderer` (copies the frame so far into `uTrnsTex`), `MainLogo` (refracts that copy),
   `AlcheLogo2D` (z = -15), `WorksTitle`.
4. **Service scene**, **mission/vision scene** (orthographic camera, shares the logo outline container),
   **thumbnail scene** (works ring, rendered with the main camera, alpha), **subpage**, **404** scenes.
5. **Scene post**: `topSceneMixer` (mixes main / mission-vision / service by scroll, fluid-displaced UVs,
   vignette) → `bloomBright` (threshold 0.9) → 3 × (vertical, horizontal gaussian at 1/4, 1/8, 1/16) →
   `topSceneComposite` (fluid-displaced UV, ascii 404 overlay, bloom sum ×0.15, ×1.3 gain).
6. **Final**: `finalComposite` overlays the thumbnail scene, and while `uLoaded < 1` runs the loading reveal:
   a radial mask grows from the centre, scene UV zooms from 0.5 to 1, edges bend by `sin(r*PI)`, the
   blueprint SVG (`uLoadingSVGTex`) fades out.

Camera: perspective, `fov = 35 + 18/aspect`, at `(0,0,10)`, mouse parallax ±0.5 lerped at 3/s, `kvZoom`
pulls z by 0.5 and fov by 4 while in the hero. Projection is lerped to the ortho camera during works_outro.

## The signature object: `MainLogo`

- Geometry from `scene.glb` (Blender export): `Alche_A` (the A slab, 0.34 × 0.41 × 0.11 units, scale 3 inside a
  group scaled 4.3), `Alche_Outline` (a thin edge ribbon), `Alche_SideScreen` (a quad on the long face),
  `ThumbnailScreen` (a 16:9 slab bent in the vertex shader), `CrackedLogo` (13 shards, unused on top).
- **Glass material** (`mainLogoFrag`): screen-space refraction of `uTrnsTex` with 8 jittered samples, RGB
  split (`slide × 1/2/4`), roughness = `smoothstep(0.3,0.8,noise2.y) × uRoughness(0.1)` from a noise texture
  sampled at `uv × uNoiseScale(9)`, GGX specular from a fixed light `(-1,0.8,-1)`, Schlick fresnel (f0 0.1)
  mixing in a cubemap reflection (`uEnvMap`), ×1.2 gain, tinted by `uMaterialColor`.
- **Vertex**: rotates by `uVisionRotate` and `uServiceRotate`, and mixes the projected position toward a
  screen-aligned quad (`uServiceRotate`) so the A becomes a flat screen in the service section.
- **Outline pass**: the same geometry rendered as an invisible depth base (`IS_BASE`, alpha 0) plus the
  outline ribbon in white (`IS_OUTLINE`), which is what shows in the light sections.
- **Side screen** (`mainLogoScreenFrag`): two octaves of the noise texture warped by each other, chromatic
  lens distortion of the service render, visible with `uVisionRotate`.
- **Motion**: pointer velocity → Euler offsets (`hover`), decays by `1 - dt`; per-section
  `baseRotationSpeed`, `returnToOriginForce` (slerp back to identity), `scrollSpeedRotationFactor` from Lenis
  velocity. The works sections spin it at 0.5 rad/s; kv and the light sections pull it back to rest.

## Background: `Grid` and `BGQuadTree`

- `Grid`: a 1×1 plane (64×64) bent into a half-cylinder (`IS_ROUND`: `x = sin(θ)·0.5·scale`,
  `z = -cos(θ)·0.5·scale`, θ = x·π), lines from `fract(uv × 64)`, alpha 0.2 (light) or 0.05 (thin), fluid
  texture nudges the colour. Instanced plus-marks every 8 cells (`crossFrag`).
- `BGQuadTree`: an instanced quadtree of tiles (4 random subdivisions, swapped every 4 s in the hero) on the
  same cylinder. Each tile samples one of three pattern textures (`pattern1` blue/purple noise, `pattern2`
  binary stripes, `pattern3` violet/cyan/orange) with per-tile UV shifts, black-outs and a 3-way logo
  tiling (`uLogoDisplayType`), halftone dots (`fract(uv × 1800 × 0.23)`), a vignette per tile, side faces
  lit by fluid velocity (`vEmitSide`), hero → works transition that flashes tiles and spins them off.

## Loading sequence

`#loading-overlay`: a Lottie of construction lines and circles (90 frames, 2304², progress-driven to 45% of
its length while assets load) plus a second Lottie that draws the "A" outline, and the line
"Architect worlds that move hearts and spark hope." split into chars, each scrambled with letters from
"ALCHE" and revealed 40 ms apart. Then `uLoaded` tweens 0→1 over 3 s (easeOutCubic) through the final
composite reveal, and the overlay fades (0.8 s).

## DOM craft worth keeping

- `SlotButton`: hover slides the label up and a second copy in (`transform: translateY(-100%)`).
- Nav items scramble with GSAP ScrambleText (`chars: "AlcheALCHE"`, 0.4 s) on hover.
- Section rail: 1px lines, active one 20px with a 10px mono label, `mix-blend-mode: difference`.
- Works list text: date in mono 12px/0.2em, title 40px, tags as 1px #777 bordered chips in mono 12px.
- `.KV__scrollText` mono 12px/0.1em; mobile vertical writing mode.
- Mission/vision copy: 4vmin 700 with a black marker that grows from 0% to 100% width.

## What is dropped or replaced in the portfolio

- Japanese copy, news, stellla, sound, Swup subpages, microCMS, the 404 ascii effect.
- Their logo meshes and textures: the "A" is generated from a `THREE.Shape` (Adam's initial), the wordmark
  is "ADAM" / "QA WITH PIERRE" text rendered to a canvas texture, the env map is a procedural gradient cube.
- Works thumbnails: generated per-project canvas posters until real screenshots are supplied.
