import { useEffect, useRef } from "react";
import gsap from "gsap";
import { lockScroll } from "@/lib/scroll";
import { state } from "@/lib/state";
import { site } from "@/content/site";

const TEXT = site.tagline;
const CHARS = "ADAM".split("");

/**
 * The blueprint: construction lines and circles draw in while the page loads, then the letter's
 * outline, then the tagline resolves from scrambled letters. Hidden once the GL reveal has begun.
 */
export function Loading({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const done = useRef(false);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    lockScroll(true);
    window.scrollTo(0, 0);
    const reduced = state.reducedMotion;
    const lines = svg.current!.querySelectorAll<SVGGeometryElement>("[data-draw]");
    for (const l of lines) {
      const len = l.getTotalLength();
      l.style.strokeDasharray = `${len}`;
      l.style.strokeDashoffset = `${len}`;
    }
    const tl = gsap.timeline();
    tl.to(lines, { strokeDashoffset: 0, duration: reduced ? 0 : 1.4, ease: "power2.inOut", stagger: reduced ? 0 : 0.04 }, 0);

    // scramble the tagline, one character at a time
    const el = text.current!;
    el.textContent = "";
    const chars = TEXT.split("").map((c) => {
      const s = document.createElement("span");
      s.textContent = c === " " ? " " : CHARS[Math.floor(Math.random() * CHARS.length)];
      s.style.opacity = c === " " ? "0" : "0.3";
      el.appendChild(s);
      return { span: s, char: c, at: 300 + Math.random() * 700 };
    });
    gsap.set(el, { opacity: 1 });
    const start = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now() - start;
      let all = true;
      for (const c of chars) {
        if (c.char === " " || c.span.textContent === c.char) continue;
        if (now >= c.at || reduced) {
          c.span.textContent = c.char;
          c.span.style.opacity = "1";
        } else {
          c.span.textContent = CHARS[Math.floor(Math.random() * CHARS.length)];
          all = false;
        }
      }
      if (all) clearInterval(tick);
    }, 32);
    return () => {
      clearInterval(tick);
      tl.kill();
      el.textContent = "";
    };
  }, []);

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const reduced = state.reducedMotion;
    const minimum = reduced ? 0 : 1800;
    const t = window.setTimeout(() => {
      onDone();
      gsap.to(root.current, {
        opacity: 0,
        duration: reduced ? 0 : 0.8,
        delay: reduced ? 0 : 0.6,
        ease: "power2.out",
        onComplete: () => {
          root.current?.setAttribute("data-hidden", "");
          lockScroll(false);
        },
      });
    }, minimum);
    return () => clearTimeout(t);
  }, [ready, onDone]);

  return (
    <div ref={root} className="loading" role="status" aria-live="polite" aria-label="Loading">
      <svg ref={svg} className="loading__svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle data-draw cx="800" cy="450" r="300" strokeDasharray="4 8" />
        <circle data-draw cx="800" cy="450" r="170" strokeDasharray="4 8" />
        <line data-draw x1="0" y1="150" x2="1600" y2="150" />
        <line data-draw x1="0" y1="570" x2="1600" y2="570" />
        <line data-draw x1="0" y1="610" x2="1600" y2="610" />
        <line data-draw x1="540" y1="0" x2="540" y2="900" />
        <line data-draw x1="1060" y1="0" x2="1060" y2="900" />
        <line data-draw x1="800" y1="0" x2="800" y2="900" strokeDasharray="2 10" />
        <line data-draw x1="794" y1="120" x2="394" y2="900" />
        <line data-draw x1="800" y1="120" x2="400" y2="900" />
        <line data-draw x1="806" y1="120" x2="406" y2="900" />
        <line data-draw x1="794" y1="120" x2="1194" y2="900" />
        <line data-draw x1="800" y1="120" x2="1200" y2="900" />
        <line data-draw x1="806" y1="120" x2="1206" y2="900" />
        <path data-draw className="loading__a" d="M800 130 L1060 610 L980 610 L960 595 L640 595 L620 610 L540 610 Z M800 290 L700 490 L900 490 Z" />
      </svg>
      <p ref={text} className="loading__text" aria-label={TEXT} />
    </div>
  );
}
