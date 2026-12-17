import { useCallback, useEffect, useRef, useState } from "react";
import { GLCanvas } from "./gl/GLCanvas";
import type { GL } from "./gl/pipeline";
import { initScroll } from "./lib/scroll";
import { state } from "./lib/state";
import { Header } from "./ui/Header";
import { Loading } from "./ui/Loading";
import { Rail } from "./ui/Rail";
import { Contact, Footer, Kv, Spacer, Stack, Statement, Works } from "./ui/Sections";
import { mountDebug } from "./gl/debug";

export function App() {
  const glRef = useRef<GL | null>(null);
  const [glReady, setGlReady] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    state.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const onReady = useCallback((gl: GL) => {
    glRef.current = gl;
    setGlReady(true);
    // inspection hooks for the debug panel and for scripted checks
    Object.assign(window as unknown as Record<string, unknown>, { __gl: gl, __state: state });
    if (new URLSearchParams(location.search).has("debug")) mountDebug(gl);
  }, []);

  // scroll triggers need the DOM and the GL; they start once the loading screen is gone
  useEffect(() => {
    if (!loaded) return;
    return initScroll();
  }, [loaded]);

  const onLoadingDone = useCallback(() => {
    glRef.current?.onLoaded(state.reducedMotion);
    state.loaded = true;
    setLoaded(true);
  }, []);

  return (
    <>
      <a className="skip" href="#works">
        Skip to the works
      </a>
      <Loading ready={glReady} onDone={onLoadingDone} />
      <Header />
      <Rail />
      <div className="layout">
        <div className="layout__gl">
          <GLCanvas onReady={onReady} />
        </div>
        <div className="layout__inner">
          <main id="main">
            <Kv />
            <Spacer name="works_intro" className="section--works-intro" />
            <Works />
            <Spacer name="works_outro" className="section--works-outro" />
            <Spacer name="mission_in" className="section--mission-in" />
            <Statement kind="mission" />
            <Statement kind="vision" />
            <Spacer name="vision_out" className="section--vision-out" />
            <Spacer name="service_in" className="section--service-in" />
            <Stack />
            <Contact />
          </main>
          <Footer />
        </div>
      </div>
    </>
  );
}
