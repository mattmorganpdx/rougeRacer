import type { BonusStage } from '../bonus';
import type { CameraPose } from './chase-camera';
import { smoothstep } from './field';

/** Metres behind the car and above the road, higher than in a race, to see over the car to the gates in every lane. */
const VIEW = { back: 9.2, up: 5.2, ahead: 20 };
/** Round the car once the song is over: metres off, metres up, and radians a second. */
const ORBIT = { radius: 8.5, up: 2.6, speed: 0.22, start: 0.6, ease: 2.5 };

/** Follows the road and not the car, so that changing lanes does not swing the view. */
export function stagePose({ track, time, racer: { car } }: BonusStage): CameraPose {
  const from = track.sampleAt(car.s - VIEW.back);
  const to = track.sampleAt(car.s + VIEW.ahead);
  const at = (c: typeof from, lateral: number, up: number) => [c.pos.x + c.right.x * lateral, c.pos.y + up, c.pos.z + c.right.z * lateral];
  const behind = [...at(from, car.lateral * 0.55, VIEW.up), ...at(to, car.lateral * 0.3, 0.4)];

  const over = time - track.chart.beats * track.chart.secondsPerBeat;
  const t = smoothstep(0, ORBIT.ease, over);
  const angle = car.heading + Math.PI + t * ORBIT.start + Math.max(0, over) * ORBIT.speed;
  const round = [car.x + Math.sin(angle) * ORBIT.radius, car.y + ORBIT.up, car.z + Math.cos(angle) * ORBIT.radius, car.x, car.y + 2.7, car.z];
  const [x, y, z, tx, ty, tz] = behind.map((v, i) => v + (round[i] - v) * t);
  return { x, y, z, tx, ty, tz, fov: 62 };
}
