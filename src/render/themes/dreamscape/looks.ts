import type { SkyLook, Fog } from '../../sky';
import type { V3 } from '../../geometry';
import { PAL } from '../../palette';

/** One of SYNTHIA's dreams. */
export interface Look {
  sky: SkyLook;
  fog: Fog;
  /** Direction towards the sun, before it is made a unit vector. */
  sun: V3;
  /** The two squares of the ocean, and what a beat lights them up with. */
  ocean: { dark: number; light: number; ripple: number };
  /** The deck, lane by lane, its edges and its underside. */
  road: { lanes: readonly [number, number]; edge: readonly [number, number]; side: number };
  /** Gates to the left of the middle, in it, and to the right. */
  gates: readonly [number, number, number];
  cars: { key: { color: number; intensity: number }; hemi: { sky: number; ground: number; intensity: number } };
  /** How many of each there are in the air. */
  props: { keytars: number; cassettes: number; records: number };
  meters: readonly [number, number];
}

/** "Soft Focus": a pink evening, full of keytars. */
const SOFT_FOCUS: Look = {
  sky: { top: 0x2b1278, mid: 0x9a3cc8, low: 0xff7ac0, horizon: 0xffd0a8, fog: 0xb65ac4, sun: [0xfff2c8, 0xff6fae], sunSize: 0.24, bars: true, glow: [0.24, 0.1, 0.12], stars: 0.8, clouds: 0.8 },
  fog: { color: 0xb65ac4, near: 180, far: 820 },
  sun: [0.12, 0.17, 1],
  ocean: { dark: 0x3d1a8c, light: 0x7b46d6, ripple: 0xffa8e0 },
  road: { lanes: [0x2a1656, 0x35205f], edge: [PAL.hotPink, PAL.white], side: 0x5a1f9c },
  gates: [PAL.cyan, PAL.yellow, PAL.hotPink],
  cars: { key: { color: 0xffe0f0, intensity: 2.4 }, hemi: { sky: 0xffc0f0, ground: 0x6a3cc8, intensity: 2.2 } },
  props: { keytars: 16, cassettes: 6, records: 5 },
  meters: [PAL.hotPink, PAL.yellow],
};

/** "Rewind Me": after midnight, with tape everywhere. */
const REWIND_ME: Look = {
  sky: { top: 0x050b2c, mid: 0x0d3f68, low: 0x16a59a, horizon: 0xd8ff9a, fog: 0x0f5a6e, sun: [0xf4ffd0, 0x52ffc0], sunSize: 0.2, bars: true, glow: [0.05, 0.2, 0.14], stars: 1, clouds: 0.35 },
  fog: { color: 0x0f5a6e, near: 160, far: 780 },
  sun: [-0.2, 0.2, 1],
  ocean: { dark: 0x061a34, light: 0x14606e, ripple: 0x8affd8 },
  road: { lanes: [0x0c1838, 0x142449], edge: [PAL.mint, PAL.white], side: 0x0f4f74 },
  gates: [PAL.cyan, PAL.yellow, PAL.hotPink],
  cars: { key: { color: 0xe8fff0, intensity: 2.2 }, hemi: { sky: 0xb0fff0, ground: 0x1c6a80, intensity: 2.3 } },
  props: { keytars: 5, cassettes: 15, records: 8 },
  meters: [PAL.mint, PAL.cyan],
};

/** By `StageDef.id`. */
export const LOOKS: Readonly<Record<string, Look>> = { 'video-1': SOFT_FOCUS, 'video-2': REWIND_ME };
