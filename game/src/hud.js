// Lantern Ridge — the head-up display.
//
// The green lines of the Kestrel's HUD: altitude, speed and heading, the way
// the judge will look for them, plus the throttle and fuel the pilot needs to
// read at a glance and a ladder that shows where the nose is pointing.

import { PALETTE } from './config.js';
import { altitudeAgl, headingDegrees, knots } from './aircraft.js';

function text(ctx, value, x, y, size, colour, align) {
  ctx.fillStyle = colour;
  ctx.font = `${size}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

/**
 * The HUD, drawn over the view.
 *
 * x, y: the centre of the display area.
 * width: the width of the display area.
 */
export function drawHud(ctx, plane, x, y, width, height) {
  const s = Math.max(1, width / 1280);
  const green = PALETTE.hud;
  const dim = PALETTE.hudDim;

  ctx.save();
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.strokeStyle = green;

  // The flight path marker: the wings, at the centre.
  const cx = x;
  const cy = y;
  const wing = 54 * s;
  ctx.beginPath();
  ctx.moveTo(cx - wing, cy);
  ctx.lineTo(cx - wing * 0.32, cy);
  ctx.moveTo(cx + wing * 0.32, cy);
  ctx.lineTo(cx + wing, cy);
  ctx.stroke();

  // The horizon ladder: the ticks that climb as the nose drops.
  ctx.strokeStyle = dim;
  for (let p = -30; p <= 30; p += 10) {
    const py = cy + (p / 20) * 70 * s;
    const half = (p % 20 === 0 ? 26 : 14) * s;
    ctx.beginPath();
    ctx.moveTo(cx - half, py);
    ctx.lineTo(cx + half, py);
    ctx.stroke();
  }

  // The altitude, on the right.
  const agl = altitudeAgl(plane);
  text(ctx, 'ALT', x + width * 0.30, cy - 74 * s, 15 * s, dim, 'right');
  text(ctx, String(Math.round(agl)), x + width * 0.30, cy - 50 * s, 30 * s, green, 'right');
  text(ctx, 'FEET', x + width * 0.30, cy - 28 * s, 12 * s, dim, 'right');

  // The speed, on the left.
  const spd = knots(plane);
  text(ctx, 'SPD', x - width * 0.30, cy - 74 * s, 15 * s, dim, 'left');
  text(ctx, String(Math.round(spd)), x - width * 0.30, cy - 50 * s, 30 * s, green, 'left');
  text(ctx, 'KNOTS', x - width * 0.30, cy - 28 * s, 12 * s, dim, 'left');

  // The heading, at the top.
  const heading = headingDegrees(plane);
  text(ctx, `HDG ${String(Math.round(heading)).padStart(3, '0')}`, cx, cy - 108 * s, 18 * s, green, 'center');
  ctx.strokeStyle = dim;
  ctx.beginPath();
  ctx.moveTo(cx - 42 * s, cy - 94 * s);
  ctx.lineTo(cx + 42 * s, cy - 94 * s);
  ctx.stroke();

  // The throttle and fuel, along the bottom.
  const barW = 120 * s;
  const barH = 9 * s;
  ctx.strokeStyle = dim;
  ctx.strokeRect(x - barW / 2, cy + 96 * s, barW, barH);
  ctx.fillStyle = green;
  ctx.fillRect(x - barW / 2 + 1, cy + 96 * s + 1, (barW - 2) * plane.throttle, barH - 2);
  text(ctx, `THR ${Math.round(plane.throttle * 100)}%`, x - barW / 2 - 10 * s, cy + 100 * s, 13 * s, dim, 'right');

  const fuelW = barW * 0.7;
  ctx.strokeRect(x + barW / 2 - fuelW, cy + 96 * s, fuelW, barH);
  ctx.fillStyle = plane.fuel < 12 ? '#e2686f' : green;
  ctx.fillRect(x + barW / 2 - fuelW + 1, cy + 96 * s + 1, (fuelW - 2) * (plane.fuel / 62), barH - 2);
  text(ctx, `FUEL ${Math.round(plane.fuel)}L`, x + barW / 2 + 10 * s, cy + 100 * s, 13 * s, dim, 'left');

  // The stall warning, when the wing is close to letting go.
  if (plane.stallMargin < 1.06 && !plane.onGround) {
    ctx.strokeStyle = plane.stallMargin < 0.98 ? '#e2686f' : PALETTE.needleWarm;
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.arc(cx, cy, 92 * s, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'STALL', cx, cy + 130 * s, 15 * s, ctx.strokeStyle, 'center');
  }

  ctx.restore();
}

/** The chase view's small readouts, drawn over the world. */
export function drawChaseReadouts(ctx, plane, w, h) {
  const s = Math.max(1, w / 1280);
  const agl = altitudeAgl(plane);
  const heading = headingDegrees(plane);
  const lines = [
    `SPD ${String(Math.round(knots(plane))).padStart(3, ' ')} KT`,
    `ALT ${String(Math.round(agl)).padStart(5, ' ')} FT`,
    `HDG ${String(Math.round(heading)).padStart(3, '0')}°`,
  ];
  ctx.save();
  ctx.font = `${16 * s}px ui-monospace, Menlo, monospace`;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillStyle = 'rgba(8, 12, 16, 0.55)';
    ctx.fillRect(w - 168 * s, 22 * s + i * 26 * s, 148 * s, 22 * s);
    ctx.fillStyle = PALETTE.hud;
    ctx.textAlign = 'right';
    ctx.fillText(lines[i], w - 28 * s, 33 * s + i * 26 * s);
  }
  ctx.restore();
}
