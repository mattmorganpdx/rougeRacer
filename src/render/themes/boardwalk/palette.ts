import { type Bake, sunset, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import type { Fog, SkyLook } from '../../sky';

/** What the seaside is made of, by daylight. */
export const SEASIDE = {
  sand: 0xffc58a,
  sandWet: 0xc98a86,
  boards: 0xc77d6a,
  boardsAlt: 0xb56c62,
  grass: 0x2f8f86,
  grassHigh: 0x5b4fa8,
  rock: 0x6b4a92,
  palmTrunk: 0x8a4f5e,
  palmLeaf: 0x1fae8c,
  palmLeafDark: 0x15806f,
  pine: 0x1c7a78,
} as const;

/** The time of day: all that differs between a race at sunset and one at night. */
export interface Hour {
  sky: SkyLook;
  /** Height of the sun or moon, as the slope up to it. */
  sunSlope: number;
  fog: Fog;
  sea: { water: number; tint: number; glint: number };
  /** On scenery, for light from this direction. */
  bake(from: V3): Bake;
  /** On the ground. */
  terrain: { ambient: V3; direct: V3 };
  cars: { key: { color: number; intensity: number }; hemi: { sky: number; ground: number; intensity: number } };
  road: { asphalt: readonly [number, number]; line: number; shoulder: number; kerb: readonly [number, number] };
  /** What is left of the colour of a barrier, but for its trim. */
  walls: number;
  crowd: number;
}

export const DUSK: Hour = {
  sky: {
    top: 0x170a45,
    mid: 0x6a1fa8,
    low: 0xff4f9a,
    horizon: 0xffa04a,
    fog: 0xc24a9c,
    sun: [0xfff27a, 0xff3f8e],
    sunSize: 0.2,
    bars: true,
    glow: [0.5, 0.2, 0.08],
    stars: 1,
    clouds: 0.75,
    mountains: 0x6a1fa8,
  },
  sunSlope: 0.15,
  fog: { color: 0xc24a9c, near: 110, far: 850 },
  sea: { water: 0x2a1a78, tint: PAL.pink, glint: 0xffb067 },
  bake: sunset,
  terrain: { ambient: [0.68, 0.68, 0.86], direct: [0.75, 0.55, 0.25] },
  cars: { key: { color: 0xffc48a, intensity: 2.2 }, hemi: { sky: 0xffd8f4, ground: 0xb884d4, intensity: 2.7 } },
  road: { asphalt: [PAL.asphaltB, PAL.asphaltA], line: PAL.line, shoulder: PAL.shoulder, kerb: [PAL.white, PAL.hotPink] },
  walls: 1,
  crowd: 0xffffff,
};

export const NIGHT: Hour = {
  sky: {
    top: 0x04021a,
    mid: 0x0d0840,
    low: 0x22156e,
    horizon: 0x3f2a9c,
    fog: 0x1a1150,
    sun: [0xfffbff, 0xb9c4ff],
    sunSize: 0.11,
    bars: false,
    glow: [0.1, 0.12, 0.26],
    stars: 1,
    clouds: 0.4,
    mountains: 0x0b0634,
  },
  sunSlope: 0.3,
  fog: { color: 0x1a1150, near: 110, far: 850 },
  sea: { water: 0x0a0838, tint: 0x3a2ac0, glint: 0xc4ccff },
  // Moonlight, and the glow of the town from below.
  bake: (from) => ({ from, ambient: [0.24, 0.22, 0.4], sky: [0.08, 0.12, 0.2], direct: [0.16, 0.2, 0.3] }),
  terrain: { ambient: [0.24, 0.26, 0.44], direct: [0.16, 0.2, 0.26] },
  // Brighter than the scenery by a good deal, or nobody could tell the dark cars from the road.
  cars: { key: { color: 0xd4dcff, intensity: 1.7 }, hemi: { sky: 0xb4bcff, ground: 0x8a5ce0, intensity: 2.3 } },
  road: { asphalt: [0x262049, 0x2b2552], line: 0xd8ccff, shoulder: 0x1d1740, kerb: [0xd8ccff, PAL.hotPink] },
  walls: 0.55,
  crowd: 0x8078c0,
};
