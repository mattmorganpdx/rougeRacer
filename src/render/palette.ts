/**
 * What every venue has in common: the brand, the cars and their effects, and the usual materials. A theme keeps colours
 * of its own next to its scenery.
 *
 * Hex values here are exactly what reaches the screen: the pipeline runs with
 * Three's colour management off, so nothing is converted to or from linear.
 */
export const PAL = {
  // Brand brights
  pink: 0xff3fa4,
  hotPink: 0xff1f8f,
  cyan: 0x2ff3ff,
  violet: 0x9a4dff,
  yellow: 0xffe14d,
  white: 0xfff4ff,
  orange: 0xff8a3c,
  mint: 0x52ffc0,
  red: 0xff2a4a,

  // Ground and structure
  asphaltA: 0x4a3f6e,
  asphaltB: 0x443a68,
  shoulder: 0x393058,
  line: 0xf4e8ff,
  indigo: 0x24124f,
  ink: 0x140a2e,
  steel: 0x8f86c4,
  plaza: 0x3a2370,
} as const;
