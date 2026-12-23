import type { Bake, V3 } from '../../geometry';
import type { Fog, SkyLook } from '../../sky';

/** What the lot is built of, by daylight. Teal shadows and orange light, like the grade on a cheap film. */
export const LOT = {
  cream: 0xffe9c4,
  sand: 0xe8c08a,
  teal: 0x1f9a9a,
  tealDark: 0x14686e,
  coral: 0xff7a5c,
  orange: 0xff9a3c,
  gold: 0xffc94a,
  ink: 0x10202e,
  steel: 0x7f97a6,
  concrete: 0xb8ad9f,
  concreteDark: 0xa79c90,
  tarmac: 0x5f7079,
  hills: 0xd29a5a,
  hillsHigh: 0xb06a4e,
  lawn: 0x4fae6a,
  lawnDark: 0x449a5e,
  hedge: 0x1f7a58,
  wood: 0xa8683c,
  woodDark: 0x7f4a2c,
  card: 0xd0a066,
  cardDark: 0xa87a48,
  water: 0x3fc4dc,
} as const;

/** The time of day: all that differs between a race at dawn and one at night. */
export interface Hour {
  sky: SkyLook;
  /** Height of the sun or moon, as the slope up to it. */
  sunSlope: number;
  fog: Fog;
  /** On scenery, for light from this direction. */
  bake(from: V3): Bake;
  /** On the ground. */
  terrain: { ambient: V3; direct: V3 };
  cars: { key: { color: number; intensity: number }; hemi: { sky: number; ground: number; intensity: number } };
  road: { asphalt: readonly [number, number]; line: number; shoulder: number; kerb: readonly [number, number] };
  /** What is left of the colour of a barrier, but for its trim. */
  walls: number;
  crowd: number;
  /** The plain past the edge of the ground. */
  floor: number;
}

export const DAWN: Hour = {
  sky: {
    top: 0x0e5c92,
    mid: 0x4fb8c4,
    low: 0xffc08a,
    horizon: 0xffe690,
    fog: 0xf0b79c,
    sun: [0xfffbe0, 0xffc24a],
    sunSize: 0.12,
    bars: false,
    glow: [0.34, 0.2, 0.02],
    stars: 0.35,
    clouds: 0.85,
    mountains: 0x4a8f9e,
  },
  sunSlope: 0.17,
  fog: { color: 0xf0b79c, near: 130, far: 950 },
  bake: (from) => ({ from, ambient: [0.5, 0.58, 0.68], sky: [0.12, 0.18, 0.2], direct: [0.72, 0.46, 0.16] }),
  terrain: { ambient: [0.62, 0.7, 0.78], direct: [0.72, 0.46, 0.14] },
  cars: { key: { color: 0xffd49a, intensity: 2.3 }, hemi: { sky: 0xe8f8ff, ground: 0xc8a890, intensity: 2.7 } },
  road: { asphalt: [0x45566a, 0x4b5d72], line: 0xfff2d8, shoulder: 0x34465a, kerb: [0xfff2d8, 0xff7a3c] },
  walls: 1,
  crowd: 0xffffff,
  floor: 0xc79a78,
};

export const NIGHT: Hour = {
  sky: {
    top: 0x010714,
    mid: 0x04182e,
    low: 0x0c3650,
    horizon: 0x1c5a70,
    fog: 0x0a2a3e,
    sun: [0xfffff0, 0xc4e4e8],
    sunSize: 0.09,
    bars: false,
    glow: [0.06, 0.16, 0.2],
    stars: 1,
    clouds: 0.35,
    mountains: 0x04141f,
  },
  sunSlope: 0.34,
  fog: { color: 0x0a2a3e, near: 120, far: 900 },
  bake: (from) => ({ from, ambient: [0.2, 0.28, 0.4], sky: [0.06, 0.12, 0.16], direct: [0.16, 0.22, 0.26] }),
  terrain: { ambient: [0.2, 0.28, 0.38], direct: [0.14, 0.18, 0.2] },
  // Well above the scenery, so that the dark cars can still be told from the road.
  cars: { key: { color: 0xd8f0ff, intensity: 1.7 }, hemi: { sky: 0xb8dcff, ground: 0x6a90b0, intensity: 2.3 } },
  road: { asphalt: [0x1b2b3c, 0x1f3144], line: 0xd4ecff, shoulder: 0x132030, kerb: [0xd4ecff, 0xff7a3c] },
  walls: 0.55,
  crowd: 0x7c98b8,
  floor: 0x0a2230,
};

/** Studio lamps, for whatever stands on an indoor set: from above, warm, and the same at any hour. */
export const STUDIO: Bake = { from: [0.36, 0.8, 0.48], ambient: [0.62, 0.58, 0.62], sky: [0.16, 0.15, 0.12], direct: [0.42, 0.38, 0.26] };
