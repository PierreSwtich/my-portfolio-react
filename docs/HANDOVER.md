# Handover, 2026-12-17

Where the rebuild stands, what to look at first, and what is still yours to decide. Branch:
`feature/alche-rebuild` (main is untouched at `1fb710d`).

## Run it

```
npm install
npm run dev          # http://localhost:3000 (3001 if taken)
npm run build        # typecheck + dist/
npm run hallmark:lint
```

`?debug` in the URL opens the Tweakpane panel (glass material, fluids). `window.__gl` and
`window.__state` are exposed in the console for inspection. Check the live page in a foreground
window: a background tab in Chrome gets one frame per second and everything looks stuck.

## What was built

- A rebuild of alche.studio's top page in Vite + React 19 + three.js r177 + GSAP + Lenis, with the
  five-tool design toolchain installed (Hallmark, Astryx, 21st MCP, Hairline, unslop). The analysis of
  the reference site is in `docs/reverse-engineering/alche-studio.md`; the locked design system in
  `design.md`; the rules for Claude Code in `CLAUDE.md`.
- Sections: blueprint loader → hero (glass A over the tile screen, fluid from the pointer) → works ring
  (bent screens, snapped) → About and Vision on paper (the A as an outline, the iridescent side screen)
  → the splash into Stack (the screen grows to full screen) → Stack (three cards) → Contact → footer.
- Content is positioned as **forward-deployed engineer, e-commerce and Shopify as home turf, Head of
  QA at Airnauts as the title**. Every fact comes from `src/content/site.ts` and `src/content/works.ts`,
  sourced from the CV, LinkedIn, GitHub, airnauts.com and the Stickerize repo. Nothing is invented.
- The old Create React App site lives in `legacy-cra/`, not built, kept for reference.

## Open decisions and slots (yours)

1. **Stickerize.** Described as your project because the commits in the organisation's repo are yours
   and you write from help@stickerize.com. If it is a client rather than your store, change the
   subtitle in `src/content/works.ts` to say so.
2. **Email.** `a.stolarski.as@gmail.com` from the CV is now public on the contact card. Swap it in
   `site.email` if you want a different one.
3. **Screenshots.** Every work shows a generated poster until `public/works/<slug>.jpg` exists and
   `image` is set on the work. Highest value: the Stickerize email gallery and the law practice page.
4. **Numbers.** The page states no metrics (shops launched, store scale, outcomes). Add them to
   `site.ts` when you have ones you can stand behind; the Works chips (`impression`) are the place.
5. **The hero wordmark** reads ADAM. Change the text in `src/gl/pipeline.ts` (`createWordmarkTexture`
   and `new Wordmark`) if you want the handle or the surname instead.

## Outside the code (same story everywhere)

- LinkedIn headline and the Airnauts position still say "Senior Software QA Test Engineer"; the site
  says forward-deployed engineer and Head of QA. Align them.
- LinkedIn "Featured" is empty: add the portfolio, the Stickerize repo and the bug report article.
- LinkedIn projects stop at 2024 (Bruno, Book API): add Stickerize and the law practice landing page.
- The GitHub profile README is the 2022 version (Head of QA, self-taught front-end, GIFs): one line on
  FDSE and Shopify plus links to the two repos.

## Known limits

- No sound, no subpages (works detail, news), no 404 effect from the reference.
- Hallmark Floor is clean except rule 67 (tracked mono meta), waived on the stamp as the reference's
  material; 7b and 22 (pure black and white) waived the same way.
- Astryx is installed and initialised but not used on this page (the DOM is thin and art-directed);
  reach for it when a form or a dense list arrives.
- The Chrome extension session can disconnect mid-run; Playwright was used for the final checks.

## Where the pieces are

| Thing | File |
| --- | --- |
| Facts, links, writing, recommendation | `src/content/site.ts` |
| Projects (newest first) | `src/content/works.ts` |
| Section copy (About, Vision, Stack, Contact) | `src/ui/Sections.tsx` |
| Header, menu, rail, loader | `src/ui/Header.tsx`, `Rail.tsx`, `Loading.tsx` |
| Render pipeline, scenes, post | `src/gl/pipeline.ts`, `src/gl/objects.ts` |
| Shaders | `src/gl/shaders/*.ts` |
| Letter geometry, textures | `src/gl/geometry.ts`, `src/gl/textures.ts` |
| Scroll, sections, Lenis | `src/lib/scroll.ts`, `src/lib/state.ts` |
| Styles, tokens, stamp | `src/styles/site.css`, `tokens.css`, `base.css` |
