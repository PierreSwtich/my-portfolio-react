import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { nav, site } from "@/content/site";
import { scrollTo } from "@/lib/scroll";

gsap.registerPlugin(ScrambleTextPlugin);

export function SlotButton({ href, label, onClick }: { href: string; label: string; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <a className="slot" href={href} onClick={onClick}>
      <span className="slot__wrap">
        <span className="slot__text">{label}</span>
        <span className="slot__hover" aria-hidden="true">
          {label}
        </span>
      </span>
    </a>
  );
}

function NavLink({ href, label, onClick }: { href: string; label: string; onClick?: (e: React.MouseEvent) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const scramble = () => {
    if (!ref.current) return;
    gsap.to(ref.current, { duration: 0.4, scrambleText: { text: label, chars: "AdamADAM", revealDelay: 0.2, speed: 1 }, ease: "power2.out" });
  };
  return (
    <a className="header__link" href={href} onMouseEnter={scramble} onFocus={scramble} onClick={onClick}>
      <span ref={ref}>{label}</span>
    </a>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.setAttribute("data-menu-open", String(open));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (href: string) => (e: React.MouseEvent) => {
    if (!href.startsWith("#")) return;
    e.preventDefault();
    setOpen(false);
    scrollTo(href);
  };

  return (
    <>
      <header className="header">
        <a className="header__brand" href="#top" onClick={go("#top")} aria-label={`${site.name}, back to top`}>
          {site.name.split(" ")[0]}
          <small>{site.handle}</small>
        </a>
        <nav className="header__nav" aria-label="Sections">
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} label={n.label} onClick={go(n.href)} />
          ))}
        </nav>
        <div className="header__right">
          <SlotButton href="#contact" label="Hire me" onClick={() => scrollTo("#contact")} />
          <button className="header__burger" type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>
      <nav id="menu" className="menu" data-open={open} aria-hidden={!open}>
        <a className="menu__link" href="#top" onClick={go("#top")}>
          Top
        </a>
        {nav.map((n) => (
          <a key={n.href} className="menu__link" href={n.href} onClick={go(n.href)}>
            {n.label}
          </a>
        ))}
        <div className="menu__social">
          <a href={site.github.url} target="_blank" rel="noreferrer">
            {site.github.label}
          </a>
          <a href={site.linkedin.url} target="_blank" rel="noreferrer">
            {site.linkedin.label}
          </a>
          <a href={site.instagram.url} target="_blank" rel="noreferrer">
            {site.instagram.label}
          </a>
          <a href={site.cv.url} target="_blank" rel="noreferrer">
            {site.cv.label}
          </a>
        </div>
      </nav>
    </>
  );
}
