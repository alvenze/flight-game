// random.js - deterministic randomness. A seeded generator plus a small
// value-noise field, so the valley looks the same on every visit and the
// screenshot scenes render identically for whoever opens them.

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

// Stable hash of an integer lattice point, in [0, 1). Used by the noise
// field and by the patchwork fields so no table has to be stored.
export function hash2(ix, iz) {
  let h = ix * 374761393 + iz * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Bilinear value noise over the integer lattice, one octave.
export function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

// Three stacked octaves: broad hills, medium bumps, fine detail.
export function fbm2(x, z) {
  return (
    noise2(x, z) * 0.62 +
    noise2(x * 2.13 + 7.3, z * 2.13 + 3.1) * 0.26 +
    noise2(x * 4.71 + 13.7, z * 4.71 + 9.2) * 0.12
  );
}
