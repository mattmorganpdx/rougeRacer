import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.12, 0.74, 0.32, 0.81, 0.48, 0.76, 0.72],
  [2.0, 0.79, 0.24, 0.85, 0.5, 0.79, 0.79],
  [1.0, 0.8, 0.22, 0.87, 0.58, 0.79, 0.88],
  [-1.2, 0.8, 0.24, 0.87, 0.64, 0.79, 0.94],
  [-2.02, 0.79, 0.3, 0.86, 0.64, 0.78, 0.93],
  [-2.12, 0.76, 0.38, 0.83, 0.62, 0.76, 0.89],
];

const CABIN: Frame[] = [
  [0.98, 0.74, 0.88, 0.68, 0.9],
  [0.5, 0.76, 0.9, 0.62, 1.4],
  [-0.1, 0.77, 0.91, 0.62, 1.42],
  [-0.22, 0.77, 0.91, 0.62, 1.42],
  [-0.8, 0.77, 0.93, 0.62, 1.42],
  [-1.0, 0.77, 0.93, 0.62, 1.4],
  [-1.38, 0.75, 0.94, 0.66, 0.97],
];

const HUBS = hubs(0.33, { x: 0.8, z: 1.32 }, { x: 0.8, z: -1.32 });

/** Squall's: three plain boxes, four doors and a keytar case strapped to the roof. */
export const drizzle = modelOf({
  hubs: HUBS,
  wheelRadius: 0.33,
  wheelWidth: 0.26,
  halfLength: 2.15,
  halfWidth: 0.88,
  tail: { y: 0.76, z: -2.14, halfWidth: 0.78, height: 0.18, pitch: 0.12, markSize: 0.2 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof } = paint;
    const keytar = paint.third ?? accent;
    hull(g, BODY, paint, [lower, PAL.ink], [lower, body]);
    cabin(g, CABIN, [[body, GLASS], [GLASS, roof], [body, roof], [GLASS, roof], [body, roof], [body, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    bonnetMark(g, band, paint, [1.85, 0.805], [1.15, 0.865], 0.3);
    boxLamps(g, [0.56, 0.55, 2.12], [0.34, 0.15, 0.03]);
    pair(g, [0.88, 0.94, 0.66], [0.14, 0.13, 0.12], trim);
    g.box([0, 0.36, 2.12], [1.66, 0.12, 0.14], PAL.steel);
    tailStripe(g, 0.48, -2.14, 0.8, paint);
    // The roof rack, and the case: a body, and a neck reaching forward over the windscreen.
    for (const z of [0.3, -0.7]) g.box([0, 1.4, z], [1.3, 0.05, 0.06], PAL.steel);
    g.box([0.1, 1.45, -0.5], [0.62, 0.15, 0.8], PAL.ink, { top: keytar });
    g.box([-0.08, 1.45, 0.22], [0.22, 0.12, 0.8], PAL.ink, { top: keytar });
    for (const s of SIDES) g.tube([s * 0.5 - 0.1, 0.36, -2.0], [s * 0.5 - 0.1, 0.36, -2.18], 0.06, 0.06, 6, PAL.steel);
    arches(g, HUBS, 0.41, [0.885, 0.885]);
  },
});
