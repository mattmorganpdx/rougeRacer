/**
 * Hex values here are exactly what reaches the screen: the pipeline runs with
 * Three's colour management off, so nothing is converted to or from linear.
 */
export const PAL = {
  // Sky and air
  skyTop: 0x170a45,
  skyMid: 0x6a1fa8,
  skyLow: 0xff4f9a,
  skyHorizon: 0xffa04a,
  sunTop: 0xfff27a,
  sunBottom: 0xff3f8e,
  fog: 0xc24a9c,
  sea: 0x2a1a78,
  seaGlint: 0xffb067,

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
  concrete: 0x7c6aa8,
  steel: 0x8f86c4,
  sand: 0xffc58a,
  sandWet: 0xc98a86,
  boards: 0xc77d6a,
  boardsAlt: 0xb56c62,
  plaza: 0x3a2370,
  grass: 0x2f8f86,
  grassHigh: 0x5b4fa8,
  rock: 0x6b4a92,
  palmTrunk: 0x8a4f5e,
  palmLeaf: 0x1fae8c,
  palmLeafDark: 0x15806f,
  pine: 0x1c7a78,
} as const;
