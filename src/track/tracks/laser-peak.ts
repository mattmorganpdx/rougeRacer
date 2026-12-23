import { nodesFromRoute, type Waypoint } from '../route';
import type { TrackDef, VenueDef } from '../types';

const WIDTH = 16;

/** Metres east and north of the start line, as on a map. */
const at = (east: number, north: number, y: number, rest: Omit<Waypoint, 'x' | 'y' | 'z'> = {}): Waypoint => ({ x: -east, y, z: north, ...rest });

/** Through the village and up into the pines. Each hairpin is two corners run together, the second wider than the first. */
const CLIMB: Waypoint[] = [
  // Between the chalets, past the stage
  at(0, 0, 8, { width: 18 }),
  at(390, 0, 12, { r: 32, bank: -0.06, width: 17 }),
  at(383, 74, 16, { r: 40, bank: -0.06, width: 19 }),
  at(150, 96, 25, { r: 28, bank: 0.05, width: 17 }),
  at(157, 161, 29, { r: 35, bank: 0.05, width: 19 }),
  at(408, 181, 38, { r: 32, bank: -0.05, width: 17 }),
  at(401, 255, 42, { r: 40, bank: -0.05, width: 19 }),
  at(170, 279, 51, { r: 28, bank: 0.05, width: 17 }),
  at(177, 344, 55, { r: 35, bank: 0.05, width: 19 }),
  at(408, 368, 63, { r: 36, bank: -0.06, width: 17 }),
  at(401, 451, 67, { r: 45, bank: -0.06, width: 19 }),
];

/** Along the top, round the observatory. */
const RIDGE: Waypoint[] = [
  at(170, 478, 71, { r: 170, bank: -0.03 }),
  at(-60, 426, 71, { r: 150, bank: 0.04 }),
];

/** Down the far side in long sweeps. */
const DESCENT: Waypoint[] = [
  at(-455, 496, 60, { r: 78, bank: -0.08, width: 17 }),
  at(-425, 325, 45, { r: 66, bank: 0.08, width: 17 }),
  at(-620, 265, 31, { r: 72, bank: -0.08, width: 17 }),
];

/** Down the near side instead, into the snow bowl and all the way round it. */
const BOWL: Waypoint[] = [
  at(-455, 496, 60, { r: 78, bank: -0.08, width: 17 }),
  at(-425, 325, 48, { r: 44, bank: -0.06, width: 17 }),
  at(-60, 280, 41, { r: 34, bank: 0.12, width: 17 }),
  at(-72, 198, 37, { r: 44, bank: 0.12, width: 19 }),
  at(-300, 205, 29, { r: 140, bank: -0.04, width: 17 }),
];

/** Across the ice and home through the mountain. */
const LAKE_AND_TUNNEL: Waypoint[] = [
  at(-645, 115, 15, { r: 130, width: 17 }),
  at(-735, 10, 4, { r: 90, bank: -0.07, width: 17 }),
  // The causeway
  at(-637.5, -140, 2),
  at(-540, -290, 2, { r: 51, bank: -0.06 }),
  // Through the rock
  at(-370, -165, 4, { r: 120, width: 15 }),
  at(-270, 0, 7, { r: 80, bank: 0.05 }),
];

export const laserPeak: TrackDef = {
  id: 'laser-peak',
  name: 'Laser Peak',
  theme: 'laserpeak',
  song: 'laserpeak',
  laps: 2,
  defaultWidth: WIDTH,
  startTime: 56,
  checkpointBonus: 28,
  // From `pnpm balance --tune`, like those of the other layouts
  rivals: {
    slideFrom: 0.85,
    lead: { comet: -20, minuet: -30, bluenote: 35, sashay: -35, kickdrum: -15, tantrum: 30, knuckle: -15, drizzle: -25, duchess: -50, manifesto: -30, metronome: -75, seance: -55 },
  },
  checkpoints: [0.3, 0.6],
  zones: [
    { kind: 'village', from: 0.931, to: 0.975 },
    { kind: 'stage', from: 0.975, to: 1.0390625 },
    { kind: 'village', from: 0.0390625, to: 0.0859375 },
    { kind: 'pines', from: 0.0859375, to: 0.426 },
    { kind: 'ridge', from: 0.426, to: 0.576 },
    { kind: 'descent', from: 0.576, to: 0.762 },
    { kind: 'lake', from: 0.762, to: 0.868 },
    { kind: 'tunnel', from: 0.868, to: 0.931, indoors: true },
  ],
  nodes: nodesFromRoute([...CLIMB, ...RIDGE, ...DESCENT, ...LAKE_AND_TUNNEL], WIDTH),
};

const withBowl: TrackDef = {
  ...laserPeak,
  startTime: 66,
  checkpointBonus: 32,
  rivals: {
    slideFrom: 0.85,
    lead: { comet: -15, minuet: -50, bluenote: 10, sashay: -20, kickdrum: -10, tantrum: 35, knuckle: -5, drizzle: -35, duchess: -40, manifesto: -25, metronome: -55, seance: -55 },
  },
  checkpoints: [0.27, 0.62],
  zones: [
    { kind: 'village', from: 0.94, to: 0.978 },
    { kind: 'stage', from: 0.978, to: 1.03515625 },
    { kind: 'village', from: 0.03515625, to: 0.078125 },
    { kind: 'pines', from: 0.078125, to: 0.38 },
    { kind: 'ridge', from: 0.38, to: 0.51 },
    { kind: 'bowl', from: 0.51, to: 0.75 },
    { kind: 'descent', from: 0.75, to: 0.79 },
    { kind: 'lake', from: 0.79, to: 0.885 },
    { kind: 'tunnel', from: 0.885, to: 0.94, indoors: true },
  ],
  nodes: nodesFromRoute([...CLIMB, ...RIDGE, ...BOWL, ...LAKE_AND_TUNNEL], WIDTH),
};

export const laserPeakVenue: VenueDef = {
  id: laserPeak.id,
  name: laserPeak.name,
  blurb: 'Up through the pines, over the top under the lasers, and down to the ice.',
  standard: laserPeak,
  // The hairpins come last, which is where a first-timer loses the most.
  reverse: {
    startTime: 57,
    rivals: {
      slideFrom: 0.85,
      lead: { comet: -45, minuet: -35, bluenote: -45, sashay: -40, kickdrum: -55, tantrum: -5, knuckle: -50, drizzle: -55, duchess: -65, manifesto: -75, metronome: -70, seance: -30 },
    },
  },
  extended: withBowl,
};
