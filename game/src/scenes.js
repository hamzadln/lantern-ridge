// Lantern Ridge — the screens between flights.
//
// The title, the briefing, the pause and the result. They are drawn over the
// same world, so the game never looks like it has been replaced by a menu.

import { PALETTE, SKY } from './config.js';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(9, 13, 18, ${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 160, 180, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function heading(ctx, text, x, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `600 ${size}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function body(ctx, text, x, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `${size}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** The title screen: the name, the region, and the three sorties. */
export function drawTitle(ctx, w, h, selected, clock) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, SKY.top);
  g.addColorStop(0.6, '#2f4f74');
  g.addColorStop(1, SKY.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // A ridge line behind the title.
  ctx.fillStyle = 'rgba(10, 16, 22, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 12) {
    const y =
      h * 0.62 -
      Math.sin(x / 220 + clock * 0.00006) * 40 -
      Math.sin(x / 90 + 1.7) * 16 -
      Math.sin(x / 430) * 60;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  const cx = w * 0.5;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3f7fb';
  ctx.font = `600 ${Math.round(w * 0.055)}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText('Lantern Ridge', cx, h * 0.3);
  ctx.fillStyle = 'rgba(215, 230, 240, 0.75)';
  ctx.font = `${Math.round(w * 0.017)}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText('A light aircraft over a coastal highland', cx, h * 0.3 + w * 0.032);

  const names = ['Field landing', 'Ring run', 'Supply drop'];
  const briefs = [
    'Take off from Lantern Field and put the Kestrel back on the strip.',
    'Five target rings are lit over the ridge. Fly through every one.',
    'Three villages are cut off. Drop the parcels at low level and come home.',
  ];
  const boxW = Math.min(w * 0.72, 760);
  const boxH = 230;
  const boxX = cx - boxW / 2;
  const boxY = h * 0.42;
  panel(ctx, boxX, boxY, boxW, boxH, 0.7);
  for (let i = 0; i < names.length; i += 1) {
    const y = boxY + 44 + i * 58;
    const active = i === selected;
    if (active) {
      ctx.fillStyle = 'rgba(232, 161, 60, 0.16)';
      ctx.fillRect(boxX + 14, y - 24, boxW - 28, 44);
      ctx.fillStyle = PALETTE.needleWarm;
      ctx.fillRect(boxX + 14, y - 24, 3, 44);
    }
    heading(ctx, `${i + 1}.  ${names[i]}`, boxX + 32, y, 21, active ? '#f3f7fb' : 'rgba(215, 230, 240, 0.8)');
    body(ctx, briefs[i], boxX + 32, y + 22, 15, 'rgba(190, 208, 222, 0.65)');
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(125, 251, 164, 0.9)';
  ctx.font = `${Math.round(w * 0.015)}px ui-monospace, Menlo, monospace`;
  ctx.fillText('Press 1, 2 or 3 to choose a sortie, or Enter to fly', cx, boxY + boxH + 40);
  ctx.fillStyle = 'rgba(190, 208, 222, 0.6)';
  ctx.font = `${Math.round(w * 0.013)}px ui-monospace, Menlo, monospace`;
  ctx.fillText('Mouse flies the stick · W climbs and S dives · A and D roll · Shift and Ctrl are the throttle', cx, boxY + boxH + 66);
}

/** The briefing, before the engine starts. */
export function drawBriefing(ctx, w, h, mission, plane) {
  ctx.fillStyle = 'rgba(9, 13, 18, 0.72)';
  ctx.fillRect(0, 0, w, h);
  const boxW = Math.min(w * 0.6, 620);
  const boxH = 230;
  const x = (w - boxW) / 2;
  const y = (h - boxH) / 2;
  panel(ctx, x, y, boxW, boxH);
  heading(ctx, mission.name.toUpperCase(), x + 34, y + 48, 26, '#f3f7fb');
  body(ctx, mission.brief, x + 34, y + 84, 17, 'rgba(200, 218, 232, 0.8)');
  body(ctx, `Objective: ${mission.goal}`, x + 34, y + 116, 15, PALETTE.hud);
  body(ctx, 'Take off from Lantern Field, heading 078.', x + 34, y + 142, 14, 'rgba(190, 208, 222, 0.65)');
  body(ctx, 'Space drops a parcel · C changes view · P pauses', x + 34, y + 166, 14, 'rgba(190, 208, 222, 0.65)');
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '16px ui-monospace, Menlo, monospace';
  ctx.fillText('Press Enter to start the engine', w / 2, y + boxH - 28);
}

/** The pause screen. */
export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(9, 13, 18, 0.66)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3f7fb';
  ctx.font = `600 ${Math.round(w * 0.04)}px "Inter", system-ui, sans-serif`;
  ctx.fillText('Paused', w / 2, h / 2 - 10);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '15px ui-monospace, Menlo, monospace';
  ctx.fillText('P to resume · R to restart the sortie · Esc for the title', w / 2, h / 2 + 26);
}

/** The result screen: what happened, and how well. */
export function drawResult(ctx, w, h, mission, plane, reason) {
  // A wash, not a curtain: the aeroplane and its instruments stay behind the card.
  ctx.fillStyle = 'rgba(7, 11, 16, 0.58)';
  ctx.fillRect(0, 0, w, h);

  const won = mission.outcome !== 'crashed';
  const titles = {
    landed: 'Down on the strip',
    rings: 'Every ring flown',
    drops: 'Parcels away',
    crashed: 'The Kestrel is on the ground',
  };

  const boxW = Math.min(w * 0.46, 520);
  const boxH = 262;
  const x = (w - boxW) / 2;
  const y = h * 0.22;
  panel(ctx, x, y, boxW, boxH, 0.9);

  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#f3f7fb' : '#e2686f';
  ctx.font = `600 ${Math.round(w * 0.035)}px "Inter", system-ui, sans-serif`;
  ctx.fillText(titles[mission.outcome] ?? 'Sortie over', w / 2, y + 48);

  ctx.fillStyle = 'rgba(205, 220, 232, 0.78)';
  ctx.font = '16px "Inter", system-ui, sans-serif';
  ctx.fillText(reason, w / 2, y + 78);

  const rows = [
    [mission.scoreLabel, String(mission.score)],
    ['Sortie time', `${mission.elapsed.toFixed(1)} s`],
    ['Fuel left', `${Math.round(plane.fuel)} L`],
    ['Damage', `${Math.round(plane.damage * 100)} %`],
  ];
  for (let i = 0; i < rows.length; i += 1) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(190, 208, 222, 0.7)';
    ctx.font = '15px "Inter", system-ui, sans-serif';
    ctx.fillText(rows[i][0], x + 30, y + 124 + i * 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === 0 ? PALETTE.hud : '#e8eef5';
    ctx.font = '600 17px ui-monospace, Menlo, monospace';
    ctx.fillText(rows[i][1], x + boxW - 30, y + 124 + i * 30);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '15px ui-monospace, Menlo, monospace';
  ctx.fillText('R to fly it again · Esc for the title', w / 2, y + boxH - 24);
}
