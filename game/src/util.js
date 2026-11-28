// Small shared helpers: seeded RNG (deterministic world building and
// screenshot poses), clamping and angle wrapping. No allocations in the
// hot loop beyond what callers already own.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;

// Wrap an angle to [-PI, PI].
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Forward vector for a heading (0 = north = -Z, positive turns east).
export function headingForward(heading, out) {
  out.set(Math.sin(heading), 0, -Math.cos(heading));
  return out;
}

// Y-rotation that aims a model's nose (built facing -Z) along a world
// direction (dx, dz). Three.js rotation.y turns -Z toward -X first,
// hence the negated arguments — getting this wrong makes aircraft fly
// sideways, which the cover screenshot gleefully exposed.
export function yawForDir(dx, dz) {
  return Math.atan2(-dx, -dz);
}

// Soft round sprite texture for points (stars, rain, spray) — bare
// PointsMaterial draws squares, which read as confetti, not weather.
export function makeDotTexture(THREE, rgb = '255,255,255') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(0.55, `rgba(${rgb},0.55)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
