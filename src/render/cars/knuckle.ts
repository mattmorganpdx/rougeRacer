import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, type Section, SIDES } from './kit';

const BODY: Section[] = [
  [2.12, 0.92, 0.4, 0.96, 0.6, 0.93, 0.98],
  [2.0, 0.94, 0.3, 0.98, 0.6, 0.95, 1.04],
  [0.6, 0.94, 0.3, 0.98, 0.64, 0.95, 1.08],
  [-2.02, 0.94, 0.32, 0.98, 0.68, 0.95, 1.12],
  [-2.12, 0.92, 0.4, 0.96, 0.68, 0.93, 1.08],
];

const CABIN: Frame[] = [
  [0.62, 0.88, 1.07, 0.84, 1.1],
  [0.3, 0.9, 1.08, 0.8, 1.44],
  [-0.3, 0.9, 1.1, 0.8, 1.46],
  [-0.5, 0.9, 1.1, 0.8, 1.46],
  [-0.95, 0.9, 1.11, 0.8, 1.46],
  [-1.3, 0.9, 1.11, 0.8, 1.45],
  [-1.42, 0.88, 1.11, 0.82, 1.14],
];

const HUBS = hubs(0.42, { x: 0.92, z: 1.32 }, { x: 0.92, z: -1.3 });

/** Moxie's: a slab with slits for windows, a bar across its face and a chimney at each back corner. */
export const knuckle = modelOf({
  hubs: HUBS,
  wheelRadius: 0.42,
  wheelWidth: 0.38,
  halfLength: 2.2,
  halfWidth: 1,
  tail: { y: 0.86, z: -2.14, halfWidth: 0.92, height: 0.36, pitch: 0.13 },
  build(g, paint, band) {
    const { body, trim, accent, roof } = paint;
    const bars = paint.third ?? PAL.steel;
    hull(g, BODY, paint, [PAL.ink, body], [PAL.ink, body]);
    cabin(g, CABIN, [[body, GLASS], [GLASS, roof], [body, roof], [GLASS, roof], [body, roof], [body, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    bonnetMark(g, band, paint, [1.85, 1.045], [1.0, 1.07], 0.36);
    boxLamps(g, [0.68, 0.72, 2.12], [0.34, 0.16, 0.04]);
    pair(g, [1.0, 1.08, 0.42], [0.14, 0.2, 0.12], trim);
    // Bars front and back, for leaning on people.
    for (const y of [0.42, 0.66]) g.box([0, y, 2.2], [1.7, 0.1, 0.1], bars);
    pair(g, [0.4, 0.36, 2.18], [0.1, 0.5, 0.1], bars);
    g.box([0, 0.38, -2.2], [1.94, 0.2, 0.16], bars);
    g.box([0, 0.42, -2.29], [0.4, 0.12, 0.03], PAL.white, { unlit: true });
    for (const s of SIDES) {
      g.tube([s * 0.8, 1.08, -1.68], [s * 0.8, 1.62, -1.74], 0.11, 0.11, 6, PAL.steel);
      g.tube([s * 0.8, 1.62, -1.74], [s * 0.8, 1.63, -1.74], 0.07, 0.07, 6, PAL.ink);
    }
    arches(g, HUBS, 0.53, [1.0, 1.0], accent);
    arches(g, HUBS, 0.49, [1.02, 1.02]);
  },
});
