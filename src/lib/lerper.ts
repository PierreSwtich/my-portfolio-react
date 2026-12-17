/**
 * Frame-rate independent exponential smoothing of named scalars, tracking velocity too.
 * `set(name, target, speed)` is called every frame and returns the smoothed value.
 */
type Track = { current: number; target: number; velocity: number; speed: number };

export class Lerper {
  private tracks = new Map<string, Track>();
  private dt = 1 / 60;

  tick(dt: number) {
    // real elapsed time, capped so a throttled tab catches up in one step rather than crawling
    this.dt = Math.min(dt, 0.5);
    for (const t of this.tracks.values()) {
      const prev = t.current;
      const k = 1 - Math.exp(-t.speed * 6 * this.dt);
      t.current += (t.target - t.current) * k;
      if (Math.abs(t.target - t.current) < 1e-4) t.current = t.target;
      t.velocity = (t.current - prev) / this.dt;
    }
  }

  set(name: string, target: number, speed = 1): number {
    let t = this.tracks.get(name);
    if (!t) {
      t = { current: target, target, velocity: 0, speed };
      this.tracks.set(name, t);
    }
    t.target = target;
    t.speed = speed;
    return t.current;
  }

  get(name: string): Track | undefined {
    return this.tracks.get(name);
  }

  value(name: string): number {
    return this.tracks.get(name)?.current ?? 0;
  }

  velocity(name: string): number {
    return this.tracks.get(name)?.velocity ?? 0;
  }
}
