# QA with Pierre

Adam Stolarski's portfolio: a glass letter A on a WebGL stage, the projects on a ring of bent screens,
about and vision on paper, the stack on a black grid. Vite + React 19 + three.js + GSAP + Lenis.

```
npm install
npm run dev        # http://localhost:3000
npm run build      # dist/
```

- `design.md` is the design system; `CLAUDE.md` the rules for the coding assistant.
- `docs/reverse-engineering/alche-studio.md` documents the reference site this was rebuilt from.
- `src/content/` holds every fact on the page. `public/works/<slug>.jpg` replaces a generated poster.
- `?debug` in the URL opens the tuning panel.
- `legacy-cra/` is the previous site, kept for reference.
