// Lantern Ridge — the main loop.
//
// The game states are title, briefing, flying, paused and results. The camera
// sits either behind the Kestrel or in the pilot's seat; C changes over. The
// loop steps the flight model, draws the world, the aircraft, the instruments
// and the HUD, and checks the mission.

import { PLANE, UNITS, WORLD } from './config.js';
import { createAircraft, resetToField, stepFlight } from './aircraft.js';
import { buildTerrain, FIELD_HEIGHT, heightAt, onRunway } from './terrain.js';
import { drawAircraft, drawAircraftShadow, drawClouds, drawCockpitFrame, drawGround, drawRings, drawRunwayLights, drawRunwayMarkings, drawSky } from './render.js';
import { drawPanel } from './instruments.js';
import { drawChaseReadouts, drawHud } from './hud.js';
import { bindControls, input, readInput, wasPressed } from './input.js';
import { checkDrop, checkRing, createMission, missionPrompt, scoreLanding } from './missions.js';
import { drawBriefing, drawPause, drawResult, drawTitle } from './scenes.js';
import { applyPose, poseFor } from './shots.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');

const state = {
  mode: 'title',
  selected: 0,
  plane: createAircraft(),
  mission: null,
  view: 'chase',
  clock: 0,
  message: '',
  messageUntil: 0,
};

buildTerrain(7);

// The size of the drawing surface, kept to the device's own pixels.
function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  state.width = w;
  state.height = h;
}
window.addEventListener('resize', resize);
resize();

function startMission(id) {
  state.mission = createMission(id);
  resetToField(state.plane);
  state.mode = 'briefing';
}

function beginFlight() {
  state.mission.startedAt = state.clock;
  state.mode = 'flying';
  state.plane.engineOn = true;
}

function endFlight(outcome, reason) {
  state.mission.finished = true;
  state.mission.outcome = outcome;
  state.mission.reason = reason;
  state.mode = 'results';
}

function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.clock + seconds;
}

// --- keys -----------------------------------------------------------------

bindControls(canvas, (code) => {
  if (state.mode === 'title') {
    if (code === 'Digit1') startMission('field-landing');
    else if (code === 'Digit2') startMission('ring-run');
    else if (code === 'Digit3') startMission('supply-drop');
    else if (code === 'ArrowDown') state.selected = (state.selected + 1) % 3;
    else if (code === 'ArrowUp') state.selected = (state.selected + 2) % 3;
    else if (code === 'Enter' || code === 'Space') startMission(['field-landing', 'ring-run', 'supply-drop'][state.selected]);
    return;
  }
  if (state.mode === 'briefing') {
    if (code === 'Enter' || code === 'Space') beginFlight();
    else if (code === 'Escape') state.mode = 'title';
    return;
  }
  if (state.mode === 'results') {
    if (code === 'KeyR') startMission(state.mission.id);
    else if (code === 'Escape') state.mode = 'title';
    return;
  }
  if (state.mode === 'flying') {
    if (code === 'KeyC') state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    else if (code === 'KeyP') state.mode = 'paused';
    else if (code === 'Space' && state.mission.id === 'supply-drop') checkDrop(state.mission, state.plane);
  }
});

window.addEventListener('keydown', (event) => {
  if (state.mode === 'paused') {
    if (event.code === 'KeyP' || event.code === 'Escape') state.mode = 'flying';
    else if (event.code === 'KeyR') startMission(state.mission.id);
  }
});

// --- the camera -----------------------------------------------------------

function camera() {
  const plane = state.plane;
  if (state.view === 'cockpit') {
    return {
      x: plane.x + Math.sin(plane.heading) * 1.2,
      y: plane.y + 1.35,
      z: plane.z + Math.cos(plane.heading) * 1.2,
      heading: plane.heading,
      // The pilot looks a little below the nose, the way they do on approach.
      pitch: plane.pitch * 0.9 - 0.075,
      cx: state.width / 2,
      cy: state.height / 2,
      focal: state.width * 0.55,
    };
  }
  return {
    x: plane.x - Math.sin(plane.heading) * 34,
    y: plane.y + 9.5,
    z: plane.z - Math.cos(plane.heading) * 34,
    heading: plane.heading,
    pitch: -0.12,
    cx: state.width / 2,
    cy: state.height / 2,
    focal: state.width * 0.5,
  };
}

// --- the loop -------------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.clock += dt * 1000;

  if (state.mode === 'flying') {
    readInput(dt);
    const controls = { pitch: input.pitch, roll: input.roll, yaw: input.yaw, throttle: input.throttle };
    stepFlight(state.plane, controls, dt);
    state.mission.elapsed = (state.clock - state.mission.startedAt) / 1000;

    // The mission's own checks.
    if (state.mission.id === 'ring-run' && checkRing(state.mission, state.plane)) {
      const ring = state.mission.rings[state.mission.nextRing - 1];
      say(`Ring ${ring.label} — ${state.mission.nextRing} of 5`);
    }
    if (state.mission.id === 'supply-drop' && wasPressed('Space')) {
      if (checkDrop(state.mission, state.plane)) say('Parcel away');
    }

    // A landing ends the sortie.
    if (state.plane.lastTouchdown && !state.mission.finished) {
      const touch = state.plane.lastTouchdown;
      state.plane.lastTouchdown = null;
      if (touch.onRunway && touch.verticalSpeed <= PLANE.hardLanding) {
        scoreLanding(state.mission, state.plane, touch);
        state.mission.elapsed = (state.clock - state.mission.startedAt) / 1000;
        endFlight('landed', `Touchdown at ${Math.round(touch.speed * UNITS.knotsPerMetrePerSecond)} knots, ${touch.verticalSpeed.toFixed(1)} m/s down.`);
      } else {
        endFlight('crashed', touch.onRunway ? 'The gear took too much speed on the strip.' : 'The Kestrel met the ground short of the strip.');
      }
    }
    if (!state.plane.alive && !state.mission.finished) {
      endFlight('crashed', 'The Kestrel met the ground.');
    }
    if (state.mission.finished && state.mode === 'flying' && state.mission.outcome === 'rings') {
      endFlight('rings', 'Five rings, in order.');
    }
    if (state.mission.finished && state.mode === 'flying' && state.mission.outcome === 'drops') {
      endFlight('drops', 'Three parcels delivered.');
    }
    // Out of fuel and out of height: the sortie ends on its own.
    if (state.plane.fuel <= 0 && state.plane.speed < 14 && state.plane.onGround && !state.mission.finished) {
      endFlight('crashed', 'Out of fuel, and no way to reach the field.');
    }
  }

  draw();
  if (!state.singleShot) requestAnimationFrame(frame);
}

function draw() {
  const w = state.width;
  const h = state.height;
  const cam = camera();

  if (state.mode === 'title') {
    drawTitle(ctx, w, h, state.selected, state.clock);
    return;
  }

  drawSky(ctx, cam, w, h);
  drawClouds(ctx, cam, w, h);
  drawGround(ctx, cam, w, h);
  drawRunwayMarkings(ctx, cam, w, h);
  drawRunwayLights(ctx, cam);

  if (state.mission && state.mission.id === 'ring-run') {
    drawRings(ctx, cam, state.mission.rings, state.mission.nextRing);
  }
  if (state.mission && state.mission.id === 'supply-drop') {
    drawRings(ctx, cam, state.mission.zones.map((z) => ({ ...z, y: heightAt(z.x, z.z) + 120, radius: z.radius })), state.mission.dropped);
  }

  if (state.view === 'chase' && state.mode !== 'title') {
    drawAircraftShadow(ctx, cam, state.plane);
    drawAircraft(ctx, cam, state.plane);
  }

  let panelTop = h;
  if (state.mode === 'flying' || state.mode === 'results' || state.mode === 'paused' || state.mode === 'briefing') {
    if (state.view === 'cockpit') {
      const panel = drawPanel(ctx, state.plane, w, h, state.mission);
      panelTop = panel.top;
      drawCockpitFrame(ctx, state.plane, cam, w, h, panelTop);
      drawHud(ctx, state.plane, w / 2, panelTop * 0.52, w, panelTop);
    } else {
      drawChaseReadouts(ctx, state.plane, w, h);
    }
  }

  // The windscreen: the frame, the centre post and the glare shield.
  if (state.view === 'cockpit' && state.mode !== 'title') {
    const frame = 'rgba(20, 26, 32, 0.92)';
    const post = 'rgba(20, 26, 32, 0.72)';
    ctx.fillStyle = frame;
    // The top rail.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, panelTop * 0.06);
    ctx.lineTo(0, panelTop * 0.06);
    ctx.closePath();
    ctx.fill();
    // The sides.
    ctx.fillRect(0, 0, w * 0.022, panelTop);
    ctx.fillRect(w * 0.978, 0, w * 0.022, panelTop);
    // The glare shield along the bottom of the glass.
    ctx.fillStyle = 'rgba(14, 18, 23, 0.95)';
    ctx.fillRect(0, panelTop - panelTop * 0.035, w, panelTop * 0.035);
  }

  // The prompt, the mission's line.
  if (state.mode === 'flying' && state.mission) {
    // The prompt sits just above the panel in the cockpit, and over the world
    // in the chase view.
    const promptY = state.view === 'cockpit' ? panelTop - 26 : h * 0.90;
    ctx.fillStyle = 'rgba(125, 251, 164, 0.95)';
    ctx.font = `${Math.round(w * 0.016)}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(missionPrompt(state.mission, state.plane), w / 2, promptY);
    if (state.clock < state.messageUntil) {
      ctx.fillStyle = '#f3f7fb';
      ctx.font = `${Math.round(w * 0.022)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(state.message, w / 2, promptY - 34);
    }
  }

  if (state.mode === 'briefing') drawBriefing(ctx, w, h, state.mission, state.plane);
  if (state.mode === 'paused') drawPause(ctx, w, h);
  if (state.mode === 'results') drawResult(ctx, w, h, state.mission, state.plane, state.mission.reason);
}

// --- the screenshot entry point ------------------------------------------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const pose = poseFor(shot);
  state.view = pose.view === 'title' ? 'chase' : pose.view;
  state.mode = pose.view === 'title' ? 'title' : 'flying';
  state.mission = createMission('field-landing');
  if (pose.view === 'title') {
    state.selected = 0;
  } else {
    applyPose(state.plane, pose);
    if (pose.result) {
      // A sortie that ended well: the numbers the result screen shows.
      state.mode = 'results';
      state.mission.outcome = 'landed';
      state.mission.score = 640;
      state.mission.elapsed = 84.3;
      state.mission.reason = 'Touchdown at 46 knots, 1.2 m/s down.';
      state.plane.fuel = 21.4;
      state.plane.damage = 0.08;
    }
  }
  state.singleShot = true;
  state.clock = 1000;
  // One frame, drawn straight away: a screenshot tool may never give the page a
  // frame of its own, so the shot cannot wait to be asked.
  draw();
} else {
  requestAnimationFrame(frame);
}
