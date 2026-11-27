// Lantern Ridge — the instrument panel.
//
// Six round instruments in the usual arrangement, plus the engine gauges the
// Kestrel's owner added: fuel, throttle and damage. They are drawn as glass
// over a dark panel, with bezels, tick marks and needles that catch the light.

import { PALETTE } from './config.js';
import { altitudeAgl, headingDegrees, knots } from './aircraft.js';

function bezel(ctx, cx, cy, r) {
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#20252b');
  grad.addColorStop(0.75, '#14181d');
  grad.addColorStop(1, '#0c0f12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bezel;
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.stroke();

  // The glass, lit from above.
  const glass = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.4, cy + r);
  glass.addColorStop(0, 'rgba(190, 215, 230, 0.16)');
  glass.addColorStop(0.4, 'rgba(190, 215, 230, 0.03)');
  glass.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
  ctx.fill();
}

function needle(ctx, cx, cy, angle, length, width, colour) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-width, width * 1.6);
  ctx.lineTo(0, -length);
  ctx.lineTo(width, width * 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function hub(ctx, cx, cy, r) {
  ctx.fillStyle = '#0b0e11';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 220, 210, 0.5)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.stroke();
}

function label(ctx, text, cx, cy, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `${size}px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);
}

/** The airspeed indicator. */
function drawAirspeed(ctx, cx, cy, r, value) {
  bezel(ctx, cx, cy, r);
  const start = -Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (let k = 0; k <= 10; k += 1) {
    const a = start + (sweep * k) / 10;
    const inner = k % 2 === 0 ? r * 0.72 : r * 0.78;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.stroke();
  }
  // The stall band, in red.
  ctx.strokeStyle = 'rgba(226, 104, 111, 0.9)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.83, start, start + sweep * 0.12);
  ctx.stroke();

  const t = Math.max(0, Math.min(1, (value - 30) / 120));
  needle(ctx, cx, cy, start + sweep * t, r * 0.68, r * 0.045, PALETTE.needle);
  hub(ctx, cx, cy, r);
  label(ctx, 'AIRSPEED', cx, cy + r * 0.42, r * 0.15, 'rgba(225, 225, 215, 0.7)');
  label(ctx, `${Math.round(value)}`, cx, cy - r * 0.34, r * 0.2, '#e8e4d8');
  label(ctx, 'KNOTS', cx, cy - r * 0.16, r * 0.12, 'rgba(225, 225, 215, 0.55)');
}

/** The attitude indicator: the horizon and the wings that stay level. */
function drawAttitude(ctx, cx, cy, r, pitch, roll) {
  bezel(ctx, cx, cy, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const off = (pitch / Math.PI / 2) * r * 1.7;
  ctx.fillStyle = '#3c6f9e';
  ctx.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
  ctx.fillStyle = '#6b5233';
  ctx.fillRect(-r * 2, off, r * 4, r * 2);
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(-r * 2, off);
  ctx.lineTo(r * 2, off);
  ctx.stroke();
  // The pitch ladder.
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.022);
  for (let p = -30; p <= 30; p += 10) {
    if (p === 0) continue;
    const y = off - (p / 90) * r * 1.7;
    const half = r * (p % 20 === 0 ? 0.3 : 0.16);
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.lineTo(half, y);
    ctx.stroke();
  }
  ctx.restore();

  // The aircraft's wings, fixed to the case.
  ctx.strokeStyle = PALETTE.needleWarm;
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.46, cy);
  ctx.lineTo(cx - r * 0.14, cy);
  ctx.moveTo(cx + r * 0.14, cy);
  ctx.lineTo(cx + r * 0.46, cy);
  ctx.stroke();
  ctx.fillStyle = PALETTE.needleWarm;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.045, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'ATTITUDE', cx, cy + r * 0.42, r * 0.15, 'rgba(225, 225, 215, 0.7)');
}

/** The altimeter: the height above the ground, and the height above the sea. */
function drawAltimeter(ctx, cx, cy, r, feet) {
  bezel(ctx, cx, cy, r);
  const start = -Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (let k = 0; k <= 10; k += 1) {
    const a = start + (sweep * k) / 10;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.stroke();
  }
  const t = ((feet % 1000) / 1000 + 1) % 1;
  needle(ctx, cx, cy, start + sweep * t, r * 0.62, r * 0.04, PALETTE.needle);
  // The thousands hand.
  const t2 = ((feet % 10000) / 10000 + 1) % 1;
  needle(ctx, cx, cy, start + sweep * t2, r * 0.44, r * 0.055, PALETTE.needleWarm);
  hub(ctx, cx, cy, r);
  label(ctx, `${Math.round(feet)}`, cx, cy - r * 0.34, r * 0.19, '#e8e4d8');
  label(ctx, 'FEET AGL', cx, cy + r * 0.42, r * 0.14, 'rgba(225, 225, 215, 0.7)');
}

/** The heading indicator: a compass card that turns under the aeroplane. */
function drawHeading(ctx, cx, cy, r, degrees) {
  bezel(ctx, cx, cy, r);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-((degrees * Math.PI) / 180));
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.85)';
  ctx.lineWidth = Math.max(1, r * 0.028);
  for (let k = 0; k < 36; k += 1) {
    const a = (k / 36) * Math.PI * 2;
    const inner = k % 9 === 0 ? r * 0.6 : k % 3 === 0 ? r * 0.68 : r * 0.74;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232, 228, 216, 0.95)';
  ctx.font = `${r * 0.19}px ui-monospace, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const marks = [['N', 0], ['E', 9], ['S', 18], ['W', 27]];
  for (const [name, idx] of marks) {
    const a = (idx / 36) * Math.PI * 2;
    ctx.fillText(name, Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48);
  }
  ctx.restore();

  // The lubber line and the aeroplane's mark.
  ctx.strokeStyle = PALETTE.needleWarm;
  ctx.lineWidth = Math.max(1.5, r * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.84);
  ctx.lineTo(cx, cy - r * 0.3);
  ctx.stroke();
  ctx.fillStyle = PALETTE.needleWarm;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.34);
  ctx.lineTo(cx - r * 0.09, cy + r * 0.12);
  ctx.lineTo(cx + r * 0.09, cy + r * 0.12);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${String(Math.round(degrees)).padStart(3, '0')}`, cx, cy + r * 0.42, r * 0.17, '#e8e4d8');
}

/** The turn coordinator: the little aeroplane that banks. */
function drawTurn(ctx, cx, cy, r, roll) {
  bezel(ctx, cx, cy, r);
  const t = Math.max(-1, Math.min(1, roll / 0.6));
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.2, cy);
  ctx.moveTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.5);
  ctx.strokeStyle = PALETTE.needle;
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, 0);
  ctx.lineTo(0, 0);
  ctx.lineTo(r * 0.5, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -r * 0.34);
  ctx.stroke();
  ctx.restore();
  hub(ctx, cx, cy, r);
  label(ctx, 'TURN', cx, cy + r * 0.42, r * 0.15, 'rgba(225, 225, 215, 0.7)');
}

/** The vertical speed indicator. */
function drawVerticalSpeed(ctx, cx, cy, r, vs) {
  bezel(ctx, cx, cy, r);
  const start = -Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (let k = 0; k <= 6; k += 1) {
    const a = start + (sweep * k) / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.stroke();
  }
  const t = Math.max(0, Math.min(1, (vs + 8) / 16));
  needle(ctx, cx, cy, start + sweep * t, r * 0.66, r * 0.042, PALETTE.needle);
  hub(ctx, cx, cy, r);
  label(ctx, `${vs >= 0 ? '+' : ''}${vs.toFixed(1)}`, cx, cy - r * 0.34, r * 0.18, '#e8e4d8');
  label(ctx, 'M/S', cx, cy - r * 0.16, r * 0.13, 'rgba(225, 225, 215, 0.55)');
  label(ctx, 'VERT SPEED', cx, cy + r * 0.42, r * 0.14, 'rgba(225, 225, 215, 0.7)');
}

/** A small engine gauge: a bar or a dial with a reading. */
function drawEngineGauge(ctx, cx, cy, r, value, text, colour, name) {
  bezel(ctx, cx, cy, r);
  const t = Math.max(0, Math.min(1, value));
  ctx.strokeStyle = 'rgba(225, 225, 215, 0.35)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * t);
  ctx.stroke();
  label(ctx, text, cx, cy - r * 0.08, r * 0.26, '#e8e4d8');
  if (name) label(ctx, name, cx, cy + r * 0.42, r * 0.19, 'rgba(225, 225, 215, 0.55)');
}

/**
 * The whole panel: the six-pack on the left, the engine column on the right,
 * the whole group centred in the screen.
 *
 * The panel's height is returned so the caller can put the windscreen above it.
 */
export function drawPanel(ctx, plane, screenWidth, screenHeight, mission) {
  const r = Math.min(screenWidth * 0.047, screenHeight * 0.074);
  const gap = r * 2.42;
  const gr = r * 0.8;
  const packWidth = gap * 2 + r * 2;
  const groupWidth = packWidth + r * 0.6 + gr * 2.3;
  const x0 = (screenWidth - groupWidth) / 2;
  const panelHeight = r * 4.95;
  const y = screenHeight - panelHeight;
  const topY = y + r * 1.25;

  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y, screenWidth, panelHeight);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, y, screenWidth, 2);

  const agl = altitudeAgl(plane);
  const heading = headingDegrees(plane);
  const spd = knots(plane);
  const c0 = x0 + r * 1.3;

  drawAirspeed(ctx, c0, topY, r, spd);
  drawAttitude(ctx, c0 + gap, topY, r, plane.pitch, plane.roll);
  drawAltimeter(ctx, c0 + gap * 2, topY, r, agl);
  drawTurn(ctx, c0, topY + r * 2.45, r, plane.roll);
  drawHeading(ctx, c0 + gap, topY + r * 2.45, r, heading);
  drawVerticalSpeed(ctx, c0 + gap * 2, topY + r * 2.45, r, plane.verticalSpeed);

  // The engine column, on the right of the six-pack.
  const gx = x0 + packWidth + r * 0.6 + gr;
  drawEngineGauge(ctx, gx, topY, gr, plane.fuel / 62, `${Math.round(plane.fuel)}`, '#6fd39b', 'FUEL L');
  drawEngineGauge(ctx, gx, topY + gr * 1.9, gr, plane.throttle, `${Math.round(plane.throttle * 100)}`, '#e8a13c', 'THR %');
  drawEngineGauge(ctx, gx, topY + gr * 3.4, gr, plane.damage, `${Math.round(plane.damage * 100)}`, plane.damage > 0.4 ? '#e2686f' : '#8f9aa4', 'DMG %');

  // The sortie's name and objective, on the left of the panel.
  if (mission) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(225, 225, 215, 0.45)';
    ctx.font = `${r * 0.2}px ui-monospace, Menlo, monospace`;
    ctx.fillText('SORTIE', 34, y + r * 1.1);
    ctx.fillStyle = '#e8e4d8';
    ctx.font = `600 ${r * 0.42}px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(mission.name.toUpperCase(), 34, y + r * 1.8);
    ctx.fillStyle = 'rgba(190, 208, 222, 0.55)';
    ctx.font = `${r * 0.22}px ui-monospace, Menlo, monospace`;
    ctx.fillText(mission.goal.toUpperCase(), 34, y + r * 2.5);
    ctx.fillStyle = 'rgba(125, 251, 164, 0.8)';
    ctx.fillText(`${mission.score} PTS`, 34, y + r * 3.4);
  }

  return { top: y, height: panelHeight };
}
