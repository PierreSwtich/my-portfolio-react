import { Easings, type Easing } from "./easings";

/**
 * Named scalar variables that tween toward a goal over a duration. The variable objects are
 * `{ value }` boxes, so they can be handed to three.js as uniforms and animate in place.
 */
export type AnimatedValue = { value: number };

type Entry = {
  box: AnimatedValue;
  easing: Easing;
  time: number;
  duration: number;
  start: number;
  goal: number;
  animating: boolean;
  resolve: (() => void) | null;
};

export class Animator {
  private vars = new Map<string, Entry>();

  add(name: string, initValue = 0, easing: Easing = Easings.sigmoid()): AnimatedValue {
    const entry: Entry = {
      box: { value: initValue },
      easing,
      time: 0,
      duration: 0,
      start: initValue,
      goal: initValue,
      animating: false,
      resolve: null,
    };
    this.vars.set(name, entry);
    return entry.box;
  }

  get(name: string): number {
    return this.vars.get(name)?.box.value ?? 0;
  }

  box(name: string): AnimatedValue {
    const e = this.vars.get(name);
    if (!e) throw new Error(`Animator: "${name}" does not exist`);
    return e.box;
  }

  setValue(name: string, value: number) {
    const e = this.vars.get(name);
    if (!e) return;
    this.cancel(name);
    e.box.value = value;
    e.start = e.goal = value;
  }

  animate(name: string, goal: number, duration = 1, easing?: Easing): Promise<void> {
    const e = this.vars.get(name);
    if (!e) return Promise.resolve();
    this.cancel(name);
    if (easing) e.easing = easing;
    e.time = 0;
    e.duration = duration;
    e.start = e.box.value;
    e.goal = goal;
    e.animating = true;
    return new Promise((resolve) => {
      e.resolve = resolve;
    });
  }

  cancel(name: string) {
    const e = this.vars.get(name);
    if (!e) return;
    e.animating = false;
    e.resolve = null;
  }

  isAnimating(name: string) {
    return this.vars.get(name)?.animating ?? false;
  }

  update(dt: number) {
    for (const e of this.vars.values()) {
      if (!e.animating) continue;
      e.time = e.duration === 0 ? 1 : e.time + dt / e.duration;
      const done = e.time >= 1;
      if (done) e.time = 1;
      e.box.value = e.start + (e.goal - e.start) * e.easing(e.time);
      if (done) {
        e.animating = false;
        const r = e.resolve;
        e.resolve = null;
        r?.();
      }
    }
  }
}
