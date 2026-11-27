// Lantern Ridge — the terrain.
//
// One heightmap over the whole region, built once from seeded noise, then
// shaped by hand: the ridge in the north-west, the river out to the sea in the
// east, the lake, the town and the airfield's flat strip. The renderer asks
// this module for the ground height and the ground colour at any point.

import { GROUND, SEA, WORLD } from './config.js';

// --- seeded value noise ---------------------------------------------------

function hash2(x, y, seed) {
  let h = x * 374761393 + y * 668265263 + seed * 1274126177;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** Fractal noise: several octaves of value noise, each smaller and rougher. */
export function fbm(x, y, seed, octaves = 5) {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x * frequency, y * frequency, seed + i * 97) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

// --- the world ------------------------------------------------------------

const CELL = WORLD.size / WORLD.cells;

/** The heightmap, filled once at start-up. */
export const heights = new Float32Array(WORLD.cells * WORLD.cells);

/** The kind of ground each cell holds: 0 water, 1 sand, 2 grass, 3 forest, 4 field, 5 rock, 6 town. */
export const kinds = new Uint8Array(WORLD.cells * WORLD.cells);

/** The kind of ground each cell holds: 0 water, 1 sand, 2 grass, 3 forest, 4 field, 5 rock, 6 town, 7 rough pasture. */

function cellIndex(cx, cz) {
  return cz * WORLD.cells + cx;
}

function clampCell(v) {
  return Math.max(0, Math.min(WORLD.cells - 1, v));
}

/** The river's course: a smooth curve from the ridge to the sea. */
function riverCentre(t) {
  const x = 2200 + t * 2400 + Math.sin(t * 3.1) * 420;
  const z = 900 + t * 3600 - Math.sin(t * 2.2) * 520;
  return { x, z };
}

/** How near the river's course a point is, and how far along it the river is there. */
function riverNear(x, z) {
  let best = Infinity;
  let bestT = 0;
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const p = riverCentre(t);
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < best) {
      best = d;
      bestT = t;
    }
  }
  return { distance: best, t: bestT };
}

/** The height of the river's water at a point along its course. */
function riverSurface(t) {
  return 150 - t * 158;
}

/** The airfield's flat strip: the ground inside it is level, at field height. */
function fieldInfluence(x, z) {
  const f = WORLD.field;
  const dx = x - f.x;
  const dz = z - f.z;
  // Along the strip's axis, and across it.
  const rad = (f.heading * Math.PI) / 180;
  const along = dx * Math.sin(rad) - dz * Math.cos(rad);
  const across = dx * Math.cos(rad) + dz * Math.sin(rad);
  const halfLen = f.length / 2;
  const halfWidth = f.width / 2 + 260;
  const alongOut = Math.max(0, Math.abs(along) - halfLen);
  const acrossOut = Math.max(0, Math.abs(across) - halfWidth);
  const out = Math.hypot(alongOut, acrossOut);
  if (out === 0) return 1;
  return Math.max(0, 1 - out / 320);
}

/** Build the heightmap and the ground kinds. */
export function buildTerrain(seed = 7) {
  const field = WORLD.field;
  const fieldHeight = 118;
  for (let cz = 0; cz < WORLD.cells; cz += 1) {
    for (let cx = 0; cx < WORLD.cells; cx += 1) {
      const wx = (cx + 0.5) * CELL;
      const wz = (cz + 0.5) * CELL;

      // The ridge: high ground in the north-west corner, falling to the south-east.
      const ridge = 1 - Math.min(1, Math.hypot(wx - 900, wz - 900) / 3400);
      let h = fbm(wx / 1500, wz / 1500, seed, 5) * 210 + 40;
      h += Math.max(0, ridge) * Math.max(0, ridge) * 520;
      h += fbm(wx / 320, wz / 320, seed + 13, 3) * 46;

      // The sea in the east, the shoreline running roughly north-south.
      const coast = (wx - 4700) / 900;
      h -= Math.max(0, coast) * 260;

      // The river cuts a valley down to the sea, and the water lies in it.
      const near = riverNear(wx, wz);
      const valley = Math.max(0, 1 - near.distance / 460);
      h -= valley * valley * (90 + Math.max(0, (h - 60) * 0.55));
      const channel = Math.max(0, 1 - near.distance / 62);
      if (channel > 0) {
        const surface = riverSurface(near.t);
        h = h * (1 - channel) + Math.min(h, surface - 2) * channel;
      }

      // The lake sits in the river's mouth.
      const ld = Math.hypot(wx - WORLD.lake.x, wz - WORLD.lake.z);
      if (ld < WORLD.lake.radius * 1.5) {
        const k = Math.max(0, 1 - ld / (WORLD.lake.radius * 1.5));
        h = h * (1 - k) + (WORLD.seaLevel - 12) * k;
      }

      // The airfield's strip: levelled ground.
      const inf = fieldInfluence(wx, wz);
      if (inf > 0) h = h * (1 - inf) + fieldHeight * inf;

      // The town on the slope below the field.
      const td = Math.hypot(wx - WORLD.town.x, wz - WORLD.town.z);
      if (td < WORLD.town.radius) {
        const k = 1 - td / WORLD.town.radius;
        h = h * (1 - k * 0.7) + (fieldHeight - 26) * (k * 0.7);
      }

      heights[cellIndex(cx, cz)] = h;
    }
  }

  // The kinds, from height, slope and the patches of forest and field.
  for (let cz = 0; cz < WORLD.cells; cz += 1) {
    for (let cx = 0; cx < WORLD.cells; cx += 1) {
      const h = heights[cellIndex(cx, cz)];
      const x = (cx + 0.5) * CELL;
      const z = (cz + 0.5) * CELL;
      const hx = heights[cellIndex(clampCell(cx + 1), cz)] - heights[cellIndex(clampCell(cx - 1), cz)];
      const hz = heights[cellIndex(cx, clampCell(cz + 1))] - heights[cellIndex(cx, clampCell(cz - 1))];
      const slope = Math.hypot(hx, hz) / (2 * CELL);
      const patch = fbm(x / 420, z / 420, seed + 41, 3);
      // Fields are worked in blocks, the way farmland is: a grid of strips and
      // squares, each a little different from its neighbour.
      const blockX = Math.floor(x / 190);
      const blockZ = Math.floor(z / 150);
      const block = hash2(blockX, blockZ, seed + 77);

      let kind;
      if (h < WORLD.seaLevel + 3) kind = 0;
      else if (h < WORLD.seaLevel + 9) kind = 1;
      else if (slope > 0.42) kind = 5;
      else if (patch > 0.62) kind = 3;
      else if (patch > 0.56) kind = 7;
      else if (block > 0.58) kind = 4;
      else if (block > 0.42) kind = 7;
      else kind = 2;
      if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < WORLD.town.radius * 0.8) kind = 6;
      kinds[cellIndex(cx, cz)] = kind;
    }
  }
  return { heights, kinds };
}

/** The ground height at a world point, bilinearly. */
export function heightAt(x, z) {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  const fx = x / CELL - cx;
  const fz = z / CELL - cz;
  const x0 = clampCell(cx);
  const z0 = clampCell(cz);
  const x1 = clampCell(cx + 1);
  const z1 = clampCell(cz + 1);
  const h00 = heights[cellIndex(x0, z0)];
  const h10 = heights[cellIndex(x1, z0)];
  const h01 = heights[cellIndex(x0, z1)];
  const h11 = heights[cellIndex(x1, z1)];
  return h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
}

/** The kind of ground at a world point, nearest cell. */
export function kindAt(x, z) {
  const cx = clampCell(Math.floor(x / CELL));
  const cz = clampCell(Math.floor(z / CELL));
  return kinds[cellIndex(cx, cz)];
}

/** The height of the airfield's strip: the ground the wheels must find. */
export const FIELD_HEIGHT = 118;

/** Is this point on the runway's surface? */
export function onRunway(x, z) {
  const f = WORLD.field;
  const dx = x - f.x;
  const dz = z - f.z;
  const rad = (f.heading * Math.PI) / 180;
  const along = dx * Math.sin(rad) - dz * Math.cos(rad);
  const across = dx * Math.cos(rad) + dz * Math.sin(rad);
  return Math.abs(along) <= f.length / 2 && Math.abs(across) <= f.width / 2;
}

/** The direction the runway points, in radians. */
export function runwayHeading() {
  return (WORLD.field.heading * Math.PI) / 180;
}

/** The centre of the runway's threshold, the end a pilot aims at. */
export function runwayThreshold() {
  const f = WORLD.field;
  const rad = runwayHeading();
  return {
    x: f.x - Math.sin(rad) * (f.length / 2),
    z: f.z - Math.cos(rad) * (f.length / 2),
  };
}

/** The colour of the ground at a point, lit by the sun and shaded by its slope. */
export function groundColour(x, z, kind, slope, height) {
  if (kind === 0) return height < 0 ? SEA.deep : SEA.shallow;
  switch (kind) {
    case 1:
      return GROUND.sand;
    case 3:
      return slope > 0.3 ? GROUND.forestDeep : GROUND.forest;
    case 4:
      return GROUND.field;
    case 5:
      return GROUND.rock;
    case 6:
      return GROUND.town;
    case 7:
      return GROUND.grassDry;
    default:
      return GROUND.grass;
  }
}

/** Is the point inside the sea? */
export function isWater(x, z) {
  return kindAt(x, z) === 0;
}
