// A small seeded random number generator (mulberry32): the same seed gives
// the same island, the same wolves and the same screenshots, which is what
// makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A 2D value-noise field built from the seeded rng: smooth blobs for terrain. */
export function createNoise(random, cell = 8) {
  const grid = [];
  const size = 64;
  for (let i = 0; i < size * size; i += 1) grid.push(random());
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    const gx = (x / cell) % size;
    const gy = (y / cell) % size;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % size;
    const y1 = (y0 + 1) % size;
    const fx = smooth(gx - x0);
    const fy = smooth(gy - y0);
    const a = grid[y0 * size + x0];
    const b = grid[y0 * size + x1];
    const c = grid[y1 * size + x0];
    const d = grid[y1 * size + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
