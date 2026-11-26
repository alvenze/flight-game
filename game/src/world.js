// world.js - the Kestrel Valley: a heightfield with a river bending
// through patchwork fields, a lake, a pine forest, a small town, one
// asphalt runway, and the golden rings hung in the air. Everything is a
// pure function of world coordinates, so the valley never changes.

import { fbm2, hash2 } from './random.js';
import { WORLD } from './config.js';

const HALF = WORLD.size / 2;

export function wrapCoord(v) {
  while (v > HALF) v -= WORLD.size;
  while (v < -HALF) v += WORLD.size;
  return v;
}

export function riverCenterX(z) {
  return Math.sin(z * 0.0011) * 620 + Math.sin(z * 0.00037 + 1.7) * 380;
}

const RUNWAY = WORLD.runway;

// Height of the terrain in metres at a world point. The runway apron is
// flattened, the valley floor is gentle, and the rim mountains rise on
// the far north and east so a chase view always has a skyline.
export function terrainHeight(x, z) {
  const wx = wrapCoord(x);
  const wz = wrapCoord(z);
  const broad = fbm2(wx * 0.00035 + 3.1, wz * 0.00035 + 8.4);
  const detail = fbm2(wx * 0.0021 + 11.0, wz * 0.0021 + 5.0);
  let h = 12 + broad * 120 + detail * 16;

  // The rim follows its own very low-frequency profile, so the skyline
  // rolls like a ridge instead of spiking from column to column.
  const rimProfile = fbm2(wx * 0.00016 + 9.0, wz * 0.00016 + 2.0);
  const rimN = smoothstep(1700, 3600, wz);
  const rimE = smoothstep(2100, 3800, wx);
  const rimW = smoothstep(-2100, -3800, wx);
  h += rimN * 340 * (0.55 + rimProfile * 0.65);
  h += rimE * 150 * (0.5 + rimProfile * 0.6);
  h += rimW * 140 * (0.5 + rimProfile * 0.6);

  // Carve the river bed and the lake basin down to the water.
  const riverDist = Math.abs(wx - riverCenterX(wz));
  h = Math.min(h, mix(h, 2.5, smoothstep(120, 26, riverDist)));
  const lakeDist = Math.hypot(wx - WORLD.lake.x, wz - WORLD.lake.z);
  h = Math.min(h, mix(h, 2.0, smoothstep(WORLD.lake.radius, WORLD.lake.radius * 0.45, lakeDist)));

  // Flatten the airfield, with a wide gentle plain around it so the
  // strip sits in a believable bowl of flat farmland.
  const dx = Math.abs(wx - RUNWAY.x);
  const dz = Math.abs(wz - RUNWAY.z);
  const apron = smoothstep(210, 90, Math.max(dx, dz - RUNWAY.length / 2));
  h = mix(h, 14, apron);
  const plainDist = Math.hypot(wx - RUNWAY.x, wz - RUNWAY.z);
  h = mix(h, Math.min(h, 26), smoothstep(820, 330, plainDist));
  return h;
}

// What the ground is made of at a point: drives the strip colours.
export function surfaceAt(x, z) {
  const wx = wrapCoord(x);
  const wz = wrapCoord(z);
  const h = terrainHeight(wx, wz);

  if (isOnRunway(wx, wz)) return { kind: 'runway', h };
  const apronDx = Math.abs(wx - RUNWAY.x);
  const apronDz = Math.abs(wz - RUNWAY.z);
  if (apronDx < 95 && apronDz < RUNWAY.length / 2 + 95) return { kind: 'apron', h };

  const riverDist = Math.abs(wx - riverCenterX(wz));
  if (riverDist < 34 && h < 9) return { kind: 'water', h };
  const lakeDist = Math.hypot(wx - WORLD.lake.x, wz - WORLD.lake.z);
  if (lakeDist < WORLD.lake.radius * 0.82 && h < 9) return { kind: 'water', h };
  if (h < 10.5) return { kind: 'sand', h };

  if (h > 300) return { kind: 'snow', h };
  if (h > 190) return { kind: 'rock', h };

  const forestNoise = fbm2(wx * 0.0011 + 21.0, wz * 0.0011 + 17.0);
  if (forestNoise > 0.56 && h > 40) return { kind: 'forest', h };

  // Patchwork fields: a coarse grid, each cell its own crop.
  const cell = hash2(Math.floor(wx / 190), Math.floor(wz / 190));
  if (cell < 0.3) return { kind: 'fieldGold', h };
  if (cell < 0.55) return { kind: 'fieldGreen', h };
  if (cell < 0.78) return { kind: 'fieldPale', h };
  return { kind: 'meadow', h };
}

export function isOnRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 && Math.abs(z - RUNWAY.z) < RUNWAY.length / 2;
}

// Distance across the runway strip (0 = centreline) and along it, for
// touchdown scoring. Null when far away.
export function runwayFrame(x, z) {
  const across = wrapCoord(x) - RUNWAY.x;
  const along = wrapCoord(z) - RUNWAY.z;
  if (Math.abs(across) > 130 || Math.abs(along) > RUNWAY.length / 2 + 160) return null;
  return { across, along, length: RUNWAY.length, width: RUNWAY.width };
}

// Scenery the renderer projects as sprites: pines on the forest edge,
// houses in the town, and the windsock by the runway.
export function sceneryNear(x, z, radius) {
  const out = [];
  const cellSize = 260;
  const cx = Math.floor(x / cellSize);
  const cz = Math.floor(z / cellSize);
  const span = Math.ceil(radius / cellSize);
  for (let ix = cx - span; ix <= cx + span; ix++) {
    for (let iz = cz - span; iz <= cz + span; iz++) {
      const r = hash2(ix * 3 + 91, iz * 3 + 47);
      const px = ix * cellSize + r * 190 + 30;
      const pz = iz * cellSize + hash2(ix + 7, iz + 13) * 190 + 30;
      const s = surfaceAt(px, pz);
      if (s.kind === 'forest') out.push({ kind: 'pine', x: px, z: pz, h: s.h, size: 13 + r * 9 });
      else if (s.kind === 'rock') out.push({ kind: 'pine', x: px, z: pz, h: s.h, size: 9 + r * 6 });
    }
  }
  const town = WORLD.town;
  for (let i = 0; i < 14; i++) {
    const hx = town.x + (hash2(i, 501) - 0.5) * 330;
    const hz = town.z + (hash2(i, 777) - 0.5) * 330;
    out.push({ kind: 'house', x: hx, z: hz, h: terrainHeight(hx, hz), size: 15 + hash2(i, 31) * 8, hue: hash2(i, 97) });
  }
  out.push({ kind: 'windsock', x: RUNWAY.x + 42, z: RUNWAY.z - RUNWAY.length / 2 + 26, h: 14, size: 15 });
  out.push({ kind: 'hangar', x: RUNWAY.x - 68, z: RUNWAY.z - 120, h: 14, size: 30 });
  out.push({ kind: 'hangar', x: RUNWAY.x - 68, z: RUNWAY.z - 40, h: 14, size: 24 });
  out.push({ kind: 'tower', x: RUNWAY.x + 74, z: RUNWAY.z + 60, h: 14, size: 34 });
  return out;
}

// A drifting cloud deck: fixed seeds, positions drift slowly with time.
export function cloudAt(index, time) {
  const r1 = hash2(index, 1234);
  const r2 = hash2(index, 987);
  const drift = time * (2.2 + r1 * 2.4);
  return {
    x: wrapCoord(r1 * WORLD.size - HALF + drift),
    z: r2 * WORLD.size - HALF,
    alt: 620 + r1 * 330,
    size: 260 + r2 * 320,
  };
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function mix(a, b, t) {
  return a + (b - a) * t;
}
