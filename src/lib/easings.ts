export type Easing = (t: number) => number;

const cubicBezier = (x1: number, y1: number, x2: number, y2: number): Easing => {
  // Newton–Raphson solve of the bezier x(t) = x, then sample y(t)
  const sampleX = (t: number) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
  const sampleY = (t: number) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
  const slopeX = (t: number) => 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const s = slopeX(t);
      if (Math.abs(s) < 1e-6) break;
      t -= (sampleX(t) - x) / s;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
};

export const Easings = {
  linear: ((t) => t) as Easing,
  easeOutCubic: ((t) => 1 - Math.pow(1 - t, 3)) as Easing,
  easeInOutCubic: ((t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)) as Easing,
  easeOutQuart: ((t) => 1 - Math.pow(1 - t, 4)) as Easing,
  sigmoid:
    (k = 6): Easing =>
    (t) => {
      const s = (x: number) => 1 / (1 + Math.exp(-k * (x - 0.5)));
      return (s(t) - s(0)) / (s(1) - s(0));
    },
  cubicBezier,
};
