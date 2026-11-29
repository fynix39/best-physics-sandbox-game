// TumbleWorks — shared constants and a tiny seeded random generator.
// One job: the numbers every other module agrees on, and deterministic
// randomness so a screenshot scene stages the same way every load.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const STEP = 1 / 60;
export const GRAVITY = 1500; // px / s^2 at gravity scale 1
export const FLOOR_Y = 648;
export const GAP_X0 = 560;
export const GAP_X1 = 800;

/** Mulberry32: small, fast, seedable. Used for dust, wood grain and scenes. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
