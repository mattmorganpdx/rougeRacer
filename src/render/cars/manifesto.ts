import { mixHex } from '../geometry';
import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.4, 0.84, 0.34, 0.92, 0.5, 0.88, 0.8],
  [2.26, 0.92, 0.24, 0.99, 0.54, 0.92, 0.87],
  [0.9, 0.95, 0.22, 1.03, 0.6, 0.93, 0.92],
  [-1.6, 0.95, 0.22, 1.03, 0.64, 0.93, 0.94],
  [-2.3, 0.92, 0.28, 1.0, 0.64, 0.92, 0.94],
  [-2.4, 0.9, 0.36, 0.98, 0.64, 0.9, 0.92],
];

const CABIN: Frame[] = [
  [0.86, 0.84, 0.91, 0.78, 0.93],
  [0.4, 0.87, 0.92, 0.72, 1.33],
  [-0.2, 0.88, 0.93, 0.73, 1.37],
  [-0.38, 0.88, 0.93, 0.73, 1.37],
  [-1.86, 0.88, 0.94, 0.72, 1.37],
  [-2.28, 0.87, 0.94, 0.7, 1.34],
  [-2.38, 0.86, 0.93, 0.74, 1.2],
];

const HUBS = hubs(0.37, { x: 0.93, z: 1.5 }, { x: 0.93, z: -1.42 });

/** Ruckus's: as long and as solemn as a hearse, roof and all to the very end, with loudspeakers on top. */
export const manifesto = modelOf({
  hubs: HUBS,
  wheelRadius: 0.37,
  wheelWidth: 0.32,
  halfLength: 2.4,
  halfWidth: 1.04,
  tail: { y: 0.74, z: -2.42, halfWidth: 0.9, height: 0.24, pitch: 0.14, markY: 1.08, markSize: 0.15 },
  build(g, paint, band) {
    const { body, accent, trim, wing } = paint;
    // In plain black there would be no telling the top of it from the side.
    const sheen = mixHex(body, PAL.steel, 0.24);
    const offside = paint.offside ?? body;
    hull(g, BODY, { ...paint, deck: sheen }, [PAL.ink, body], [PAL.ink, body]);
    cabin(g, CABIN, [[body, GLASS], [GLASS, sheen], [body, sheen], [GLASS, sheen], [body, sheen], [body, sheen]]);
    glint(g, CABIN[0], CABIN[1]);
    // The door at the back, shut from top to bottom.
    g.quad([0.86, 0.92, -2.39], [-0.86, 0.92, -2.39], [-0.74, 1.2, -2.38], [0.74, 1.2, -2.38], body, [0, 0, -1]);
    bonnetMark(g, band, paint, [2.1, 0.88], [1.2, 0.915], 0.36);
    // A grille like a gate, with a lamp at each end.
    for (const x of [0.08, 0.24, 0.4]) pair(g, [x, 0.46, 2.39], [0.06, 0.34, 0.04], PAL.steel);
    boxLamps(g, [0.7, 0.56, 2.4], [0.24, 0.2, 0.03]);
    pair(g, [1.02, 0.95, 0.5], [0.14, 0.14, 0.14], trim);
    for (const z of [2.42, -2.42]) g.box([0, 0.3, z], [1.94, 0.12, 0.12], PAL.steel);
    // One thin line the length of it, on the side that has the other colour.
    g.box([-1.035, 0.58, -0.35], [0.03, 0.07, 3.9], offside === accent ? PAL.steel : accent);
    // Two horns back to back: one for whoever is behind, one for whoever is ahead.
    g.box([0, 1.36, -0.75], [0.9, 0.05, 0.5], PAL.steel);
    for (const s of SIDES) {
      g.tube([s * 0.3, 1.5, -0.75 - s * 0.06], [s * 0.3, 1.5, -0.75 - s * 0.42], 0.05, 0.13, 8, wing);
      g.tube([s * 0.3, 1.5, -0.75 - s * 0.421], [s * 0.3, 1.5, -0.75 - s * 0.425], 0.1, 0.1, 8, PAL.ink);
      g.box([s * 0.3, 1.4, -0.75 - s * 0.05], [0.08, 0.08, 0.14], PAL.ink);
    }
    tailStripe(g, 0.46, -2.42, 0.86, paint);
    arches(g, HUBS, 0.46, [1.045, 1.045]);
  },
});
