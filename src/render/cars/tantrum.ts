import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, plate, type Section, SIDES } from './kit';

const BODY: Section[] = [
  [2.3, 0.74, 0.16, 0.86, 0.26, 0.7, 0.32],
  [2.0, 0.92, 0.1, 1.0, 0.32, 0.86, 0.43],
  [1.2, 0.94, 0.1, 1.04, 0.42, 0.92, 0.58],
  [0.4, 0.92, 0.1, 1.0, 0.48, 0.86, 0.64],
  [-0.5, 0.96, 0.12, 1.05, 0.54, 0.94, 0.72],
  [-1.4, 0.98, 0.18, 1.09, 0.58, 1.0, 0.78],
  [-2.0, 0.96, 0.3, 1.08, 0.6, 1.0, 0.78],
  [-2.12, 0.94, 0.38, 1.05, 0.58, 0.98, 0.74],
];

const CABIN: Frame[] = [
  [1.2, 0.64, 0.56, 0.56, 0.58],
  [0.2, 0.7, 0.64, 0.46, 1.03],
  [-0.4, 0.72, 0.7, 0.45, 1.05],
  [-1.5, 0.56, 0.78, 0.36, 0.84],
];

const HUBS = hubs(0.36, { x: 0.94, z: 1.36 }, { x: 0.98, z: -1.38 });

/** Razz's: a hand lower than anything else and a hand wider, with a hoop of a wing laid flat along the tail. */
export const tantrum = modelOf({
  hubs: HUBS,
  wheelRadius: 0.36,
  wheelWidth: 0.4,
  halfLength: 2.2,
  halfWidth: 1.06,
  tail: { y: 0.63, z: -2.15, halfWidth: 1.0, height: 0.2, pitch: 0.19, markSize: 0.21 },
  build(g, paint, band) {
    const { body, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.ink, PAL.ink], [PAL.ink, PAL.ink]);
    cabin(g, CABIN, [[roof, GLASS], [GLASS, roof], [body, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    for (let i = 0; i < 3; i++) g.box([0, 0.99 - i * 0.055, -0.72 - i * 0.27], [0.84 - i * 0.06, 0.04, 0.12], roof);
    // Air for the engine: over the roof and down both flanks.
    g.box([0, 1.03, -0.42], [0.36, 0.12, 0.6], roof);
    g.box([0, 1.05, -0.11], [0.28, 0.08, 0.03], PAL.ink);
    pair(g, [1.0, 0.3, -0.5], [0.12, 0.3, 0.5], PAL.ink);
    bonnetMark(g, band, paint, [1.9, 0.45], [1.25, 0.575], 0.32);
    boxLamps(g, [0.68, 0.38, 2.02], [0.36, 0.06, 0.16]);
    pair(g, [0.8, 0.72, 0.62], [0.24, 0.08, 0.14], trim);
    // Wings over the front wheels, which stand higher than the bonnet.
    for (const s of SIDES) plate(g, [[1.98, 0.42], [1.62, 0.74], [1.12, 0.76], [0.7, 0.6]], s > 0 ? 0.74 : -1.03, s > 0 ? 1.03 : -0.74, body);
    // Splitter and diffuser.
    g.box([0, 0.08, 2.1], [1.96, 0.05, 0.36], lower);
    for (const x of [0.3, 0.6]) pair(g, [x, 0.2, -2.06], [0.07, 0.2, 0.16], PAL.ink);
    for (const s of SIDES) g.tube([s * 0.14, 0.42, -2.0], [s * 0.14, 0.42, -2.24], 0.11, 0.11, 6, PAL.steel);
    for (const s of SIDES) plate(g, [[-1.62, 0.76], [-2.3, 0.7], [-2.42, 1.0], [-1.98, 1.0]], s > 0 ? 0.98 : -1.05, s > 0 ? 1.05 : -0.98, wing);
    g.box([0, 0.95, -2.18], [2.1, 0.07, 0.4], wing);
    arches(g, HUBS, 0.43, [1.07, 1.11]);
  },
});
