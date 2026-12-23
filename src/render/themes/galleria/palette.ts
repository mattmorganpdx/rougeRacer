import { type Bake, mixHex, scaleHex, type V3 } from '../../geometry';
import type { Fog, SkyLook } from '../../sky';

/** What the mall and everything round it is made of, by daylight. */
export const MALL = {
  cream: 0xfff0dc,
  pink: 0xff9ec8,
  rose: 0xff5fa8,
  teal: 0x22c3bd,
  mint: 0xa4f0cf,
  peach: 0xffc194,
  lilac: 0xc6a6ff,
  lemon: 0xffe873,
  concrete: 0xcbc4dc,
  concreteDark: 0x9d95b8,
  tarmac: 0xb9b1d2,
  tarmacAlt: 0xb0a7cb,
  paving: 0xf2d3de,
  pavingAlt: 0xe6bfd2,
  lawn: 0x74d68a,
  lawnAlt: 0x68ca80,
  lawnFar: 0xa8e6b4,
  trunk: 0xd9b9a6,
  leaf: 0x21b87c,
  leafDark: 0x179a6c,
  steel: 0xb9b6d6,
  water: 0x4fdcff,
  ink: 0x2a1c52,
} as const;

/** Everything that differs between midday and after closing time. */
export interface Hour {
  night: boolean;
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
  /** The tiles the road becomes in the mall. */
  tiles: readonly [number, number];
  /** What becomes of a colour on a barrier or inside the mall, neither of which the light falls on. */
  shade(color: number): number;
  /** What is left of one inside the multi-storey. */
  ramp: number;
  /** Glass seen from below, and from outside. */
  skylight: readonly [number, number];
  /** Windows of the shops and offices, from outside. */
  windows: readonly number[];
  crowd: number;
}

export const MIDDAY: Hour = {
  night: false,
  sky: {
    top: 0x2b93f2,
    mid: 0x5cc0ff,
    low: 0xa6e6ff,
    horizon: 0xffe6f2,
    fog: 0xc8eeff,
    sun: [0xffffff, 0xfff6c0],
    sunSize: 0.1,
    bars: false,
    glow: [0.3, 0.26, 0.12],
    stars: 0,
    clouds: 0,
    mountains: 0xa4c6f0,
  },
  sunSlope: 1.1,
  fog: { color: 0xc8eeff, near: 190, far: 1150 },
  bake: (from) => ({ from, ambient: [0.6, 0.6, 0.72], sky: [0.2, 0.2, 0.18], direct: [0.36, 0.34, 0.24] }),
  terrain: { ambient: [0.7, 0.72, 0.8], direct: [0.32, 0.3, 0.2] },
  cars: { key: { color: 0xfff4dc, intensity: 2.3 }, hemi: { sky: 0xe8f6ff, ground: 0xc8a8d8, intensity: 2.8 } },
  road: { asphalt: [0x7a74a4, 0x736d9d], line: 0xffffff, shoulder: 0x625c8e, kerb: [0xffffff, MALL.teal] },
  tiles: [0xb984ab, 0xa7769e],
  // Off full strength, to leave Showtime some room to be brighter.
  shade: (color) => scaleHex(color, 0.92),
  ramp: 0.72,
  skylight: [0xb8ecff, 0x8fdcff],
  windows: [0x7fd4ff, 0xa6e6ff, 0x6cc4f4],
  crowd: 0xffffff,
};

export const AFTER_HOURS: Hour = {
  night: true,
  sky: {
    top: 0x020820,
    mid: 0x061f46,
    low: 0x0d4468,
    horizon: 0x1c7c92,
    fog: 0x0a2c4c,
    sun: [0xfffdf0, 0xc4f0ff],
    sunSize: 0.1,
    bars: false,
    glow: [0.08, 0.18, 0.22],
    stars: 1,
    clouds: 0,
    mountains: 0x05183a,
  },
  sunSlope: 0.42,
  fog: { color: 0x0a2c4c, near: 130, far: 900 },
  bake: (from) => ({ from, ambient: [0.2, 0.25, 0.42], sky: [0.06, 0.1, 0.16], direct: [0.14, 0.2, 0.28] }),
  terrain: { ambient: [0.16, 0.24, 0.38], direct: [0.1, 0.15, 0.2] },
  cars: { key: { color: 0xd8f0ff, intensity: 1.7 }, hemi: { sky: 0xb8dcff, ground: 0xb060d0, intensity: 2.4 } },
  road: { asphalt: [0x222650, 0x272b58], line: 0xd8f4ff, shoulder: 0x191c40, kerb: [0xd8f4ff, MALL.rose] },
  tiles: [0x5a3f7c, 0x503672],
  // With the lights off it is all shades of violet, or cream would turn to mud.
  shade: (color) => mixHex(scaleHex(color, 0.72), 0x3b2496, 0.42),
  ramp: 0.85,
  skylight: [0x10305c, 0x1c5a80],
  windows: [0xffe08a, 0xff8fd0, 0x7ff0ff, 0x243a6c, 0x1c2f5c],
  crowd: 0xa4a8e4,
};
