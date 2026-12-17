/**
 * The one place the DOM (scroll, pointer, loading) and the GL loop meet. The scroll manager
 * writes, the renderer reads every frame. Plain mutable fields keep it allocation-free.
 */
export type SectionName =
  | "kv"
  | "works_intro"
  | "works"
  | "works_outro"
  | "mission_in"
  | "mission"
  | "vision"
  | "vision_out"
  | "service_in"
  | "service"
  | "contact"
  | "footer";

type Listener = (name: SectionName) => void;

export const state = {
  section: "kv" as SectionName,
  loaded: false,
  reducedMotion: false,
  pointer: { x: 0, y: 0, vx: 0, vy: 0, has: false },
  lenisVelocity: 0,
  /** 0..1 progress of the named scroll triggers */
  progress: {
    worksIntro: 0,
    works: 0,
    worksOutro: 0,
    missionIn: 0,
    vision: 0,
    visionOut: 0,
    serviceIn: 0,
    service: 0,
  },
  currentWork: 0,
  worksCount: 0,
  listeners: new Set<Listener>(),

  setSection(name: SectionName) {
    if (this.section === name) return;
    this.section = name;
    document.body.setAttribute("data-current_section", name);
    for (const l of this.listeners) l(name);
  },
  onSection(l: Listener) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  },
};
