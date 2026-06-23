export const Easing = {
  linear: (t: number) => t,
  easeOutCubic: (t: number) => {
    const x = t - 1;
    return x * x * x + 1;
  },
  easeInOutCubic: (t: number) =>
    t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
  easeOutBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
};

export function appear(
  t: number,
  start: number,
  dur: number,
  ease: (value: number) => number = Easing.easeOutCubic,
) {
  if (t <= start) return 0;
  if (t >= start + dur) return 1;
  return ease((t - start) / dur);
}

export function lerp(a: number, b: number, p: number) {
  return a + (b - a) * p;
}
