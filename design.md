# design.md, the locked system

Hallmark reads this file first on every later build in this project. The system is settled: new pages
and sections share it and no theme is dealt again. Built 2026-12-17 as a custom run after the owner's
reference, alche.studio (see `docs/reverse-engineering/alche-studio.md`), genre atmospheric, job hire.

## Idea

A glass letter A under inspection. The portfolio is a test bench: the page opens as a blueprint, the
letter is cast in glass over a curved screen of tiles, scrolling spins it through the evidence (the
works), lays it as an outline on paper (about, vision), then returns to the black studio (stack,
contact). Everything that moves is the product of a QA mind: grids, logs, labels, one pass colour.

## Material

- Stage: pure black `--color-paper` behind a fixed WebGL canvas; the render carries all colour.
- Ink: white `--color-ink`, `--color-ink-2` for secondary copy, `--color-muted` for notes, `--color-rule`
  for hairlines and chip borders. Ink at opacity goes through `--color-ink-10/50/55/60/80`.
- Paper sections (about, vision): `--color-light` pale grey-blue ground rendered in GL, black ink,
  `--color-light-muted` notes. The light scene is cleared at 0xa9aeb2 because the composite gains 1.3.
- One accent: chartreuse `--color-accent` (a test report's "passed"), only as the impression chip text.
- Radius 0 on cards, 0.3em on chips, pill on the slot buttons. No shadows. Depth is a render.

## Type

- Display and body: Barlow (300 to 700). Section titles outlined (`-webkit-text-stroke`), statements at
  `--text-statement` 700 with a black marker that grows line by line, work titles 40px 500.
- Outlier: IBM Plex Mono for every meta role: nav links, dates, tags, the rail, the scroll hint, the
  footer links, the loading line. Tracking `--tracking-mono` 0.1em on dates and the rail,
  `--tracking-mono-s` 0.04em elsewhere. This is the reference's material and is waived on the stamp
  (64, 67). Never uppercase.

## Chrome

- Header: name over the handle left, four mono links centre (scramble on hover), one slot button right;
  `mix-blend-mode: difference` so it survives the light sections. Under 60rem a full-screen menu.
- Rail: fixed left, one 20px line per section, the active one at full length with a 10px mono label.
  Hidden in the hero, contact and footer.
- Footer: the name set huge in Barlow 700 over a faint radial glow, links in three columns, year right.

## Stage (WebGL)

- One renderer at pixel ratio 1 (device ratio capped at 1.5 for the targets). Scenes: main (curved grid,
  quadtree tiles, wordmark, orbiting WORKS band), logo (the glass A refracting the main render), light
  (flat dark grid, the outline and the side screen), service (perspective grid), thumbnails (the ring).
- Post: mixer (vertical wipes between dark, paper and service), bloom threshold 0.9 with three blur
  levels, composite with fluid-displaced UVs and ×1.3 gain, final reveal from the blueprint.
- The letter: `src/gl/geometry.ts` `createLetterA`, 1 wide, 1.2 tall, 0.3 deep, bevel 0.012; scale 4.1
  at y 0.25. Material parameters `roughness 0.1`, `noiseScale 9`, env map a procedural studio cube.
- Pointer drives a 256px stable-fluids field that bends the tiles, the composite and the letter's hover.
- Reduced motion: no Lenis, no reveal animation, the loader resolves at once.

## Pages and sections

Top page only. Order and heights: kv (100svh) · works_intro (20vh) · works (one 100lvh item per work,
snapped) · works_outro (150lvh) · mission_in (100lvh) · mission (160vh) · vision (200vh) ·
vision_out (150lvh) · service_in (100lvh) · service (170lvh per stack item) · contact (250lvh, sticky) ·
footer (100lvh). The current section is the last whose top crossed the viewport bottom; it is written to
`body[data-current_section]` and every DOM block shows or hides from that attribute.

## Facts

Everything stated comes from `src/content/site.ts` and `src/content/works.ts`: the CV, LinkedIn
(experience, projects, certifications, the one public recommendation, quoted with its author), GitHub
(PierreSwtich and the Stickerize organisation) and airnauts.com. Positioning: forward-deployed engineer
with e-commerce and Shopify as home turf, Head of QA at Airnauts as the current title. No metrics or client
logos until Adam supplies them. Project screenshots are slots: drop `public/works/<slug>.jpg` and set
`image` on the work; the generated poster is used until then.
