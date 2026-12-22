const STICK_DEADZONE = 0.15;
/** Worn sticks rarely reach 1, so full lock comes slightly early. */
const STICK_FULL = 0.95;
/** Above 1 gives finer control near the centre. */
const STICK_EXPONENT = 1.5;
const TRIGGER_DEADZONE = 0.05;

/** Digital steering speed in locks per second. The car smooths steering again, so this must stay quick. */
const STEER_TO_LOCK = 10;
const STEER_TO_CENTRE = 16;

const rescale = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** Half-axis deflection to steering strength, both 0..1. */
export function stickCurve(deflection: number): number {
  return rescale(deflection, STICK_DEADZONE, STICK_FULL) ** STICK_EXPONENT;
}

/** Trigger travel to pedal, both 0..1. */
export function triggerCurve(travel: number): number {
  return rescale(travel, TRIGGER_DEADZONE, 1);
}

/** Move digital steering one step towards `target`, unwinding faster than it winds on. */
export function rampSteer(steer: number, target: number, dt: number): number {
  let left = dt;
  if (steer !== 0 && (target * steer < 0 || Math.abs(target) < Math.abs(steer))) {
    const stop = target * steer > 0 ? target : 0;
    const distance = Math.abs(stop - steer);
    const time = distance / STEER_TO_CENTRE;
    if (time > left) return steer + Math.sign(stop - steer) * STEER_TO_CENTRE * left;
    steer = stop;
    left -= time;
  }
  const distance = target - steer;
  return steer + Math.sign(distance) * Math.min(Math.abs(distance), STEER_TO_LOCK * left);
}
