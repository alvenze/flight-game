// plane.js - the flight model. A forgiving arcade model with the parts
// that make flying feel like flying: bank turns the nose, pitch trades
// against speed, the wing stalls, flaps and gear add drag and lift, and
// the ground arrives honestly when you meet it wrong.

import { PLANE, FUEL } from './config.js';
import { terrainHeight, isOnRunway, wrapCoord } from './world.js';

export function createPlane() {
  return {
    x: 0,
    z: -1250,
    alt: PLANE.startAltitude,
    heading: 0, // radians, 0 = north (-z is forward on the map's compass)
    pitch: 0, // radians, positive = nose up
    roll: 0, // radians, positive = right wing down
    speed: PLANE.startSpeed, // m/s along the flight path
    verticalSpeed: 0,
    throttle: 0.62,
    gearDown: true,
    flaps: 0, // 0, 1 or 2 stages
    brake: false,
    fuel: FUEL.tank,
    damage: 0, // 0..100
    stalled: false,
    onGround: false,
    crashed: false,
    crashReason: '',
    touchdown: null, // filled once, at the moment of a landing
    time: 0,
  };
}

export function forwardVector(plane) {
  return { x: Math.sin(plane.heading), z: -Math.cos(plane.heading) };
}

export function stepPlane(plane, controls, dt, wind) {
  if (plane.crashed) return;
  plane.time += dt;

  // --- controls -----------------------------------------------------
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  const targetRoll = controls.bank * 0.95;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 4.2);
  const pitchAuthority = clamp(plane.speed / 46, 0.35, 1.15);
  plane.pitch += controls.pitch * PLANE.pitchRate * pitchAuthority * dt;
  plane.pitch -= plane.pitch * dt * 0.55; // the nose settles back to trim
  plane.pitch = clamp(plane.pitch, -0.62, 0.55);

  // --- heading follows the bank --------------------------------------
  plane.heading += Math.sin(plane.roll) * PLANE.turnPerBank * dt * clamp(plane.speed / 52, 0.4, 1.3);
  plane.heading = wrapAngle(plane.heading);

  // --- speed: throttle pushes, drag and climbing pull -----------------
  const liftDrag = plane.flaps * 0.0016 + (plane.gearDown ? 0.0011 : 0) + (plane.brake ? 0.004 : 0);
  const accel =
    plane.throttle * PLANE.throttleAccel -
    plane.speed * plane.speed * (PLANE.dragFactor + liftDrag) -
    Math.sin(plane.pitch) * 21 * PLANE.gravityBlend +
    (1 - plane.throttle) * -4;
  plane.speed = clamp(plane.speed + accel * dt, 0, PLANE.maxSpeed + 26);

  // --- lift, stall and vertical speed ---------------------------------
  const stallSpeed = PLANE.minSpeed - plane.flaps * 5.5;
  plane.stalled = plane.speed < stallSpeed + 4 && !plane.onGround;
  let vs = Math.sin(plane.pitch) * plane.speed * PLANE.climbPerPitch;
  if (plane.speed < stallSpeed) vs -= PLANE.stallSink * (1 - plane.speed / Math.max(1, stallSpeed));
  if (plane.stalled) {
    plane.pitch -= dt * 0.35; // the nose drops through the stall
    vs -= 2.2;
  }
  plane.verticalSpeed = vs;

  // --- move ------------------------------------------------------------
  const fwd = forwardVector(plane);
  const gustX = wind ? wind.x : 0;
  const gustZ = wind ? wind.z : 0;
  plane.x = wrapCoord(plane.x + (fwd.x * plane.speed + gustX) * dt);
  plane.z = wrapCoord(plane.z + (fwd.z * plane.speed + gustZ) * dt);
  plane.alt += vs * dt;

  // --- fuel -------------------------------------------------------------
  const burn = FUEL.burnIdle + plane.throttle * FUEL.burnPerSecondAtFullThrottle;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.8);

  // --- the ground --------------------------------------------------------
  const ground = terrainHeight(plane.x, plane.z);
  const agl = plane.alt - ground;
  if (agl <= 0.4) {
    meetTheGround(plane, ground, dt);
  } else {
    plane.onGround = false;
  }
  if (plane.alt > PLANE.maxAltitude) plane.alt = PLANE.maxAltitude;
}

function meetTheGround(plane, ground, dt) {
  const overRunway = isOnRunway(plane.x, plane.z);
  const sink = -plane.verticalSpeed;
  const gentle = sink < 3.4 && plane.speed < 46 && plane.gearDown;
  const aligned = Math.abs(wrapAngle(plane.heading)) < 0.3 || Math.abs(Math.abs(wrapAngle(plane.heading)) - Math.PI) < 0.3;

  if (overRunway && gentle && aligned && plane.pitch > -0.12) {
    if (!plane.onGround) {
      plane.touchdown = {
        sink,
        speed: plane.speed,
        across: plane.x,
        time: plane.time,
      };
    }
    plane.onGround = true;
    plane.alt = ground + 0.4;
    plane.verticalSpeed = 0;
    plane.pitch *= 0.8;
    // Roll out: strong drag, steering by bank keys becomes rudder.
    plane.speed = Math.max(0, plane.speed - plane.speed * 0.55 * dt - 7.5 * dt);
    if (plane.speed < 2) plane.speed = 0;
    return;
  }

  if (overRunway && !plane.gearDown && sink < 2.4 && plane.speed < 44) {
    // A belly landing: survivable, expensive, and it ends the sortie.
    plane.damage = Math.min(100, plane.damage + 45);
    plane.touchdown = { sink, speed: plane.speed, across: plane.x, time: plane.time, belly: true };
    plane.onGround = true;
    plane.alt = ground + 0.4;
    plane.speed = 0;
    return;
  }

  plane.crashed = true;
  plane.onGround = false;
  if (!overRunway && terrainHeight(plane.x, plane.z) <= 6.5 && sink > 1) {
    plane.crashReason = 'You put her down in the water. The valley keeps the wreck.';
  } else if (!plane.gearDown && overRunway) {
    plane.crashReason = 'Gear up and too fast: the runway won.';
  } else if (sink >= 6) {
    plane.crashReason = 'You arrived at the ground faster than the ground allows.';
  } else if (plane.speed >= 60) {
    plane.crashReason = 'Too fast to land: the far end of the field arrived first.';
  } else {
    plane.crashReason = 'The valley floor came up to meet you.';
  }
  plane.damage = 100;
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function speedKnots(plane) {
  return plane.speed * 1.94384;
}

export function altitudeFeet(plane) {
  return plane.alt * 3.28084;
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
