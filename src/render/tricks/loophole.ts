import * as THREE from 'three';
import type { Hazard } from '../../race/tricks';
import type { Track, TrackSample } from '../../track/types';
import { mul, type V3 } from '../geometry';
import { PAL } from '../palette';
import { BARRIER_HEIGHT, onRoad, rightOf } from '../road';
import { paint, shape } from './kit';
import type { TrickLook } from './types';

const LIME = 0xb6ff3c;
const LANE = 0x1f7a3c;
const VOID = 0x0c1f1a;
/** Metres from the middle of the lane to its line. */
const HALF_WIDTH = 1.6;
/** Metres of barrier to a shutter, and of lane to a chevron. */
const PANEL = 5;
const CHEVRON = 10;
/** Metres a second that the chevrons run ahead. */
const RUN = 24;
/** Seconds the shutters take to come back up. */
const SHUT = 0.5;
/** Metres the lines of light stand in front of the wall. */
const PROUD = 0.1;

/** A run of shutters where the barrier was, that sinks into the ground, and the lane there is behind it. Follows the bend, so it is built where it stands. */
export function loophole({ s, lateral, halfLength }: Readonly<Hazard>, track: Track, duration: number): TrickLook {
  const side = Math.sign(lateral) || 1;
  const from = s - halfLength;
  const count = Math.round((halfLength * 2) / PANEL);
  const ends = Array.from({ length: count + 1 }, (_, i) => track.sampleAt(from + i * PANEL));
  /** On the inside face of the barrier, `out` metres in front of it. */
  const wall = (c: TrackSample, out: number, up: number) => onRoad(c, side * (c.width / 2 - out), up);
  const inward = (c: TrackSample) => mul(rightOf(c), -side);
  const solid = paint();
  const floor = paint(0.8);
  const along = (draw: (a: TrackSample, b: TrackSample, i: number) => void) => ends.slice(1).forEach((b, i) => draw(ends[i], b, i));

  const hole = shape(solid, (g) =>
    along((a, b) => {
      g.quad(wall(a, PROUD, 0.02), wall(b, PROUD, 0.02), wall(b, PROUD, BARRIER_HEIGHT + 0.12), wall(a, PROUD, BARRIER_HEIGHT + 0.12), VOID, inward(a), true);
      g.quad(wall(a, PROUD + 0.05, BARRIER_HEIGHT), wall(b, PROUD + 0.05, BARRIER_HEIGHT), wall(b, PROUD + 0.05, BARRIER_HEIGHT + 0.2), wall(a, PROUD + 0.05, BARRIER_HEIGHT + 0.2), LIME, inward(a), true);
    }),
  );
  const shutters = shape(solid, (g) =>
    along((a, b, i) => {
      const [near, high] = [PROUD + 0.08, BARRIER_HEIGHT + 0.1];
      g.quad(wall(a, near, 0), wall(b, near, 0), wall(b, near, high), wall(a, near, high), i % 2 ? PAL.ink : LIME, inward(a), true);
    }),
  );
  const lane = shape(floor, (g) =>
    along((a, b) => {
      const edge = side * (a.width / 2 - PROUD);
      const inner = lateral - side * HALF_WIDTH;
      g.quad(onRoad(a, inner, 0.04), onRoad(b, inner, 0.04), onRoad(b, edge, 0.04), onRoad(a, edge, 0.04), LANE, [0, 1, 0], true);
      const line = inner + side * 0.25;
      g.quad(onRoad(a, inner, 0.06), onRoad(b, inner, 0.06), onRoad(b, line, 0.06), onRoad(a, line, 0.06), LIME, [0, 1, 0], true);
    }),
  );
  const chevrons = Array.from({ length: Math.floor((halfLength * 2) / CHEVRON) }, () =>
    shape(solid, (g) => {
      for (const x of [-1, 1]) g.quad([0, 0.09, 1.5], [0, 0.09, 0.3], [x * HALF_WIDTH * 0.75, 0.09, -1.1], [x * HALF_WIDTH * 0.75, 0.09, 0.1], LIME, [0, 1, 0], true);
    }),
  );
  // An arrow over the way in, for those who are not close enough to see the floor.
  const arrow = shape(solid, (g) => {
    const out = [[0, 0.1], [1.1, 1.2], [0.42, 1.2], [0.42, 2.3], [-0.42, 2.3], [-0.42, 1.2], [-1.1, 1.2]] as const;
    out.forEach(([x, y], i) => g.tri([0, 1.2, 0], [x, y, 0], [...out[(i + 1) % out.length], 0] as unknown as V3, LIME, true));
  });
  const root = new THREE.Group();
  root.add(hole, shutters, lane, arrow, ...chevrons);
  const way = track.sampleAt(from + 2);
  const [ax, ay, az] = onRoad(way, lateral, 1.6);
  arrow.rotation.y = Math.atan2(way.tangent.x, way.tangent.z);

  return {
    root,
    free: true,
    update({ phase, time: age }, { time, calm }) {
      const opening = phase === 'warn';
      const left = duration - age;
      // Down by the end of the warning, up again at the end.
      const down = opening ? Math.min(1, age / 1.2) : Math.min(1, Math.max(0, left / SHUT));
      shutters.position.y = -down * (BARRIER_HEIGHT + 0.3);
      floor.opacity = opening ? (calm ? 0.4 : 0.3 + 0.25 * Math.sin(age * 12) ** 2) : 0.8;
      arrow.position.set(ax, ay + 0.25 * Math.sin(time * 6), az);
      chevrons.forEach((chevron, i) => {
        chevron.visible = !opening;
        const at = (i * CHEVRON + time * RUN) % (chevrons.length * CHEVRON);
        const c = track.sampleAt(from + at);
        chevron.position.set(...(onRoad(c, lateral, 0) as [number, number, number]));
        chevron.rotation.y = Math.atan2(c.tangent.x, c.tangent.z);
      });
    },
  };
}
