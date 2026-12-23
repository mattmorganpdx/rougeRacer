import type { EventBus } from '../core/events';
import { surfaceY } from '../track/query';
import type { Track, TrackProjection } from '../track/types';
import { changeGear, gearPull, topSpeed } from './gears';
import type { CarInput, CarSpec, CarState } from './types';

/** Steering response, 1/s. */
const STEER_SMOOTHING = 10;
/** Pedal below this counts as lifted; above it, as pressed. */
export const PEDAL_ON = 0.3;
/** Steering beyond this can start a drift. */
export const DRIFT_STEER = 0.4;
/** Steering below this counts as straightening up. */
const STRAIGHT_STEER = 0.25;
/** Seconds the rear takes to step out: the kick fades over it and the drift cannot end for lack of angle. */
const DRIFT_ENTRY_TIME = 0.35;
/** Into-the-wall speed that counts as a hit rather than a brush, m/s. */
const WALL_HIT_SPEED = 3;
const WALL_HIT_COOLDOWN = 0.3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createCar(track: Track, startS = 0, lateral = 0, manual = false): CarState {
  const c = track.sampleAt(startS);
  return {
    x: c.pos.x + c.right.x * lateral,
    y: surfaceY(c, lateral),
    z: c.pos.z + c.right.z * lateral,
    heading: Math.atan2(c.tangent.x, c.tangent.z),
    vx: 0,
    vz: 0,
    speed: 0,
    steer: 0,
    s: c.s,
    lateral,
    progress: 0,
    drifting: false,
    driftAngle: 0,
    driftSide: 0,
    driftTime: 0,
    driftReady: 0,
    glam: 0,
    showtime: 0,
    wallCooldown: 0,
    gear: manual ? 1 : 0,
    shifting: 0,
  };
}

/** Advance the car one fixed step. */
export function stepCar(car: CarState, input: CarInput, spec: CarSpec, track: Track, dt: number, bus?: EventBus): void {
  car.steer += (input.steer - car.steer) * Math.min(1, dt * STEER_SMOOTHING);
  car.wallCooldown = Math.max(0, car.wallCooldown - dt);

  const changedDown = changeGear(car, input, spec, dt);
  updateShowtime(car, input, spec, dt, bus);
  updateDrift(car, input, spec, dt, changedDown, bus);
  updateHeading(car, spec, dt);
  updateVelocity(car, input, spec, dt);

  car.x += car.vx * dt;
  car.z += car.vz * dt;
  collideWalls(car, spec, track, dt, bus);

  measureSlide(car);
  if (car.drifting && car.showtime === 0) {
    const angle = Math.max(0, car.driftAngle * car.driftSide) / spec.driftMaxAngle;
    addGlam(car, spec.glamRate * angle * (groundSpeed(car) / spec.maxSpeed) * dt, bus);
  }
}

/** Bring the rest of the state into line after something other than `stepCar` has moved the car or changed its velocity. */
export function settleCar(car: CarState, spec: CarSpec, track: Track): void {
  locate(car, keepOnRoad(car, spec, track), track);
  measureSlide(car);
}

function groundSpeed(car: CarState): number {
  return Math.hypot(car.vx, car.vz);
}

function measureSlide(car: CarState): void {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  car.speed = car.vx * fx + car.vz * fz;
  car.driftAngle = car.speed > 1 ? Math.atan2(car.vx * fz - car.vz * fx, car.speed) : 0;
}

/** Glam for something other than driving. None during Showtime, which is what the meter is counting down then. */
export function awardGlam(car: CarState, amount: number, bus?: EventBus): void {
  if (car.showtime === 0) addGlam(car, amount, bus);
}

function addGlam(car: CarState, amount: number, bus?: EventBus): void {
  const before = car.glam;
  car.glam = clamp(before + amount, 0, 1);
  if (car.glam === 1 && before < 1) bus?.emit('glamFull', {});
}

function updateShowtime(car: CarState, input: CarInput, spec: CarSpec, dt: number, bus?: EventBus): void {
  if (car.showtime > 0) {
    car.showtime = Math.max(0, car.showtime - dt);
    car.glam = car.showtime / spec.showtimeDuration;
    if (car.showtime === 0) bus?.emit('showtimeEnd', {});
  } else if (input.showtime && car.glam >= 1) {
    car.showtime = spec.showtimeDuration;
    bus?.emit('showtimeStart', {});
  }
}

function updateDrift(car: CarState, input: CarInput, spec: CarSpec, dt: number, changedDown: boolean, bus?: EventBus): void {
  const lifted = input.throttle < PEDAL_ON || input.brake >= PEDAL_ON;
  // The jolt of a lower gear unsettles the rear as a lift does.
  car.driftReady = lifted || changedDown ? spec.driftWindow : Math.max(0, car.driftReady - dt);

  if (!car.drifting) {
    const steering = Math.abs(input.steer) > DRIFT_STEER && car.steer * input.steer > 0;
    if (!lifted && car.driftReady > 0 && steering && car.speed > spec.driftMinSpeed) startDrift(car, Math.sign(input.steer), bus);
    return;
  }

  car.driftTime += dt;
  const tooSlow = groundSpeed(car) < spec.driftExitSpeed;
  const outOfAngle = car.driftTime > DRIFT_ENTRY_TIME && car.driftAngle * car.driftSide < spec.driftEndAngle;
  if (tooSlow || outOfAngle) endDrift(car, spec, !tooSlow && !lifted, bus);
}

/** The rear steps out, to the right with `side` 1 and to the left with -1. */
export function startDrift(car: CarState, side: number, bus?: EventBus): void {
  car.drifting = true;
  car.driftSide = side;
  car.driftTime = 0;
  car.driftReady = 0;
  bus?.emit('driftStart', {});
}

function endDrift(car: CarState, spec: CarSpec, clean: boolean, bus?: EventBus): void {
  const duration = car.driftTime;
  if (clean) {
    const kick = spec.driftExitKick * Math.min(1, duration);
    car.vx += Math.sin(car.heading) * kick;
    car.vz += Math.cos(car.heading) * kick;
  }
  car.drifting = false;
  car.driftSide = 0;
  car.driftTime = 0;
  bus?.emit('driftEnd', { duration });
}

/** Radians per second a gripping car turns at `v` m/s, at full lock. */
export function gripYaw(spec: CarSpec, v: number): number {
  const pushing = clamp((v / spec.maxSpeed - 2 / 3) * 3, 0, 1);
  return (spec.steerRate / (1 + v / spec.steerFalloffSpeed)) * (1 - spec.understeer * pushing);
}

function updateHeading(car: CarState, spec: CarSpec, dt: number): void {
  if (car.drifting) {
    const kick = spec.driftKick * Math.max(0, 1 - car.driftTime / DRIFT_ENTRY_TIME);
    const yaw = car.steer * spec.driftSteerRate + car.driftSide * kick;
    // Approaching the limit fades out yaw that would push past it, so the car can never spin.
    const angle = car.driftAngle * Math.sign(yaw);
    car.heading -= yaw * clamp((spec.driftMaxAngle - angle) / 0.15, 0, 1) * dt;
    // Let go of the wheel and the nose comes back to the path. The path must not swing out to the nose, or
    // every exit would hook a slide's worth further into the corner.
    const letGo = 1 - Math.min(1, Math.abs(car.steer) / STRAIGHT_STEER);
    car.heading += car.driftAngle * spec.driftAlign * letGo * dt;
    return;
  }
  const speed = Math.abs(car.speed);
  car.heading -= car.steer * gripYaw(spec, speed) * Math.min(1, speed / 5) * Math.sign(car.speed || 1) * dt;
}

function updateVelocity(car: CarState, input: CarInput, spec: CarSpec, dt: number): void {
  // Split velocity along and across the heading: engine and brakes act on the first, tyres on the second.
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  let speed = car.vx * fx + car.vz * fz;
  let slide = car.vx * fz - car.vz * fx;

  // Tyres turn sideways motion back into forward motion, keeping part of its energy.
  let grip = spec.grip;
  let keep = spec.gripKeep;
  if (car.drifting) {
    grip = spec.driftGrip * (2 - input.throttle);
    keep = spec.driftKeep;
  }
  const slideAfter = slide * Math.exp(-grip * dt);
  if (speed > 0) speed = Math.sqrt(speed * speed + keep * (slide * slide - slideAfter * slideAfter));
  slide = slideAfter;

  const boost = car.showtime > 0;
  const maxSpeed = topSpeed(car, spec) * (boost ? spec.showtimeSpeed : 1);
  const accel = spec.accel * (boost ? spec.showtimeAccel : 1);
  const ratio = speed > 0 ? Math.hypot(speed, slide) / maxSpeed : 0;
  // Over the top speed the engine is holding the car back, and no gear may spare it that.
  const pull = ratio < 1 ? gearPull(car, spec, speed) : 1;
  speed += input.throttle * accel * (1 - ratio * ratio) * pull * dt;

  const drag = (1 - input.throttle) * (spec.coastDrag + spec.airDrag * speed * speed) * dt;
  speed -= Math.sign(speed) * Math.min(Math.abs(speed), drag);

  if (input.brake > 0) {
    if (speed > 0) speed = Math.max(0, speed - input.brake * spec.brake * dt);
    else speed = Math.max(-spec.maxSpeed * spec.reverseRatio, speed - input.brake * spec.accel * dt);
  }

  car.vx = fx * speed + fz * slide;
  car.vz = fz * speed - fx * slide;
}

/** Move the car back between the walls. `onTouch` gets the outward normal of the wall, once, if there was one in the way. */
function keepOnRoad(car: CarState, spec: CarSpec, track: Track, onTouch?: (nx: number, nz: number) => void): TrackProjection {
  let p = track.project(car.x, car.z, car.s);
  // Correcting the position can shift the projection onto a slightly different frame on curves, so settle iteratively.
  for (let pass = 0; pass < 3; pass++) {
    const over = Math.abs(p.lateral) - (p.sample.width / 2 - spec.halfWidth);
    if (over <= 0) break;
    const side = Math.sign(p.lateral);
    const nx = p.sample.right.x * side;
    const nz = p.sample.right.z * side;
    car.x -= nx * over;
    car.z -= nz * over;
    if (pass === 0) onTouch?.(nx, nz);
    p = track.project(car.x, car.z, p.s);
  }
  return p;
}

function collideWalls(car: CarState, spec: CarSpec, track: Track, dt: number, bus?: EventBus): void {
  let touching = false;
  const p = keepOnRoad(car, spec, track, (nx, nz) => {
    touching = true;
    hitWall(car, spec, nx, nz, bus);
  });
  if (touching || car.wallCooldown > 0) {
    const side = Math.sign(p.lateral);
    alignToWall(car, spec, p.sample.right.x * side, p.sample.right.z * side, dt);
  }
  locate(car, p, track);
}

/** Record where on the track the car now is. */
function locate(car: CarState, p: TrackProjection, track: Track): void {
  let ds = p.s - car.s;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  car.progress += ds;
  car.s = p.s;
  car.lateral = p.lateral;
  car.y = surfaceY(p.sample, p.lateral);
}

/** Bounce and scrub off a wall whose outward normal is (nx, nz). */
function hitWall(car: CarState, spec: CarSpec, nx: number, nz: number, bus?: EventBus): void {
  const into = car.vx * nx + car.vz * nz;
  if (into <= 0) return;
  const tx = car.vx - nx * into;
  const tz = car.vz - nz * into;
  const along = Math.hypot(tx, tz);
  const friction = into > WALL_HIT_SPEED ? spec.wallScrub : spec.wallDrag;
  const scrub = along > 0 ? Math.max(0, 1 - (friction * into) / along) : 0;
  car.vx = tx * scrub - nx * into * spec.wallBounce;
  car.vz = tz * scrub - nz * into * spec.wallBounce;

  if (into > WALL_HIT_SPEED && car.wallCooldown === 0) {
    car.wallCooldown = WALL_HIT_COOLDOWN;
    if (car.drifting) endDrift(car, spec, false, bus);
    // A full meter is banked: losing Showtime between earning it and reaching for the button feels like a bug.
    if (car.showtime === 0 && car.glam < 1) addGlam(car, -spec.glamWallLoss, bus);
    bus?.emit('wallHit', { speed: into });
  }
}

/**
 * Turn a nose that points into the wall along it, so the throttle always drives the car free.
 * Runs during contact and through the cooldown after a hit, while the car is bouncing clear.
 */
function alignToWall(car: CarState, spec: CarSpec, nx: number, nz: number, dt: number): void {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const nose = fx * nx + fz * nz;
  if (nose <= 0) return;
  const alongX = fx - nx * nose;
  const alongZ = fz - nz * nose;
  // Square on, either way along the wall will do.
  const target = Math.hypot(alongX, alongZ) > 1e-3 ? Math.atan2(alongX, alongZ) : Math.atan2(nz, -nx);
  car.heading += wrapAngle(target - car.heading) * Math.min(1, spec.wallAlign * dt);
}
