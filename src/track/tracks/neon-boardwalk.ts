import { nodesFromRoute, type Waypoint } from '../route';
import type { TrackDef, VenueDef } from '../types';

const WIDTH = 16;

/**
 * Driven clockwise seen from above, so the sea is on the left all along the beach.
 * East is -x: a map with north (+z) up has x increasing to the left.
 */
const TO_THE_HILLTOP: readonly Waypoint[] = [
  // Stage straight
  { x: 0, y: 3, z: 0, width: 18 },
  // Beachfront sweepers
  { x: 0, y: 2, z: 215, r: 90, bank: 0.07, width: 18 },
  { x: -175, y: 0.5, z: 345, r: 150, bank: 0.06, width: 17 },
  { x: -370, y: 1, z: 305, r: 160, bank: -0.06, width: 17 },
  { x: -545, y: 2, z: 410, r: 105, bank: 0.08, width: 17 },
  // Pier arcade tunnel, with a blind kink
  { x: -725, y: 1.5, z: 290, r: 65, bank: 0.06, width: 15 },
  { x: -715, y: 0.5, z: 100, r: 130, width: 14 },
  // City blocks
  { x: -610, y: 3, z: -30, r: 38 },
  { x: -690, y: 4, z: -130, r: 38, width: 17 },
  // Climb to the billboard hairpin
  { x: -500, y: 6, z: -108, r: 170, bank: -0.04 },
  { x: -325, y: 10.5, z: -165, r: 26, width: 17 },
  { x: -338, y: 13, z: -210, r: 26, width: 17 },
  // Hilltop sweep
  { x: -650, y: 21, z: -235, r: 62, bank: 0.08 },
];

const OVER_THE_TOP: readonly Waypoint[] = [
  { x: -600, y: 21, z: -385, r: 58, bank: 0.08 },
  { x: -430, y: 16, z: -375, r: 200 },
];

/** The long way down, round three sides of the relay station. */
const ROUND_THE_RELAY: readonly Waypoint[] = [
  { x: -636, y: 22, z: -545, r: 66, bank: 0.08, width: 17 },
  { x: -412, y: 17, z: -562, r: 50, bank: 0.06, width: 17 },
  { x: -392, y: 13, z: -364.6, r: 50, bank: -0.04, width: 17 },
];

/** Downhill chicane, and home. */
const DOWN: readonly Waypoint[] = [
  { x: -265, y: 9, z: -330, r: 42, bank: 0.04 },
  { x: -190, y: 6, z: -225, r: 42, bank: -0.04 },
  { x: 0, y: 3, z: -240, r: 50, bank: 0.05, width: 17 },
];

export const neonBoardwalk: TrackDef = {
  id: 'neon-boardwalk',
  name: 'Neon Boardwalk',
  theme: 'boardwalk',
  song: 'boardwalk',
  laps: 3,
  defaultWidth: WIDTH,
  // Runs out at an average lap of 74.7 s. Weighted to the start, so a poor first lap is forgiven more than a poor last one.
  startTime: 48,
  checkpointBonus: 22,
  // The other nine were balanced here, so they have none. These three came later.
  rivals: { lead: { manifesto: -15, metronome: -25, seance: -5 } },
  // Before the pier, and on the climb out of the hairpin
  checkpoints: [0.3, 0.64],
  zones: [
    { kind: 'stage', from: 0.89, to: 1.05 },
    { kind: 'beach', from: 0.05, to: 0.315 },
    { kind: 'tunnel', from: 0.343, to: 0.417, indoors: true },
    { kind: 'city', from: 0.417, to: 0.495 },
    { kind: 'hill', from: 0.495, to: 0.89 },
  ],
  nodes: nodesFromRoute([...TO_THE_HILLTOP, ...OVER_THE_TOP, ...DOWN], WIDTH),
};

const withRelay: TrackDef = {
  ...neonBoardwalk,
  startTime: 49,
  checkpointBonus: 25,
  // From `pnpm balance --tune`, like those in reverse. The standard layout is what they are relative to
  rivals: {
    lead: { comet: -30, minuet: -20, bluenote: 0, sashay: 0, kickdrum: -35, tantrum: 10, knuckle: -10, drizzle: -30, duchess: -20, manifesto: -10, metronome: -55, seance: 5 },
  },
  // Before the pier, and at the top of the hill
  checkpoints: [0.269, 0.6],
  zones: [
    { kind: 'stage', from: 0.9, to: 1.045 },
    { kind: 'beach', from: 0.045, to: 0.283 },
    { kind: 'tunnel', from: 0.308, to: 0.3745, indoors: true },
    { kind: 'city', from: 0.3745, to: 0.4445 },
    { kind: 'hill', from: 0.4445, to: 0.64 },
    { kind: 'relay', from: 0.64, to: 0.79 },
    { kind: 'hill', from: 0.79, to: 0.9 },
  ],
  nodes: nodesFromRoute([...TO_THE_HILLTOP, ...ROUND_THE_RELAY, ...DOWN], WIDTH),
};

export const neonBoardwalkVenue: VenueDef = {
  id: neonBoardwalk.id,
  name: neonBoardwalk.name,
  blurb: 'Seaside sweepers, a pier with a road through it, and a hill to fall off.',
  standard: neonBoardwalk,
  // On the hilltop, and out of the pier. With the second where the standard layout's first is, a poor last lap ran out just short of it.
  reverse: {
    checkpoints: [0.36, 0.66],
    rivals: {
      lead: { comet: -35, minuet: -30, bluenote: -30, sashay: -20, kickdrum: -5, tantrum: 45, knuckle: -15, drizzle: -65, duchess: -30, manifesto: -15, metronome: -55, seance: -50 },
    },
  },
  extended: withRelay,
};
