// Lantern Ridge — the renderer.
//
// The world is drawn as a camera-relative grid of ground quads: rows of
// increasing distance ahead of the aircraft, columns spreading to the edges of
// the view. Each quad is sampled from the heightmap, shaded by the low sun,
// coloured by the ground it covers and faded into the haze at the horizon.
//
// Two views share it: the chase view, where the Kestrel is in frame over the
// ridge, and the cockpit view, where the instrument panel is.

import { GROUND, PALETTE, SEA, SKY, WORLD } from './config.js';
import { FIELD_HEIGHT, groundColour, heightAt, kindAt, onRunway } from './terrain.js';

/** Rows of ground, near to far, each one further than the last. */
const ROWS = 22;
const ROW_START = 9;
const ROW_GROWTH = 1.38;
const COLS = 44;

/** A 3D point in world space, projected to the screen. */
function project(x, y, z, cam) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  // Into the camera's frame: forward, right, up.
  const cosH = Math.cos(cam.heading);
  const sinH = Math.sin(cam.heading);
  const forward = dx * sinH + dz * cosH;
  const right = dx * cosH - dz * sinH;
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const up = dy * cosP - forward * sinP;
  const depth = forward * cosP + dy * sinP;
  if (depth <= 1) return null;
  const scale = cam.focal / depth;
  return {
    sx: cam.cx + right * scale,
    sy: cam.cy - up * scale,
    depth,
    scale,
  };
}

/** The sky, the sun and the haze at the horizon. */
export function drawSky(ctx, cam, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.55, '#4a6f96');
  grad.addColorStop(0.86, SKY.horizon);
  grad.addColorStop(1, SKY.haze);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // The sun, low in the east.
  const sun = project(
    cam.x + SKY.sunDirection[0] * 4000,
    cam.y + SKY.sunDirection[1] * 4000,
    cam.z + SKY.sunDirection[2] * 4000,
    cam,
  );
  if (sun && sun.sx > -200 && sun.sx < w + 200) {
    const glow = ctx.createRadialGradient(sun.sx, sun.sy, 0, sun.sx, sun.sy, 190);
    glow.addColorStop(0, 'rgba(255, 217, 160, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 190, 120, 0.35)');
    glow.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.sx - 190, sun.sy - 190, 380, 380);
  }
}

/**
 * The clouds.
 *
 * They sit in world space on a grid of a kilometre, so they drift past the
 * aeroplane with the right parallax instead of following it.
 */
export function drawClouds(ctx, cam, w, h) {
  const cell = 1200;
  const cx = Math.floor(cam.x / cell);
  const cz = Math.floor(cam.z / cell);
  for (let dz = -3; dz <= 3; dz += 1) {
    for (let dx = -3; dx <= 3; dx += 1) {
      const gx = cx + dx;
      const gz = cz + dz;
      const seed = Math.abs(gx * 73856093 ^ gz * 19349663);
      const jitter = (seed % 1000) / 1000;
      if (jitter > 0.55) continue;
      const px = gx * cell + ((seed >> 3) % cell);
      const pz = gz * cell + ((seed >> 11) % cell);
      const altitude = 520 + ((seed >> 17) % 760);
      const q = project(px, cam.y + altitude, pz, cam);
      if (!q || q.depth > 9000) continue;
      if (q.sx < -200 || q.sx > w + 200 || q.sy < -160 || q.sy > h + 160) continue;

      // A cloud is a few overlapping puffs, each one soft at its edges.
      const size = 170 + ((seed >> 5) % 140);
      const puff = q.scale * size;
      for (let p = 0; p < 5; p += 1) {
        const ox = (p - 2) * puff * 0.46;
        const oy = ((seed >> (p * 3)) % 40) * q.scale - puff * 0.14;
        const rx = puff * (0.44 + ((seed >> (p * 2)) % 20) / 100);
        const ry = rx * 0.44;
        const soft = ctx.createRadialGradient(q.sx + ox, q.sy + oy, 0, q.sx + ox, q.sy + oy, rx);
        soft.addColorStop(0, 'rgba(252, 250, 246, 0.5)');
        soft.addColorStop(0.6, 'rgba(246, 240, 232, 0.28)');
        soft.addColorStop(1, 'rgba(240, 236, 230, 0)');
        ctx.fillStyle = soft;
        ctx.beginPath();
        ctx.ellipse(q.sx + ox, q.sy + oy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** The ground, as a grid of quads ahead of the camera. */
export function drawGround(ctx, cam, w, h) {
  const rows = [];
  let dist = ROW_START;
  for (let r = 0; r < ROWS; r += 1) {
    rows.push(dist);
    dist *= ROW_GROWTH;
  }

  // Draw far to near, so the near ground covers the far ground.
  for (let r = rows.length - 1; r >= 0; r -= 1) {
    const d = rows[r];
    const spread = d * 1.15 + 60;
    for (let c = 0; c < COLS; c += 1) {
      const t0 = c / COLS;
      const t1 = (c + 1) / COLS;
      const lat0 = (t0 - 0.5) * 2 * spread;
      const lat1 = (t1 - 0.5) * 2 * spread;
      const fwdX = Math.sin(cam.heading) * d;
      const fwdZ = Math.cos(cam.heading) * d;
      const rgtX = Math.cos(cam.heading);
      const rgtZ = -Math.sin(cam.heading);

      const x0 = cam.x + fwdX + rgtX * lat0;
      const z0 = cam.z + fwdZ + rgtZ * lat0;
      const x1 = cam.x + fwdX + rgtX * lat1;
      const z1 = cam.z + fwdZ + rgtZ * lat1;

      // The quad's far edge is the next row's near edge.
      const dNext = r + 1 < rows.length ? rows[r + 1] : d * ROW_GROWTH;
      const spreadNext = dNext * 1.15 + 60;
      const lat0n = (t0 - 0.5) * 2 * spreadNext;
      const lat1n = (t1 - 0.5) * 2 * spreadNext;
      const fx = Math.sin(cam.heading) * dNext;
      const fz = Math.cos(cam.heading) * dNext;
      const x2 = cam.x + fx + rgtX * lat1n;
      const z2 = cam.z + fz + rgtZ * lat1n;
      const x3 = cam.x + fx + rgtX * lat0n;
      const z3 = cam.z + fz + rgtZ * lat0n;

      const h00 = heightAt(x0, z0);
      const h10 = heightAt(x1, z1);
      const h11 = heightAt(x2, z2);
      const h01 = heightAt(x3, z3);

      const pA = project(x0, h00, z0, cam);
      const pB = project(x1, h10, z1, cam);
      const pC = project(x2, h11, z2, cam);
      const pD = project(x3, h01, z3, cam);
      if (!pA || !pB || !pC || !pD) continue;
      if (pA.depth > 6000) continue;

      // Cull quads that lie off the screen.
      const minX = Math.min(pA.sx, pB.sx, pC.sx, pD.sx);
      const maxX = Math.max(pA.sx, pB.sx, pC.sx, pD.sx);
      if (maxX < -20 || minX > w + 20) continue;
      const minY = Math.min(pA.sy, pB.sy, pC.sy, pD.sy);
      const maxY = Math.max(pA.sy, pB.sy, pC.sy, pD.sy);
      if (maxY < -20 || minY > h + 20) continue;

      // The colour of the ground at the quad's centre.
      const mx = (x0 + x1 + x2 + x3) / 4;
      const mz = (z0 + z1 + z2 + z3) / 4;
      const mh = (h00 + h10 + h11 + h01) / 4;
      const kind = kindAt(mx, mz);
      const slope = Math.hypot(
        heightAt(mx + 14, mz) - heightAt(mx - 14, mz),
        heightAt(mx, mz + 14) - heightAt(mx, mz - 14),
      ) / 28;

      const colour = groundColour(mx, mz, kind, slope, mh);

      // The light: the sun is low in the east, so slopes facing it are brighter.
      const sunX = SKY.sunDirection[0];
      const sunZ = SKY.sunDirection[2];
      const nx = (heightAt(mx + 14, mz) - heightAt(mx - 14, mz)) / 28;
      const nz = (heightAt(mx, mz + 14) - heightAt(mx, mz - 14)) / 28;
      const len = Math.hypot(nx, nz, 1);
      const light = clamp01((nx * sunX + nz * sunZ + 1.1) / (len * 1.6));
      let shade = 0.55 + 0.55 * light;
      if (kind === 0) shade = 0.9;

      // The haze: far ground fades into the horizon.
      const fog = clamp01((pA.depth - 500) / 3600);
      const rgb = hexToRgb(colour);
      const hazeRgb = hexToRgb(SKY.haze);
      const cr = Math.round(rgb[0] * shade * (1 - fog) + hazeRgb[0] * fog);
      const cg = Math.round(rgb[1] * shade * (1 - fog) + hazeRgb[1] * fog);
      const cb = Math.round(rgb[2] * shade * (1 - fog) + hazeRgb[2] * fog);

      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pA.sx, pA.sy);
      ctx.lineTo(pB.sx, pB.sy);
      ctx.lineTo(pC.sx, pC.sy);
      ctx.lineTo(pD.sx, pD.sy);
      ctx.closePath();
      ctx.fill();
      // The stroke closes the hairline seams between the quads.
      ctx.stroke();

      // The shoreline's foam, where the sea meets the land.
      if (kind === 0 && mh > -6 && mh < 3) {
        ctx.fillStyle = 'rgba(207, 233, 230, 0.35)';
        ctx.fill();
      }
    }
  }
}

/** The runway: the asphalt, then its markings and its lights. */
export function drawRunwayMarkings(ctx, cam, w, h) {
  const f = WORLD.field;
  const rad = (f.heading * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);

  // The asphalt, as one piece.
  const corner = (along, across) => {
    const px = f.x + sinH * along + cosH * across;
    const pz = f.z + cosH * along - sinH * across;
    return project(px, FIELD_HEIGHT + 0.2, pz, cam);
  };
  const asphalt = [
    corner(-f.length / 2, -f.width / 2),
    corner(f.length / 2, -f.width / 2),
    corner(f.length / 2, f.width / 2),
    corner(-f.length / 2, f.width / 2),
  ];
  if (asphalt.every((p) => p)) {
    ctx.fillStyle = GROUND.runway;
    ctx.beginPath();
    ctx.moveTo(asphalt[0].sx, asphalt[0].sy);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(asphalt[i].sx, asphalt[i].sy);
    ctx.closePath();
    ctx.fill();
  }

  const strip = (from, to, across, colour, width) => {
    const pts = [];
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      const along = from + (to - from) * t;
      const half = width / 2;
      const px = f.x + sinH * along + cosH * across;
      const pz = f.z + cosH * along - sinH * across;
      const q = project(px, FIELD_HEIGHT + 0.4, pz, cam);
      if (q) pts.push(q);
    }
    if (pts.length < 2) return;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1, width * 0.02 * pts[0].scale);
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.stroke();
  };

  // The edge lines and the centreline dashes.
  strip(-f.length / 2, f.length / 2, -f.width / 2 + 3, GROUND.runwayEdge, 1.2);
  strip(-f.length / 2, f.length / 2, f.width / 2 - 3, GROUND.runwayEdge, 1.2);
  for (let d = -f.length / 2 + 30; d < f.length / 2 - 30; d += 60) {
    strip(d, d + 26, 0, GROUND.runwayMark, 1.6);
  }
  // The thresholds.
  for (let i = 0; i < 6; i += 1) {
    const off = -f.width / 2 + 4 + i * 7;
    strip(-f.length / 2, -f.length / 2 + 22, off, GROUND.runwayMark, 4);
    strip(f.length / 2 - 22, f.length / 2, off, GROUND.runwayMark, 4);
  }
}

/** The runway's edge lights, lit at dawn. */
export function drawRunwayLights(ctx, cam) {
  const f = WORLD.field;
  const rad = (f.heading * Math.PI) / 180;
  const sinH = Math.sin(rad);
  const cosH = Math.cos(rad);
  ctx.fillStyle = PALETTE.panelGlow;
  for (let d = -f.length / 2; d <= f.length / 2; d += 45) {
    for (const across of [-f.width / 2, f.width / 2]) {
      const px = f.x + sinH * d + cosH * across;
      const pz = f.z + cosH * d - sinH * across;
      const q = project(px, FIELD_HEIGHT + 1.2, pz, cam);
      if (!q || q.sx < -10 || q.sx > cam.cx * 2 + 10) continue;
      const size = Math.max(1, 0.9 * q.scale);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(q.sx, q.sy, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

/** The target rings, lit and waiting to be flown through. */
export function drawRings(ctx, cam, rings, nextIndex) {
  for (let i = 0; i < rings.length; i += 1) {
    const ring = rings[i];
    const done = i < nextIndex;
    const isNext = i === nextIndex;
    const colour = done ? '#7a8a7e' : isNext ? '#ff8a3c' : '#e8e2d0';
    const radius = ring.radius;
    const segments = 28;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1.5, 2.4 * (cam.focal / 400));
    ctx.globalAlpha = done ? 0.45 : 1;
    ctx.beginPath();
    let started = false;
    for (let s = 0; s <= segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const px = ring.x + Math.cos(a) * radius;
      const py = ring.y + Math.sin(a) * radius * 0.62;
      const pz = ring.z;
      const q = project(px, py, pz, cam);
      if (!q) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(q.sx, q.sy);
        started = true;
      } else ctx.lineTo(q.sx, q.sy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // A light at the ring's centre, so it reads as a gate.
    const centre = project(ring.x, ring.y, ring.z, cam);
    if (centre) {
      ctx.fillStyle = colour;
      const size = Math.max(1.5, 1.6 * centre.scale);
      ctx.beginPath();
      ctx.arc(centre.sx, centre.sy, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * The Kestrel's own nose and wing roots, seen from the pilot's seat: the cowl
 * below the windscreen and the wings out to each side.
 */
export function drawCockpitFrame(ctx, plane, cam, w, h, panelTop) {
  // The Kestrel is a low-wing single, so all the pilot sees of her is the cowl:
  // a narrow nose at the bottom of the windscreen, with the spinner and the seam.
  const noseY = panelTop - h * 0.012;
  const halfW = w * 0.052;
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - halfW, noseY);
  ctx.quadraticCurveTo(w * 0.5, noseY + h * 0.055, w * 0.5 + halfW, noseY);
  ctx.closePath();
  ctx.fill();
  // The cowl's lip, and the seam down the nose.
  ctx.fillStyle = PALETTE.trim;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, noseY + h * 0.003, halfW * 0.92, h * 0.008, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 132, 142, 0.75)';
  ctx.lineWidth = Math.max(1, w * 0.0016);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, noseY + h * 0.008);
  ctx.lineTo(w * 0.5, noseY + h * 0.05);
  ctx.stroke();
  // The wing roots, just showing at each edge of the cowl.
  ctx.fillStyle = PALETTE.hullShade;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + side * halfW, noseY - h * 0.002);
    ctx.lineTo(w * 0.5 + side * w * 0.30, noseY - h * 0.028);
    ctx.lineTo(w * 0.5 + side * w * 0.30, noseY + h * 0.006);
    ctx.lineTo(w * 0.5 + side * halfW, noseY + h * 0.006);
    ctx.closePath();
    ctx.fill();
  }
}

/** The Kestrel, seen from behind: fuselage, wings, tail and its lit panel. */
export function drawAircraft(ctx, cam, plane, scale) {
  const behind = 16;
  const up = 3.4;
  const px = plane.x - Math.sin(plane.heading) * behind;
  const pz = plane.z - Math.cos(plane.heading) * behind;
  const py = plane.y + up;
  const q = project(px, py, pz, cam);
  if (!q) return;

  const s = q.scale * 4.2;
  ctx.save();
  ctx.translate(q.sx, q.sy);

  // The shadowed underside of the wing.
  ctx.fillStyle = PALETTE.hullShade;
  ctx.beginPath();
  ctx.moveTo(-s * 1.18, s * 0.04);
  ctx.lineTo(s * 1.18, s * 0.04);
  ctx.lineTo(s * 0.86, -s * 0.26);
  ctx.lineTo(-s * 0.86, -s * 0.26);
  ctx.closePath();
  ctx.fill();

  // The wing's leading edge, catching the light.
  ctx.strokeStyle = PALETTE.hull;
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(-s * 1.16, s * 0.03);
  ctx.lineTo(s * 1.16, s * 0.03);
  ctx.stroke();

  // The tailplane.
  ctx.fillStyle = PALETTE.hullShade;
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, s * 0.36);
  ctx.lineTo(s * 0.44, s * 0.36);
  ctx.lineTo(s * 0.30, s * 0.56);
  ctx.lineTo(-s * 0.30, s * 0.56);
  ctx.closePath();
  ctx.fill();

  // The fuselage.
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.19, s * 0.50, 0, 0, Math.PI * 2);
  ctx.fill();

  // The canopy: the glass, and the pilot's side of it.
  ctx.fillStyle = 'rgba(36, 52, 66, 0.92)';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.20, s * 0.135, s * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 232, 240, 0.5)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.stroke();

  // The engine cowl, and the propeller turning in front of it.
  ctx.fillStyle = PALETTE.trim;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.44, s * 0.16, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 236, 240, 0.45)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.56, s * 0.26, s * 0.05, 0, 0, Math.PI * 2);
  ctx.stroke();

  // The fin, with the stripe.
  ctx.fillStyle = PALETTE.trim;
  ctx.beginPath();
  ctx.moveTo(-s * 0.065, s * 0.42);
  ctx.lineTo(s * 0.065, s * 0.42);
  ctx.lineTo(s * 0.035, s * 0.68);
  ctx.lineTo(-s * 0.035, s * 0.68);
  ctx.closePath();
  ctx.fill();

  // The lift struts, from the fuselage to the wing.
  ctx.strokeStyle = PALETTE.hullShade;
  ctx.lineWidth = Math.max(1, s * 0.028);
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, s * 0.08);
  ctx.lineTo(-s * 0.62, s * 0.02);
  ctx.moveTo(s * 0.12, s * 0.08);
  ctx.lineTo(s * 0.62, s * 0.02);
  ctx.stroke();

  // The navigation lamps: red to port, green to starboard, white at the tail.
  const lamp = (x, y, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  lamp(-s * 1.16, s * 0.02, '#e2686f', Math.max(1, s * 0.045));
  lamp(s * 1.16, s * 0.02, '#52c98a', Math.max(1, s * 0.045));
  lamp(0, s * 0.66, '#f3f7fb', Math.max(1, s * 0.035));

  // The lit instrument panel, seen through the canopy.
  ctx.fillStyle = 'rgba(10, 14, 18, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.30, s * 0.13, s * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.panelGlow;
  ctx.beginPath();
  ctx.arc(0, -s * 0.30, Math.max(1, s * 0.03), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** The ground shadow under the aircraft, so it sits in the world. */
export function drawAircraftShadow(ctx, cam, plane) {
  const ground = heightAt(plane.x, plane.z);
  if (plane.y - ground > 900) return;
  const q = project(plane.x, ground + 0.5, plane.z, cam);
  if (!q) return;
  const size = 7.5 * q.scale;
  ctx.fillStyle = 'rgba(20, 24, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(q.sx, q.sy, size, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
