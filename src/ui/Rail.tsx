import { useEffect, useState } from "react";
import { sections } from "@/content/site";
import { scrollTo } from "@/lib/scroll";
import { state, type SectionName } from "@/lib/state";

const group = (name: SectionName) => name.replace(/_(intro|outro|in|out)$/, "");

/** The left rail: one line per section, the active one longer with its label. */
export function Rail() {
  const [active, setActive] = useState<string>(group(state.section));
  useEffect(() => state.onSection((n) => setActive(group(n))), []);
  return (
    <nav className="rail" aria-label="Page sections">
      <ul className="rail__list">
        {sections.map((s) => (
          <li key={s.id} className="rail__item" data-active={active === s.id}>
            <button className="rail__main" type="button" onClick={() => scrollTo(`[data-top_section="${s.id}"]`)} aria-label={`Go to ${s.label}`}>
              <span className="rail__line">
                <span className="rail__label">{s.label}</span>
              </span>
            </button>
            <span className="rail__sub" aria-hidden="true">
              <span className="rail__subline" />
              <span className="rail__subline" />
            </span>
          </li>
        ))}
      </ul>
    </nav>
  );
}
