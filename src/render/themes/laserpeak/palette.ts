import type { Bake, V3 } from '../../geometry';
import { PAL } from '../../palette';
import type { Fog, SkyLook } from '../../sky';

/** What the mountain is made of, in white light. */
export const ALPINE = {
  snow: 0xf2f6ff,
  snowAlt: 0xdde6fb,
  drift: 0xb9c8f2,
  forest: 0x3d5aa6,
  rock: 0x6a6fae,
  rockDark: 0x4a4b8c,
  pine: 0x1f8a86,
  pineDark: 0x17686f,
  trunk: 0x6b4560,
  timber: 0xe08a5c,
  timberDark: 0xb0605c,
  ice: 0x9fe8ff,
  gold: 0xffc65c,
} as const;

/** The time of night: all that differs between the evening's race and the one after midnight. */
export interface Hour {
  sky: SkyLook;
  /** Height of the moon, as the slope up to it. */
  moonSlope: number;
  fog: Fog;
  /** From the foot of the curtain to its top, and how bright it is. */
  aurora: { low: number; high: number; strength: number };
  /** The far peaks: facets towards the moon and away from it, then their snow. */
  peaks: { lit: number; dark: number; snow: number; snowDark: number };
  ice: { deep: number; pale: number; crack: number; glint: number };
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

/** A clear evening with the moon up: everything is blue, and the snow shines. */
export const MOONRISE: Hour = {
  sky: {
    top: 0x060a3c,
    mid: 0x0f2f94,
    low: 0x1f86d0,
    horizon: 0x7df2e6,
    fog: 0x2f62bc,
    sun: [0xffffff, 0xcfeaff],
    sunSize: 0.1,
    bars: false,
    glow: [0.12, 0.24, 0.3],
    stars: 1,
    clouds: 0.25,
  },
  moonSlope: 0.36,
  fog: { color: 0x2f62bc, near: 160, far: 1350 },
  aurora: { low: 0x1cff8c, high: 0xc04dff, strength: 0.8 },
  peaks: { lit: 0x4f7fd6, dark: 0x21409c, snow: 0xb8dcff, snowDark: 0x5c86dc },
  ice: { deep: 0x1b4fae, pale: 0x4fb4e6, crack: 0xc4f4ff, glint: 0xf0ffff },
  bake: (from) => ({ from, ambient: [0.36, 0.46, 0.74], sky: [0.14, 0.2, 0.2], direct: [0.24, 0.26, 0.2] }),
  terrain: { ambient: [0.36, 0.46, 0.76], direct: [0.34, 0.38, 0.28] },
  cars: { key: { color: 0xe4f2ff, intensity: 2 }, hemi: { sky: 0xd4ecff, ground: 0x8fa4f0, intensity: 2.5 } },
  road: { asphalt: [0x35366e, 0x3b3d78], line: 0xf0f8ff, shoulder: 0x2b2b5c, kerb: [PAL.white, 0xff3556] },
  walls: 1,
  crowd: 0xd8e4ff,
};

/** After midnight: the moon is going down, the valley has gone to bed and the aurora has the sky to itself. */
export const SMALL_HOURS: Hour = {
  sky: {
    top: 0x03010f,
    mid: 0x120538,
    low: 0x3a0f6e,
    horizon: 0xc0408c,
    fog: 0x1f0f4c,
    sun: [0xffe2a8, 0xff8a5a],
    sunSize: 0.09,
    bars: false,
    glow: [0.24, 0.1, 0.08],
    stars: 1,
    clouds: 0.2,
  },
  moonSlope: 0.13,
  fog: { color: 0x1f0f4c, near: 130, far: 1150 },
  aurora: { low: 0x3dffb0, high: PAL.hotPink, strength: 1 },
  peaks: { lit: 0x3a2a86, dark: 0x170d48, snow: 0x7468cc, snowDark: 0x2f2478 },
  ice: { deep: 0x140c48, pale: 0x2f3c98, crack: 0x6fe0d8, glint: 0xffb488 },
  bake: (from) => ({ from, ambient: [0.26, 0.23, 0.54], sky: [0.03, 0.14, 0.16], direct: [0.18, 0.1, 0.12] }),
  terrain: { ambient: [0.22, 0.24, 0.56], direct: [0.18, 0.18, 0.2] },
  // Brighter than the scenery by a good deal, or nobody could tell the dark cars from the road.
  cars: { key: { color: 0xd8f0ff, intensity: 1.7 }, hemi: { sky: 0xb4e4f0, ground: 0x8a5ce0, intensity: 2.3 } },
  road: { asphalt: [0x231d48, 0x282252], line: 0xdcd8ff, shoulder: 0x1a1540, kerb: [0xdcd8ff, 0xff3556] },
  walls: 0.6,
  crowd: 0x8a80c4,
};
