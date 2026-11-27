// Lantern Ridge — the missions.
//
// Three sorties with different goals, so that the pilot has to fly rather than
// hold the stick down: put the aeroplane back on the strip, fly the five rings
// over the ridge, or drop three parcels at the cut-off villages and get home
// on what is left of the fuel.

import { MISSIONS, WORLD } from './config.js';
import { FIELD_HEIGHT, heightAt } from './terrain.js';

/** Where the target rings are lit, over the ridge and the river. */
export function buildRings() {
  const spots = [
    { x: 1900, z: 3300 },
    { x: 1550, z: 2700 },
    { x: 1200, z: 2000 },
    { x: 1500, z: 1300 },
    { x: 2150, z: 900 },
  ];
  // Each ring hangs over the ground it stands above, so it reads as a gate
  // standing in the landscape rather than a mark in the sky.
  return spots.map((spot, index) => ({
    ...spot,
    y: heightAt(spot.x, spot.z) + 70,
    radius: 70,
    index,
    label: ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO'][index],
  }));
}

/** The villages the parcels are for. */
export function buildDropZones() {
  const zones = [
    { x: 2760, z: 3060, name: 'Low Fell' },
    { x: 3180, z: 2280, name: 'Bridge End' },
    { x: 3560, z: 1520, name: 'Cutter Head' },
  ];
  return zones.map((zone, index) => ({
    ...zone,
    radius: 90,
    index,
    label: ['P-1', 'P-2', 'P-3'][index],
  }));
}

/** A mission's state: what it asks for, and what has been achieved. */
export function createMission(id) {
  const definition = MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
  return {
    ...definition,
    rings: definition.id === 'ring-run' ? buildRings() : [],
    zones: definition.id === 'supply-drop' ? buildDropZones() : [],
    nextRing: 0,
    dropped: 0,
    score: 0,
    finished: false,
    outcome: null,
    startedAt: 0,
    elapsed: 0,
  };
}

/** Score a landing: how fast, how straight, how close to the centreline. */
export function scoreLanding(mission, plane, touchdown) {
  const speed = touchdown.speed * 1.94384;
  let points = 0;
  points += Math.max(0, 220 - speed * 1.5);
  if (touchdown.aligned) points += 160;
  if (touchdown.level) points += 120;
  if (touchdown.verticalSpeed < 1.2) points += 200;
  else if (touchdown.verticalSpeed < 2.6) points += 110;
  mission.score = Math.round(Math.max(0, points));
  mission.finished = true;
  mission.outcome = 'landed';
  return mission.score;
}

/** Has the aeroplane flown through the next ring? */
export function checkRing(mission, plane) {
  if (mission.nextRing >= mission.rings.length) return false;
  const ring = mission.rings[mission.nextRing];
  const dx = plane.x - ring.x;
  const dz = plane.z - ring.z;
  const dy = plane.y - ring.y;
  if (Math.hypot(dx, dz) > ring.radius) return false;
  if (Math.abs(dy) > ring.radius * 0.75) return false;
  mission.nextRing += 1;
  mission.score += 200;
  if (mission.nextRing >= mission.rings.length) {
    mission.finished = true;
    mission.outcome = 'rings';
  }
  return true;
}

/** Has the aeroplane dropped a parcel? */
export function checkDrop(mission, plane) {
  if (mission.dropped >= mission.zones.length) return false;
  const zone = mission.zones[mission.dropped];
  const dx = plane.x - zone.x;
  const dz = plane.z - zone.z;
  if (Math.hypot(dx, dz) > zone.radius) return false;
  if (plane.y - FIELD_HEIGHT > 260) return false;
  mission.dropped += 1;
  // The lower and the straighter the pass, the better the drop.
  const height = Math.max(0, plane.y - FIELD_HEIGHT);
  mission.score += Math.round(Math.max(40, 220 - height * 0.4));
  if (mission.dropped >= mission.zones.length) {
    mission.finished = true;
    mission.outcome = 'drops';
  }
  return true;
}

/** A short line of what the pilot must do next. */
export function missionPrompt(mission, plane) {
  if (mission.id === 'ring-run') {
    if (mission.nextRing >= mission.rings.length) return 'All five rings flown';
    const ring = mission.rings[mission.nextRing];
    const bearing = bearingTo(plane, ring.x, ring.z);
    const height = Math.round(ring.y - plane.y);
    const where = height >= 0 ? `${height} m up` : `${-height} m down`;
    return `Ring ${ring.label} — ${where}, bearing ${String(Math.round(bearing)).padStart(3, '0')}°`;
  }
  if (mission.id === 'supply-drop') {
    if (mission.dropped >= mission.zones.length) return 'All parcels dropped — get home';
    const zone = mission.zones[mission.dropped];
    const bearing = bearingTo(plane, zone.x, zone.z);
    return `Parcel ${zone.label} over ${zone.name} — bearing ${String(Math.round(bearing)).padStart(3, '0')}°, low and slow`;
  }
  const f = WORLD.field;
  const dx = f.x - plane.x;
  const dz = f.z - plane.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 1200) return 'Lantern Field — number one, cleared to land';
  return `Lantern Field ${(distance / 1000).toFixed(1)} km — heading ${String(Math.round(bearingTo(plane, f.x, f.z))).padStart(3, '0')}°`;
}

/** The compass bearing from the aeroplane to a point, in degrees. */
export function bearingTo(plane, x, z) {
  const dx = x - plane.x;
  const dz = z - plane.z;
  const deg = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
  return deg;
}

/** The distance from the aeroplane to the airfield, in metres. */
export function distanceToField(plane) {
  return Math.hypot(WORLD.field.x - plane.x, WORLD.field.z - plane.z);
}
