// Street Strikers — small vector and movement helpers, no dependencies.
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function len(x, y) {
  return Math.hypot(x, y);
}
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
// Move a point toward a target at `speed` px/s for `dt` seconds. Returns true
// when it arrives (within 2px).
export function stepToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return true;
  const s = Math.min(d, speed * dt);
  p.x += (dx / d) * s;
  p.y += (dy / d) * s;
  return s >= d - 0.01;
}
// Accelerate a player's velocity vector toward a desired velocity.
// NOTE: `v` is a player (with .vx/.vy); never steer .x/.y, which are position.
export function steerVelocity(v, dvx, dvy, accel, dt) {
  const dx = dvx - v.vx;
  const dy = dvy - v.vy;
  const d = Math.hypot(dx, dy);
  const maxStep = accel * dt;
  if (d <= maxStep || d === 0) {
    v.vx = dvx;
    v.vy = dvy;
  } else {
    v.vx += (dx / d) * maxStep;
    v.vy += (dy / d) * maxStep;
  }
}
// Deterministic PRNG (mulberry32) so a scripted scene plays the same twice.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
