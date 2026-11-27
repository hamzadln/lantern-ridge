// Lantern Ridge — the flight model.
//
// The Kestrel is an arcade aeroplane with real enough numbers to make the
// pilot think: the wing lifts less as the airspeed falls, the nose drops when
// the speed does, turning costs height, fuel burns with the throttle, and the
// ground is the end of the sortie.

import { PLANE, UNITS, WORLD } from './config.js';
import { FIELD_HEIGHT, heightAt, onRunway, runwayHeading } from './terrain.js';

const GRAVITY = 9.81;

export function createAircraft() {
  return {
    x: WORLD.field.x,
    y: FIELD_HEIGHT + 1.0,
    z: WORLD.field.z,
    heading: runwayHeading(),
    pitch: 0,
    roll: 0,
    speed: 0,
    verticalSpeed: 0,
    throttle: 0,
    fuel: PLANE.fuelLitres,
    damage: 0,
    gearDown: true,
    engineOn: true,
    alive: true,
    onGround: true,
    // What the pilot did last, for the instruments to show.
    gForce: 1,
    stallMargin: 1,
    touchdownSpeed: 0,
    lastTouchdown: null,
  };
}

/** Put the aircraft on the strip, at rest, pointing down the runway. */
export function resetToField(plane) {
  plane.x = WORLD.field.x;
  plane.z = WORLD.field.z;
  plane.y = FIELD_HEIGHT + 1.0;
  plane.heading = runwayHeading();
  plane.pitch = 0;
  plane.roll = 0;
  plane.speed = 0;
  plane.verticalSpeed = 0;
  plane.throttle = 0;
  plane.fuel = PLANE.fuelLitres;
  plane.damage = 0;
  plane.gearDown = true;
  plane.engineOn = true;
  plane.alive = true;
  plane.onGround = true;
  plane.gForce = 1;
  plane.stallMargin = 1;
  plane.touchdownSpeed = 0;
  plane.lastTouchdown = null;
}

/**
 * One step of flight.
 *
 * input: { pitch, roll, yaw, throttle } each in -1..1, the pilot's hands.
 * dt: seconds.
 */
export function stepFlight(plane, input, dt) {
  if (!plane.alive) return;

  const wasOnGround = plane.onGround;
  const ground = heightAt(plane.x, plane.z);

  // The throttle.
  if (plane.engineOn) plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.8, 0, 1);

  // The stick.
  if (!wasOnGround) {
    plane.pitch += input.pitch * PLANE.pitchRate * dt;
    plane.roll += input.roll * PLANE.rollRate * dt;
  } else {
    // On the ground the elevator only works at speed.
    plane.pitch = clamp(plane.pitch + input.pitch * PLANE.pitchRate * dt * 0.5, -0.35, 0.35);
    plane.roll += input.roll * PLANE.rollRate * dt * 0.6;
  }
  plane.pitch = clamp(plane.pitch, -0.6, 0.55);
  plane.roll = clamp(plane.roll, -1.2, 1.2);
  plane.roll += -input.roll * 0.0;

  // The heading: the rudder, and the turn the banked wing makes.
  const turnRate = (9.81 / Math.max(40, plane.speed)) * Math.tan(plane.roll);
  plane.heading += (turnRate * 0.55 + input.yaw * PLANE.yawRate) * dt;
  plane.heading = wrapAngle(plane.heading);

  // The engine and the drag.
  const thrust = plane.engineOn ? plane.throttle * 5.6 : 0;
  const drag = 0.00042 * plane.speed * plane.speed;
  plane.speed += (thrust - drag) * dt;

  // The wing: its lift falls away as the speed falls.
  const stallSpeed = PLANE.stallKnots / UNITS.knotsPerMetrePerSecond;
  plane.stallMargin = plane.speed / stallSpeed;
  const liftRatio = clamp((plane.speed * plane.speed) / (stallSpeed * stallSpeed), 0, 1.2);

  if (wasOnGround) {
    // On the wheels: the aeroplane rolls, and the ground holds it down.
    plane.verticalSpeed = 0;
    plane.y = ground + 0.6;
    // The wheels and the grass take their cut of the speed.
    const rolling = (0.08 + 0.9 * (1 - plane.throttle)) * dt;
    plane.speed *= 1 - Math.min(0.9, rolling);
    if (plane.throttle < 0.05 && plane.speed < 2) plane.speed = 0;
    // The wheels leave the ground when the aeroplane is flying, not rolling.
    if (plane.speed > 7 && plane.pitch > 0.05 && liftRatio > 0.92) plane.onGround = false;
  } else {
    // The pitch commands the flight path and the throttle commands the speed, so
    // a pilot trades height for speed and speed for height with the stick alone.
    const flying = Math.sin(plane.pitch) * plane.speed * 0.62 * Math.min(1, liftRatio);
    plane.verticalSpeed += (flying - plane.verticalSpeed) * Math.min(1, dt * 3.2);
    // Climbing costs speed, and diving makes it.
    plane.speed -= Math.sin(plane.pitch) * GRAVITY * dt * 0.35;
    // A stall pulls the nose down and bleeds the speed.
    if (liftRatio < 1) {
      plane.pitch -= (1 - liftRatio) * 0.6 * dt;
      plane.verticalSpeed -= (1 - liftRatio) * 5 * dt;
      plane.speed -= (1 - liftRatio) * 4 * dt;
    }
    plane.speed = Math.max(0, plane.speed);
    plane.verticalSpeed = clamp(plane.verticalSpeed, -28, 14);
    plane.y += plane.verticalSpeed * dt;
  }

  // The load on the wing, for the instruments.
  const g = liftRatio > 0.05 ? liftRatio : 1;
  plane.gForce += (g - plane.gForce) * Math.min(1, dt * 6);

  // The fuel.
  if (plane.engineOn) {
    plane.fuel = Math.max(0, plane.fuel - PLANE.burnAtFull * (0.18 + 0.82 * plane.throttle) * dt);
    if (plane.fuel <= 0) plane.engineOn = false;
  }

  // Where the aircraft is now.
  const groundNow = heightAt(plane.x, plane.z);
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;

  const groundAfter = heightAt(plane.x, plane.z);
  const floor = Math.max(groundAfter, onRunway(plane.x, plane.z) ? FIELD_HEIGHT : groundAfter);

  if (plane.y <= floor + 0.6) {
    plane.y = floor + 0.6;
    if (wasOnGround) {
      // Still rolling on the strip.
      plane.speed *= 1 - Math.min(0.9, 0.35 * dt);
      plane.verticalSpeed = 0;
      plane.onGround = true;
      // The aeroplane only stops when the pilot closes the throttle.
      if (plane.speed < 1.2 && plane.throttle < 0.05) plane.speed = 0;
    } else {
      const impact = -plane.verticalSpeed;
      const onStrip = onRunway(plane.x, plane.z);
      plane.onGround = true;
      plane.lastTouchdown = {
        speed: plane.speed,
        verticalSpeed: impact,
        onRunway: onStrip,
        aligned: Math.abs(angleDifference(plane.heading, runwayHeading())) < 0.22,
        level: Math.abs(plane.roll) < 0.25,
        damaged: impact > PLANE.hardLanding,
      };
      if (!onStrip || impact > PLANE.hardLanding) {
        plane.alive = false;
        plane.crashed = !onStrip ? 'terrain' : 'hard';
        plane.speed = 0;
      } else if (impact > PLANE.firmLanding) {
        plane.damage = Math.min(1, plane.damage + (impact - PLANE.firmLanding) * 0.16);
      }
      plane.speed *= 0.55;
      plane.verticalSpeed = 0;
    }
  } else {
    plane.onGround = false;
  }
  return plane;
}

/** The speed in knots, the unit the HUD and the gauges read. */
export function knots(plane) {
  return plane.speed * UNITS.knotsPerMetrePerSecond;
}

/** The altitude above the ground, in feet. */
export function altitudeAgl(plane) {
  return Math.max(0, plane.y - heightAt(plane.x, plane.z)) / UNITS.metresPerFoot;
}

/** The altitude above the sea, in feet. */
export function altitudeMsl(plane) {
  return plane.y / UNITS.metresPerFoot;
}

/** The heading in degrees, three digits. */
export function headingDegrees(plane) {
  const deg = ((plane.heading * 180) / Math.PI + 360) % 360;
  return deg;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function wrapAngle(a) {
  const two = Math.PI * 2;
  return ((a % two) + two) % two;
}

export function angleDifference(a, b) {
  let d = wrapAngle(a - b);
  if (d > Math.PI) d -= Math.PI * 2;
  return d;
}
