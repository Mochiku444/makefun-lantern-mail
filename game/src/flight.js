// Arcade flight model for a seaplane: throttle/speed with climb bleed,
// banked turns, stall sink, water and runway ground handling, and —
// the heart of the game — touchdown detection that records sink rate,
// centreline offset and surface so every landing can be graded.
import { clamp, wrapAngle } from './util.js';
import { groundY, heightAt, RUNWAY } from './terrain.js';

export const MAX_SPEED = 49;      // m/s at full throttle
export const STALL_SPEED = 13.5;
export const LIFTOFF_SPEED = 15.5;

export function gradeTouchdown(td) {
  // td: { sink (m/s, positive down), centreline (m), surface }
  const s = td.sink;
  let grade;
  if (td.surface === 'runway') {
    const cl = Math.abs(td.centreline);
    if (s <= 1.3 && cl <= 3.5) grade = 'S';
    else if (s <= 2.3 && cl <= 8) grade = 'A';
    else if (s <= 3.5 && cl <= 15) grade = 'B';
    else grade = 'C';
  } else if (td.surface === 'water') {
    if (s <= 1.1) grade = 'S';
    else if (s <= 2.1) grade = 'A';
    else if (s <= 3.3) grade = 'B';
    else grade = 'C';
  } else {
    // Off-field land: rough ground caps the grade.
    if (s <= 1.6) grade = 'B';
    else if (s <= 3.0) grade = 'C';
    else grade = 'C';
  }
  const score = { S: 500, A: 350, B: 200, C: 100 }[grade];
  return { grade, score };
}

export const GRADE_TEXT = {
  S: 'Silk. The lanterns applaud.',
  A: 'Firm, tidy, on the line.',
  B: 'Walked away — the floats felt that one.',
  C: 'The tower winced. Check the floats.',
};

export class Flight {
  constructor() {
    this.pos = { x: 0, y: RUNWAY.y, z: 430 };
    this.heading = 0;
    this.pitch = 0;
    this.roll = 0;
    this.speed = 0;
    this.throttle = 0;
    this.verticalSpeed = 0;
    this.fuel = 1;
    this.hull = 1;
    this.onGround = true;
    this.onWater = false;
    this.crashed = false;
    this.engineOut = false;
    this.airTime = 0;
    this.lastTouchdown = null;   // { sink, centreline, surface }
    this.justTouchedDown = false;
    this.braking = false;
  }

  reset(fuelAmount) {
    this.pos = { x: RUNWAY.x, y: RUNWAY.y, z: 430 };
    this.heading = 0;
    this.pitch = 0;
    this.roll = 0;
    this.speed = 0;
    this.throttle = 0;
    this.verticalSpeed = 0;
    this.fuel = fuelAmount;
    this.hull = 1;
    this.onGround = true;
    this.onWater = false;
    this.crashed = false;
    this.engineOut = false;
    this.airTime = 0;
    this.lastTouchdown = null;
    this.justTouchedDown = false;
  }

  step(dt, controls, env) {
    if (this.crashed) { this.speed = Math.max(0, this.speed - dt * 8); return; }
    this.justTouchedDown = false;
    const wind = env && env.wind ? env.wind : { x: 0, z: 0 };

    // Throttle + fuel: burn is tied to throttle, so a heavy hand on the
    // lever literally shortens the sortie.
    const throttleTarget = this.fuel > 0 ? controls.throttle : 0;
    this.engineOut = this.fuel <= 0;
    this.throttle += clamp(throttleTarget - this.throttle, -dt * 0.9, dt * 0.9);
    if (this.fuel > 0) {
      const burn = (0.0011 + this.throttle * 0.0044) * (env && env.fuelScale ? env.fuelScale : 1);
      this.fuel = Math.max(0, this.fuel - burn * dt);
    }

    // Attitude: pitch/roll ease toward the stick; authority grows with speed.
    const authority = this.onGround ? clamp(this.speed / 18, 0, 1) : clamp(this.speed / 12, 0.25, 1);
    const pitchTarget = controls.pitch * 0.52 * (this.onGround ? clamp((this.speed - 6) / 12, 0, 1) : 1);
    this.pitch += clamp(pitchTarget - this.pitch, -dt * 1.1 * authority, dt * 1.1 * authority);
    const rollTarget = controls.roll * 1.02;
    this.roll += clamp(rollTarget - this.roll, -dt * 1.9, dt * 1.9);
    if (!this.onGround) {
      this.heading = wrapAngle(this.heading + Math.sin(this.roll) * 1.05 * clamp(this.speed / 27, 0, 1.2) * dt);
      if (this.speed < STALL_SPEED) this.pitch -= dt * 0.22; // nose drops in the stall
    } else if (this.speed > 2) {
      this.heading = wrapAngle(this.heading + controls.yaw * dt * 0.45 * clamp(this.speed / 9, 0, 1));
      this.roll *= Math.max(0, 1 - dt * 6);
      if (this.speed < LIFTOFF_SPEED) this.pitch *= Math.max(0, 1 - dt * 3);
    }

    // Speed: thrust vs drag, climbs bleed, dives gain.
    const targetSpeed = this.throttle * MAX_SPEED;
    const rate = this.onGround ? 0.5 : 0.32;
    this.speed += (targetSpeed - this.speed) * rate * dt;
    this.speed -= Math.sin(this.pitch) * 8.6 * dt * (this.onGround ? 0 : 1);
    if (controls.brake) this.speed -= dt * (this.onGround ? 9 : 2.2);
    if (this.onGround && this.onWater) this.speed -= dt * 2.4; // hull drag
    this.speed = clamp(this.speed, 0, 62);

    // Vertical speed from pitch, plus stall sink.
    let vy = Math.sin(this.pitch) * this.speed;
    if (!this.onGround && this.speed < STALL_SPEED) vy -= (STALL_SPEED - this.speed) * 0.8;
    this.verticalSpeed = vy;

    // Integrate position (plus wind drift).
    const cp = Math.cos(this.pitch);
    this.pos.x += (Math.sin(this.heading) * cp * this.speed + wind.x) * dt;
    this.pos.z += (-Math.cos(this.heading) * cp * this.speed + wind.z) * dt;
    this.pos.y += vy * dt;
    if (this.pos.y > 1400) this.pos.y = 1400;
    if (!this.onGround) this.airTime += dt;

    // --- Ground / water contact ---
    const terrainH = heightAt(this.pos.x, this.pos.z);
    const gy = groundY(this.pos.x, this.pos.z);
    if (this.pos.y <= gy) {
      const onRunway = Math.abs(this.pos.x - RUNWAY.x) <= RUNWAY.width / 2 + 5 &&
        this.pos.z >= RUNWAY.zNorth - 6 && this.pos.z <= RUNWAY.zSouth + 6 && terrainH > 1;
      const onWaterNow = terrainH <= 0;
      if (!this.onGround) {
        // Touchdown this frame.
        const sink = Math.max(0, -vy);
        const td = {
          sink,
          centreline: this.pos.x - RUNWAY.x,
          surface: onRunway ? 'runway' : onWaterNow ? 'water' : 'field',
        };
        this.lastTouchdown = td;
        this.justTouchedDown = true;
        // Hull damage + crash judgement.
        if (td.surface === 'field' && this.speed > 27) this.crashed = true;
        if (sink > 6.4) this.crashed = true;
        else if (sink > 3.4) this.hull -= (sink - 3.4) * 0.16;
        if (this.hull <= 0) { this.hull = 0; this.crashed = true; }
        if (this.crashed) { this.pos.y = gy; return; }
      }
      this.onGround = true;
      this.onWater = onWaterNow;
      this.pos.y = gy;
      this.verticalSpeed = 0;
      // Liftoff: enough speed + nose up leaves the surface again.
      if (this.speed > LIFTOFF_SPEED && this.pitch > 0.055 && this.throttle > 0.3) {
        this.onGround = false;
        this.pos.y = gy + 0.4;
      }
    } else if (this.pos.y > gy + 0.45) {
      this.onGround = false;
    }
  }
}
