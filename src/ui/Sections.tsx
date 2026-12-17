import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { site } from "@/content/site";
import { works } from "@/content/works";
import { state, type SectionName } from "@/lib/state";

gsap.registerPlugin(ScrollTrigger);

const useSection = () => {
  const [s, set] = useState<SectionName>(state.section);
  useEffect(() => state.onSection(set), []);
  return s;
};

export function Spacer({ name, className = "" }: { name: SectionName; className?: string }) {
  return (
    <div className={`section ${className}`} data-top_section={name}>
    </div>
  );
}

const fmtDate = (iso: string) => `${iso.slice(0, 4)} ${iso.slice(5, 7)}.${iso.slice(8, 10)}`;

export function Kv() {
  return (
    <div className="section section--kv" data-top_section="kv" id="top">
      <div className="kv">
        <div className="kv__name">
          <span className="meta">{site.role} · {site.title}</span>
          <strong>{site.name}</strong>
        </div>
        <div className="kv__intro">
          <h1>{site.handle}</h1>
          <p>{site.intro}</p>
          <ul>
            <li>
              <a href={site.github.url} target="_blank" rel="noreferrer">
                {site.github.label}
              </a>
            </li>
            <li>
              <a href={site.linkedin.url} target="_blank" rel="noreferrer">
                {site.linkedin.label}
              </a>
            </li>
            <li>
              <a href={site.cv.url} target="_blank" rel="noreferrer">
                {site.cv.label}
              </a>
            </li>
          </ul>
        </div>
        <div className="kv__scroll" aria-hidden="true">
          <span>scroll to explore →</span>
        </div>
      </div>
    </div>
  );
}

export function Works() {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      setCurrent((c) => (c === state.currentWork ? c : state.currentWork));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="section" data-top_section="works" id="works">
      <div className="works">
        <div className="works__content">
          <div className="works__inner">
            <div className="works__list">
              {works.map((w, i) => (
                <article key={w.slug} className="works__item" data-works_item data-active={i === current}>
                  <div className="works__info">
                    <time className="works__date" dateTime={w.date}>
                      {fmtDate(w.date)}
                    </time>
                    {w.impression && <span className="chip chip--accent">{w.impression}</span>}
                  </div>
                  <h3 className="works__title">
                    <a href={w.live ?? w.url} target="_blank" rel="noreferrer">
                      {w.title}
                    </a>
                  </h3>
                  <p className="works__sub">{w.subtitle}</p>
                  <ul className="works__tags">
                    {w.tags.map((t) => (
                      <li key={t} className="chip">
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
        <div className="works__scroll">
          {works.map((w) => (
            <div key={w.slug} className="works__scroll-item" data-works_scroll={w.slug} />
          ))}
        </div>
        <a className="works__more" href={site.github.url} target="_blank" rel="noreferrer">
          All repositories ↗
        </a>
      </div>
    </div>
  );
}

const STATEMENTS = {
  mission: {
    title: "About",
    lines: ["Forward-deployed engineer.", "I sit with your team, scope the real problem,", "and ship the fix into the system you have."],
    en: "Head of QA at Airnauts since 2022, where I built the QA practice from zero; before that a functional test lead of 17 at Lionbridge. ISTQB CTFL 4.0, PRINCE2 and MoR. Home turf: e-commerce and Shopify, from storefront to the last customer email.",
  },
  vision: {
    title: "Vision",
    lines: ["Innovate to make a difference,", "think out of the box", "to make a real difference."],
    en: "The line from the first version of this site, still the brief: quality is designed in with the team, not inspected in at the end. Working code in the client's real stack beats a slide about it.",
  },
} as const;

/** The mission and vision statements, fixed over the paper render; each line's marker grows as it scrolls in. */
export function Statement({ kind }: { kind: "mission" | "vision" }) {
  const ref = useRef<HTMLDivElement>(null);
  const s = STATEMENTS[kind];
  useEffect(() => {
    const el = ref.current!;
    const markers = el.querySelectorAll<HTMLElement>(".statement__marker");
    const trigger = document.querySelector(`[data-top_section="${kind}"]`)!;
    const tl = gsap.timeline({ scrollTrigger: { trigger, start: "top 60%", end: "top 10%", scrub: 0.5 } });
    markers.forEach((m, i) => tl.to(m, { backgroundSize: "100% 100%", duration: 1, ease: "none" }, i * 0.6));
    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, [kind]);
  return (
    <div className={`section section--${kind}`} data-top_section={kind} id={kind === "mission" ? "about" : "vision"}>
      <div ref={ref} className={`statement statement--${kind}`} data-snapper>
        <div className="statement__inner">
          <h2 className="statement__title">{s.title}</h2>
          <p className="statement__text">
            {s.lines.map((l) => (
              <span key={l} className="statement__line">
                <span className="statement__marker">{l}</span>
              </span>
            ))}
          </p>
          <p className="statement__en">{s.en}</p>
        </div>
      </div>
    </div>
  );
}

const STACK = [
  {
    id: "commerce",
    icon: "E-commerce",
    name: "Shopify and the stack around it",
    desc: "Storefronts, checkout flows and customer notifications in Liquid; Klaviyo, Rise.ai and Stamped emails brought onto one design system; Next.js and React fronts on Vercel. The Stickerize email system is the public example.",
    notes: "Shopify, Liquid, Klaviyo\nNext.js, React, TypeScript\nVercel, Sanity, Figma",
  },
  {
    id: "playwright",
    icon: "End-to-end",
    name: "Playwright automation",
    desc: "Browser suites in TypeScript: page objects, fixtures, parallel runs, Allure reports published from GitHub Actions. The ParaBank project is the full worked example.",
    notes: "Playwright, TypeScript\nAllure, GitHub Actions, BrowserStack\nCypress before that",
  },
  {
    id: "bruno",
    icon: "API",
    name: "APIs, backends and the data behind them",
    desc: "Collections kept in git next to the code, run in CI, published as living documentation. Backend and AWS service testing with SQL for the checks. The Book API and its Bruno suite are on GitHub.",
    notes: "Bruno, Postman, SQL\nAWS, Express, JWT\nNode.js for the glue",
  },
] as const;

export function Stack() {
  const section = useSection();
  const [active, setActive] = useState(0);
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>("[data-stack_scroll]");
    const triggers = Array.from(items).map((el, i) =>
      ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom bottom", onEnter: () => setActive(i), onEnterBack: () => setActive(i) }),
    );
    return () => triggers.forEach((t) => t.kill());
  }, [section]);
  return (
    <div className="section" data-top_section="service" id="stack">
      <div className="stack">
        <div className="stack__content">
          <div className="stack__inner">
            <h2 className="stack__title">Stack</h2>
            <div className="stack__list">
              {STACK.map((s, i) => (
                <article key={s.id} className="stack__item" data-active={i === active}>
                  <span className="stack__icon">{s.icon}</span>
                  <h3 className="stack__name">{s.name}</h3>
                  <p className="stack__desc">{s.desc}</p>
                  <p className="stack__notes">{s.notes}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
        <div className="stack__scroll">
          {STACK.map((s) => (
            <div key={s.id} className="stack__scroll-item" data-stack_scroll={s.id} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function Contact() {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const trigger = document.querySelector(`[data-top_section="contact"]`)!;
    const st = ScrollTrigger.create({ trigger, start: "top bottom", end: "bottom bottom", onUpdate: (s) => frame.current?.style.setProperty("--progress", String(s.progress)) });
    // the stack copy fades as the contact card slides up over it, instead of vanishing a screen early
    const fade = ScrollTrigger.create({ trigger, start: "top bottom", end: "top top", onUpdate: (s) => document.body.style.setProperty("--contact-in", String(s.progress)) });
    return () => {
      st.kill();
      fade.kill();
    };
  }, []);
  return (
    <div className="section section--contact" data-top_section="contact" id="contact">
      <div className="contact">
        <div ref={frame} className="contact__frame" aria-hidden="true">
          <span className="contact__cross" />
          <span className="contact__cross" />
          <span className="contact__cross" />
          <span className="contact__cross" />
          <div className="contact__rect">
            <span className="contact__line" data-line="top" />
            <span className="contact__line" data-line="right" />
            <span className="contact__line" data-line="bottom" />
            <span className="contact__line" data-line="left" />
          </div>
        </div>
        <div className="contact__content">
          <div className="contact__main">
            <h2 className="contact__title">Drop me into the problem</h2>
            <p className="contact__text">A Shopify launch that has to work on day one, a QA practice from zero, or an engineer embedded with your team for a quarter. Based in {site.location}, working with teams anywhere.</p>
            <div className="contact__actions">
              <a className="slot" href={`mailto:${site.email}`}>
                <span className="slot__wrap">
                  <span className="slot__text">{site.email}</span>
                  <span className="slot__hover" aria-hidden="true">
                    {site.email}
                  </span>
                </span>
              </a>
              <a className="slot" href={site.linkedin.url} target="_blank" rel="noreferrer">
                <span className="slot__wrap">
                  <span className="slot__text">Message on LinkedIn</span>
                  <span className="slot__hover" aria-hidden="true">
                    Message on LinkedIn
                  </span>
                </span>
              </a>
              <a className="slot" href={site.cv.url} target="_blank" rel="noreferrer">
                <span className="slot__wrap">
                  <span className="slot__text">Download the CV</span>
                  <span className="slot__hover" aria-hidden="true">
                    Download the CV
                  </span>
                </span>
              </a>
            </div>
            <blockquote className="contact__quote">
              <p>{site.recommendation.quote}</p>
              <footer>
                <a href={site.recommendation.url} target="_blank" rel="noreferrer">
                  {site.recommendation.who}
                </a>
                , {site.recommendation.title}
              </footer>
            </blockquote>
            <ul className="contact__writing">
              {site.writing.map((w) => (
                <li key={w.url}>
                  <a href={w.url} target="_blank" rel="noreferrer">
                    {w.title}
                  </a>
                  <small>{w.where}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer" data-top_section="footer">
      <div className="footer__mark" aria-hidden="true">
        {site.name.split(" ")[0].toUpperCase()}
      </div>
      <div className="footer__grid">
        <div className="footer__col">
          <a href="#top">Top</a>
          <a href="#works">Works</a>
          <a href="#about">About</a>
        </div>
        <div className="footer__col">
          <a href="#vision">Vision</a>
          <a href="#stack">Stack</a>
          <a href="#contact">Contact</a>
        </div>
        <div className="footer__col">
          <small>Links</small>
          <a className="footer__sub" href={site.github.url} target="_blank" rel="noreferrer">
            {site.github.label}
          </a>
          <a className="footer__sub" href={site.linkedin.url} target="_blank" rel="noreferrer">
            {site.linkedin.label}
          </a>
          <a className="footer__sub" href={site.instagram.url} target="_blank" rel="noreferrer">
            {site.instagram.label}
          </a>
        </div>
        <div className="footer__links">
          <a href={site.cv.url} target="_blank" rel="noreferrer">
            CV ↗
          </a>
        </div>
        <div className="footer__copy">
          ©{site.year} {site.handle}
        </div>
      </div>
    </footer>
  );
}
