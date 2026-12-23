import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, type Section, tailStripe } from './kit';

const BODY: Section[] = [
  [2.04, 0.76, 0.32, 0.84, 0.5, 0.8, 0.84],
  [1.92, 0.82, 0.24, 0.9, 0.54, 0.83, 0.92],
  [1.0, 0.84, 0.22, 0.92, 0.6, 0.84, 0.97],
  [0.02, 0.84, 0.22, 0.92, 0.62, 0.84, 0.99],
  [0.0, 0.84, 0.22, 0.92, 0.6, 0.86, 0.78],
  [-1.95, 0.84, 0.28, 0.92, 0.6, 0.86, 0.78],
  [-2.05, 0.8, 0.36, 0.9, 0.58, 0.84, 0.76],
];

const CABIN: Frame[] = [
  [1.12, 0.78, 0.96, 0.7, 0.98],
  [0.76, 0.8, 0.97, 0.66, 1.46],
  [0.3, 0.8, 0.98, 0.66, 1.5],
  [0.12, 0.8, 0.98, 0.66, 1.49],
  [0.02, 0.8, 0.98, 0.7, 1.4],
];

const HUBS = hubs(0.34, { x: 0.82, z: 1.26 }, { x: 0.82, z: -1.22 });

/** The pads, a bar of them: those on the beat are lit. */
const PADS = [1, 0, 0, 1, 0, 1, 0, 0] as const;

/** Velour's: a cab at the front and a flat bed behind it, which has a drum machine for a load, and its arm in mid-swing. */
export const metronome = modelOf({
  hubs: HUBS,
  wheelRadius: 0.34,
  wheelWidth: 0.28,
  halfLength: 2.05,
  halfWidth: 0.93,
  tail: { y: 0.66, z: -2.07, halfWidth: 0.84, height: 0.2, pitch: 0.13, markY: 0.7, markSize: 0.12 },
  build(g, paint, band) {
    const { body, accent, trim, roof, wing } = paint;
    const offside = paint.offside ?? body;
    hull(g, BODY, paint, [PAL.ink, body], [PAL.ink, body]);
    // The back wall of the cab, down to the bed.
    g.quad([0.8, 0.78, 0.01], [-0.8, 0.78, 0.01], [-0.7, 1.4, 0.01], [0.7, 1.4, 0.01], body, [0, 0, -1]);
    g.quad([0.6, 1.02, -0.01], [-0.6, 1.02, -0.01], [-0.56, 1.34, -0.01], [0.56, 1.34, -0.01], GLASS, [0, 0, -1]);
    cabin(g, CABIN, [[body, GLASS], [GLASS, roof], [body, roof], [body, roof]]);
    glint(g, CABIN[0], CABIN[1]);
    bonnetMark(g, band, paint, [1.84, 0.925], [1.2, 0.96], 0.27);
    boxLamps(g, [0.6, 0.6, 2.03], [0.26, 0.2, 0.03]);
    pair(g, [0.93, 1.0, 0.86], [0.12, 0.16, 0.12], trim);
    for (const z of [2.04, -2.06]) g.box([0, 0.32, z], [1.7, 0.12, 0.12], PAL.steel);
    // Rails down the sides of the bed.
    g.box([0.87, 0.78, -1.02], [0.08, 0.12, 1.98], body);
    g.box([-0.87, 0.78, -1.02], [0.08, 0.12, 1.98], offside);
    // The machine, which slopes back so that whoever is behind can read it.
    g.box([0, 0.78, -0.95], [1.36, 0.14, 1.5], wing, { top: PAL.ink });
    PADS.forEach((lit, i) => {
      const [x, z] = [0.48 - (i % 4) * 0.32, i < 4 ? -0.72 : -1.3];
      g.box([x, 0.92, z], [0.24, 0.06, 0.4], lit ? accent : PAL.steel, { unlit: lit === 1 });
    });
    g.tube([0, 0.9, -0.24], [0.34, 1.6, -0.24], 0.03, 0.03, 5, PAL.steel);
    g.tube([0.2, 1.31, -0.24], [0.28, 1.47, -0.24], 0.1, 0.07, 6, wing);
    tailStripe(g, 0.42, -2.08, 0.8, paint);
    arches(g, HUBS, 0.43, [0.935, 0.935]);
  },
});
