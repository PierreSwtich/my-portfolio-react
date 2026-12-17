import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { state, type SectionName } from "./state";

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

export function getLenis() {
  return lenis;
}

/**
 * Smooth scroll plus one ScrollTrigger per page section. Each trigger either names the current
 * section (for the DOM and the GL scene) or feeds a progress value the GL reads every frame.
 */
export function initScroll() {
  if (state.reducedMotion) {
    lenis = null;
  } else {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const q = (name: string) => document.querySelector<HTMLElement>(`[data-top_section="${name}"]`);
  // the current section is the last one whose top has crossed the bottom of the viewport
  const order: SectionName[] = ["kv", "works_intro", "works", "works_outro", "mission_in", "mission", "vision", "vision_out", "service_in", "service", "contact", "footer"];
  const els = order.map((n) => q(n)).filter((e): e is HTMLElement => !!e);
  let tops: number[] = [];
  const measure = () => {
    tops = els.map((el) => el.getBoundingClientRect().top + window.scrollY);
  };
  measure();
  const detect = () => {
    const y = window.scrollY + window.innerHeight - 1;
    let current: SectionName = "kv";
    for (let i = 0; i < els.length; i++) if (tops[i] <= y) current = els[i].dataset.top_section as SectionName;
    state.setSection(current);
  };
  const enter = (_name: SectionName) => () => detect();
  window.addEventListener("resize", measure);
  ScrollTrigger.addEventListener("refresh", measure);
  const triggers: ScrollTrigger[] = [];
  const add = (vars: ScrollTrigger.Vars) => {
    const t = ScrollTrigger.create(vars);
    triggers.push(t);
    return t;
  };

  const kv = q("kv")!;
  add({ trigger: kv, start: "top bottom", end: "bottom bottom-=100px", onEnter: enter("kv"), onEnterBack: enter("kv") });

  const worksIntro = q("works_intro")!;
  add({ trigger: worksIntro, start: "top bottom", end: "bottom bottom", onEnter: enter("works_intro"), onEnterBack: enter("works_intro"), onUpdate: (s) => (state.progress.worksIntro = s.progress) });

  const works = q("works")!;
  const items = works.querySelectorAll<HTMLElement>("[data-works_item]");
  add({ trigger: works, start: "top bottom", end: "bottom bottom", onEnter: enter("works"), onEnterBack: enter("works") });
  add({ trigger: works, start: "top bottom", end: "bottom top", onUpdate: (s) => (state.progress.works = s.progress) });
  if (items.length > 1) add({ trigger: works, start: "top top", end: "bottom bottom", snap: { snapTo: 1 / (items.length - 1), duration: { min: 0.3, max: 1 }, delay: 0.1, ease: "power2.inOut" } });

  const worksOutro = q("works_outro")!;
  add({ trigger: worksOutro, start: "top bottom", end: "bottom bottom", onEnter: enter("works_outro"), onEnterBack: enter("works_outro"), onUpdate: (s) => (state.progress.worksOutro = s.progress) });

  const missionIn = q("mission_in")!;
  add({ trigger: missionIn, start: "top bottom", end: "top top", onEnter: enter("mission_in"), onEnterBack: enter("mission_in"), onUpdate: (s) => (state.progress.missionIn = s.progress) });

  const mission = q("mission")!;
  add({ trigger: mission, start: "top bottom", end: "bottom bottom", onEnter: enter("mission"), onEnterBack: enter("mission") });

  const vision = q("vision")!;
  add({ trigger: vision, start: "top bottom", end: "top top", onEnter: enter("vision"), onEnterBack: enter("vision"), onUpdate: (s) => (state.progress.vision = s.progress) });

  const visionOut = q("vision_out")!;
  add({ trigger: visionOut, start: "top bottom", end: "top top", onEnter: enter("vision_out"), onEnterBack: enter("vision_out"), onUpdate: (s) => (state.progress.visionOut = s.progress) });

  const serviceIn = q("service_in")!;
  add({ trigger: serviceIn, start: "top bottom+=120%", end: "top center", onEnter: enter("service_in"), onEnterBack: enter("service_in"), onUpdate: (s) => (state.progress.serviceIn = s.progress) });

  const service = q("service")!;
  add({ trigger: service, start: "top bottom", end: "bottom top", onEnter: enter("service"), onEnterBack: enter("service"), onUpdate: (s) => (state.progress.service = s.progress) });

  const contact = q("contact")!;
  add({ trigger: contact, start: "top bottom", end: "bottom bottom", onEnter: enter("contact"), onEnterBack: enter("contact"), onLeave: enter("footer") });

  // lenis velocity for the letter's scroll spin, and the section of the frame
  const velocityTick = () => {
    state.lenisVelocity = lenis ? lenis.velocity : 0;
    // keep every trigger's progress current even after an instant jump (hash links, restored scroll)
    ScrollTrigger.update();
    detect();
  };
  gsap.ticker.add(velocityTick);

  ScrollTrigger.refresh();

  return () => {
    gsap.ticker.remove(velocityTick);
    window.removeEventListener("resize", measure);
    ScrollTrigger.removeEventListener("refresh", measure);
    for (const t of triggers) t.kill();
    lenis?.destroy();
    lenis = null;
  };
}

export function scrollTo(target: string | number, immediate = false) {
  if (lenis) lenis.scrollTo(target, { immediate, offset: 0 });
  else if (typeof target === "number") window.scrollTo({ top: target, behavior: immediate ? "auto" : "smooth" });
  else document.querySelector(target)?.scrollIntoView({ behavior: immediate ? "auto" : "smooth" });
}

export function lockScroll(locked: boolean) {
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
  document.documentElement.style.overflow = locked ? "hidden" : "";
  // the scrollable height changes with the lock, so the triggers' bounds must be measured again
  if (!locked) requestAnimationFrame(() => ScrollTrigger.refresh());
}
