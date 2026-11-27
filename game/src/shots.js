// Lantern Ridge — the screenshot poses.
//
// The shots in screenshots/ are real renders of the game, so the game has to
// be able to put itself in the right part of a sortie without a pilot flying
// there. A URL of ?shot=<name>&seed=<n> sets the aircraft down in a named
// place, draws one frame and stops. The names are the shots.

import { PLANE, UNITS, WORLD } from './config.js';
import { FIELD_HEIGHT, heightAt, runwayHeading, runwayThreshold } from './terrain.js';

/** A point on the approach to the runway, `before` metres out. */
function onFinal(before, height, knots, pitch) {
  const rad = runwayHeading();
  const threshold = runwayThreshold();
  return {
    x: threshold.x - Math.sin(rad) * before,
    z: threshold.z - Math.cos(rad) * before,
    y: FIELD_HEIGHT + height,
    heading: rad,
    pitch: pitch ?? -0.1,
    roll: 0.015,
    speed: knots / UNITS.knotsPerMetrePerSecond,
    throttle: 0.3,
    view: 'cockpit',
  };
}

/**
 * Put the aircraft in a named place.
 *
 * Each pose returns the state the shot is taken from: where the aeroplane is,
 * how it is flying, and what the camera is looking at.
 */
export function poseFor(name) {
  const field = WORLD.field;
  switch (name) {
    case 'cockpit':
      // On final approach to Lantern Field: low, slow and lined up on the strip.
      return onFinal(1050, 150, 62, -0.1);
    case 'chase':
      // Over the river mouth, the farms and the sea beyond.
      return {
        x: 3560,
        z: 3560,
        y: 470,
        heading: (55 * Math.PI) / 180,
        pitch: -0.04,
        roll: -0.28,
        speed: 96 / UNITS.knotsPerMetrePerSecond,
        throttle: 0.66,
        view: 'chase',
      };
    case 'ring':
      // On the approach to the first ring, over the fields below the ridge.
      return {
        x: 1900 - 371,
        z: 3300 + 197,
        y: heightAt(1900, 3300) + 110,
        heading: (118 * Math.PI) / 180,
        pitch: 0.01,
        roll: 0.14,
        speed: 88 / UNITS.knotsPerMetrePerSecond,
        throttle: 0.58,
        view: 'cockpit',
      };
    case 'final':
      // Touched down, rolling out on the strip.
      return {
        x: field.x - 260,
        z: field.z,
        y: FIELD_HEIGHT + 1.0,
        heading: runwayHeading(),
        pitch: 0.02,
        roll: 0,
        speed: 26 / UNITS.knotsPerMetrePerSecond,
        throttle: 0,
        view: 'cockpit',
      };
    case 'result':
      // The sortie is over: the score, the time and what is left of the aeroplane.
      // Seen from the cockpit, so the instruments are still in the picture.
      return {
        x: field.x - 260,
        z: field.z,
        y: FIELD_HEIGHT + 1.0,
        heading: runwayHeading(),
        pitch: 0.02,
        roll: 0,
        speed: 0,
        throttle: 0,
        view: 'cockpit',
        result: true,
      };
    case 'title':
    default:
      return {
        x: field.x,
        z: field.z,
        y: FIELD_HEIGHT + 1.0,
        heading: runwayHeading(),
        pitch: 0,
        roll: 0,
        speed: 0,
        throttle: 0,
        view: 'title',
      };
  }
}

/** The names the shots/ directory uses. */
export const SHOT_NAMES = ['title', 'cockpit', 'chase', 'ring', 'final'];

/** Apply a pose to the aircraft. */
export function applyPose(plane, pose) {
  plane.x = pose.x;
  plane.z = pose.z;
  plane.y = Math.max(pose.y, heightAt(pose.x, pose.z) + 2);
  plane.heading = pose.heading;
  plane.pitch = pose.pitch;
  plane.roll = pose.roll;
  plane.speed = pose.speed;
  plane.verticalSpeed = 0;
  plane.throttle = pose.throttle;
  plane.fuel = PLANE.fuelLitres * 0.62;
  plane.damage = 0;
  plane.onGround = false;
  plane.alive = true;
  plane.gearDown = true;
  plane.engineOn = true;
  // The wing's margin over the stall speed, so the HUD does not cry wolf.
  plane.stallMargin = plane.speed / (PLANE.stallKnots / UNITS.knotsPerMetrePerSecond);
  plane.gForce = 1;
  return plane;
}
