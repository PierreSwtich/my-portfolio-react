# QA with Pierre, Adam Stolarski's portfolio

Rules for Claude Code in this repo. The site is a reverse-engineered rebuild of alche.studio's top
page (analysis in `docs/reverse-engineering/alche-studio.md`), with Adam's own material. `design.md`
locks the design system; read it before changing any look.

## Stack

- Vite 8 + React 19 + TypeScript, single page. No router yet.
- three.js r177 driven imperatively from `src/gl/pipeline.ts` (one renderer, five scenes, a post chain).
  React only mounts the canvas (`src/gl/GLCanvas.tsx`). Shaders are template strings in `src/gl/shaders`.
- GSAP 3.13 (ScrollTrigger, ScrambleText) + Lenis for scroll; `src/lib/scroll.ts` owns both and writes
  `src/lib/state.ts`, which the render loop reads every frame.
- Styling: Hallmark tokens (`src/styles/tokens.css`), `base.css`, and one `site.css` with the stamp on
  line 1. BEM-style class names (`block__element`). No Tailwind, no literal colours or px in components.
- Fonts from fontsource: Barlow (display and body), IBM Plex Mono (meta).
- Content: `src/content/site.ts` (facts, links), `src/content/works.ts` (projects, newest first).
- Node 23, npm. Dev server on :3000 (`npm run dev`; falls back to :3001 if taken).

## Design toolchain (installed, same five tools as the other sites)

| Tool | Where | Use |
| --- | --- | --- |
| Hallmark | `.claude/skills/hallmark`, PostToolUse lint hook in `.claude/settings.json` | `npm run hallmark:lint` (add `--render --url http://localhost:3000/` with the dev server up); `design.md` is the locked system, so `/hallmark` deals no theme |
| Astryx | npm `@astryxdesign/*`, `.claude/skills/astryx-project`, `vite.config.ts` plugin | installed and initialised; not used for the current page (the DOM is thin and art-directed). Reach for it when a form or a dense list arrives |
| 21st MCP | `.mcp.json` server `21st` | research only; needs `API_KEY_21ST` in `.env` |
| Hairline | `.claude/skills/hairline-create`, `hairline-adopt` | a diagram figure if an inner page ever needs one; the hero's signature is the glass A, not a figure |
| unslop | `.claude/skills/unslop` | the final redline pass on a rendered screen |

Upstream clones live in `vendor/` (gitignored). `npm run setup` re-clones and re-syncs; `npm run
skills:sync` only re-copies. Never edit `.claude/skills/*` or `vendor/*` by hand.

## Hard rules

- Hallmark's Floor binds every CSS and TSX file. Two findings are waived on the stamp and stay waived:
  tracked mono meta (64, 67) and pure black and white (7b, 22), both the reference material.
- No invented facts: a missing fact is a labelled slot (`site.email`, `work.image`).
- Every hidden-at-rest element is hidden under `html.js` only; the page reads with scripting off.
- Every animation has a reduced-motion path (`state.reducedMotion`).
- Keep the GL budget: pixel ratio 1, fluids at 256px, no new full-screen passes without measuring.
- Secrets only in `.env`. Never commit `.env`.

## Commands

```
npm run dev              dev server
npm run build            typecheck + production build to dist/
npm run preview          serve dist/
npm run hallmark:lint    sloplint over styles, index.html and src
npm run setup            clone vendor repos, sync skills, validate Hallmark
```

Debug: open the site with `?debug` for the Tweakpane panel (glass material, fluids).

## Where things are

- `legacy-cra/` is the previous Create React App site, kept for reference (content, CV). Not built.
- `public/cv/Adam_Stolarski.pdf` is the CV; `public/works/` is where project screenshots go.
- `docs/reverse-engineering/alche-studio.md` is the analysis of the reference site.
