export const AUTO_TIMINGS = {
  lockGraceMs: [2000, 6000],
  bluffMs: [8000, 20000],
  stepMaxMs: 90000,
  hostIdleMs: 5000,
} as const;

export function randomIn([lo, hi]: readonly [number, number], rng: () => number = Math.random): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
