// random.js — a small seeded random number generator and the noise
// helpers the world generator uses, so one seed always grows one vale.
// No Math.random anywhere in world generation: the same seed replays
// the same map, which keeps screenshots reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickFrom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function rangeRandom(rng, min, max) {
  return min + rng() * (max - min);
}

export function rangeIntRandom(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Value-noise field: smooth, cheap, good enough for grass patches and
// the fog's drift. `grid` is a flat array of random values, `cols` wide.
export function makeNoiseField(rng, cols, rows) {
  const grid = new Float32Array((cols + 1) * (rows + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  return function noiseAt(x, y) {
    const gx = Math.max(0, Math.min(cols - 0.001, x * cols));
    const gy = Math.max(0, Math.min(rows - 0.001, y * rows));
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = grid[y0 * (cols + 1) + x0];
    const b = grid[y0 * (cols + 1) + x0 + 1];
    const c = grid[(y0 + 1) * (cols + 1) + x0];
    const d = grid[(y0 + 1) * (cols + 1) + x0 + 1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
