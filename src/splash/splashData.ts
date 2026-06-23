function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Star = { x: number; y: number; s: number; p: number };
export type Tree = { x: number; h: number; w: number };

export const STARS: Star[] = (() => {
  const r = mulberry(91);
  return Array.from({ length: 54 }, () => ({
    x: r() * 1080,
    y: 50 + r() * 720,
    s: 1 + r() * 1.8,
    p: r(),
  }));
})();

export const TREES: Tree[] = (() => {
  const r = mulberry(23);
  const arr: Tree[] = [];
  for (let x = -50; x < 1130; x += 56) {
    arr.push({ x: x + r() * 18, h: 120 + r() * 150, w: 44 + r() * 26 });
  }
  return arr;
})();
