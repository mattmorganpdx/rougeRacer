/**
 * "Neon Tide" — the original Neon Boardwalk theme, as data. D minor, 124 bpm, 32 bars (about one lap):
 * verse, lift, verse again, breakdown. Pure: `songStep` says which notes begin on a step, nothing here makes sound.
 */
export const BPM = 124;
export const STEPS_PER_BAR = 16;
export const STEP_SECONDS = 60 / BPM / 4;

export type Voice = 'kick' | 'snare' | 'hat' | 'openHat' | 'tom' | 'bass' | 'arp' | 'pad' | 'lead' | 'clap' | 'tambourine';

export interface SongNote {
  voice: Voice;
  /** `chorus` notes always play, into a layer that is only audible during Showtime. */
  layer: 'base' | 'chorus';
  /** MIDI note number; 0 for unpitched drums. */
  midi: number;
  /** Length in sixteenth-note steps. */
  steps: number;
  /** 0..1 */
  velocity: number;
}

export interface Chord {
  /** Bass note. */
  bass: number;
  /** Pad voicing, low to high. The arp plays these an octave up. */
  tones: readonly number[];
}

interface Section {
  name: string;
  chords: readonly Chord[];
  /** One bar per entry: space-separated `step:note:length`. */
  lead: readonly string[];
  /** R root, O octave, 5 fifth. */
  bass: string;
  /** Index into the chord tones; 4 and up wrap round an octave higher. */
  arp: string;
  kick: string;
  snare: string;
  hat: string;
  openHat: string;
  /** Replaces the snare and adds toms (high to low: 3, 2, 1) in the last bar. */
  fill: { snare: string; tom: string };
}

const NOTE_OFFSETS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'A4' → 69, 'C#5' → 73, 'Bb3' → 58. */
export function noteToMidi(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`bad note name: ${name}`);
  return (Number(m[3]) + 1) * 12 + NOTE_OFFSETS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

const chord = (bass: string, tones: string): Chord => ({ bass: noteToMidi(bass), tones: tones.split(' ').map(noteToMidi) });

const Dm9 = chord('D2', 'F3 A3 C4 E4');
const Bbmaj7 = chord('Bb1', 'F3 A3 D4 F4');
const Bbmaj9 = chord('Bb1', 'F3 A3 C4 D4');
const Cadd9 = chord('C2', 'E3 G3 C4 D4');
const Gm9 = chord('G1', 'F3 Bb3 D4 A4');
const Gm7 = chord('G1', 'F3 G3 Bb3 D4');
const Asus = chord('A1', 'E3 G3 A3 D4');
const A7 = chord('A1', 'E3 G3 A3 C#4');
const Fadd9 = chord('F2', 'F3 A3 C4 G4');
const CoverE = chord('E2', 'E3 G3 C4 G4');
const AoverCs = chord('C#2', 'E3 G3 A3 C#4');

const verse: Section = {
  name: 'verse',
  chords: [Dm9, Dm9, Bbmaj7, Cadd9, Gm9, Gm9, Asus, A7],
  lead: [
    '0:D5:3 3:E5:3 6:F5:4 10:A5:2 12:G5:4',
    '0:E5:6 6:C5:2 8:D5:6 14:C5:2',
    '0:D5:3 3:F5:3 6:A5:4 10:Bb5:2 12:A5:4',
    '0:G5:6 6:E5:2 8:C5:4 12:D5:2 14:E5:2',
    '0:F5:3 3:D5:3 6:Bb4:2 8:D5:4 12:F5:2 14:G5:2',
    '0:A5:6 6:G5:2 8:F5:4 12:D5:4',
    '0:E5:3 3:D5:3 6:E5:2 8:G5:4 12:A5:4',
    '0:A5:4 4:G5:2 6:E5:2 8:C#5:4 12:E5:4',
  ],
  bass: 'R..RO.R.R.5.O.R.',
  arp: '0123213202132312',
  kick: 'X...x...x...x.x.',
  snare: '....X.......X...',
  hat: 'x.xxx.xxx.xxx.xx',
  openHat: '..............x.',
  fill: { snare: '....X.......X.xx', tom: '........3.32.21.' },
};

const lift: Section = {
  name: 'lift',
  chords: [Fadd9, CoverE, Gm7, Bbmaj7, Fadd9, AoverCs, Dm9, Cadd9],
  lead: [
    '0:C6:6 6:A5:2 8:G5:4 12:A5:4',
    '0:G5:3 3:E5:3 6:G5:2 8:C6:6 14:D6:2',
    '0:D6:4 4:C6:2 6:Bb5:4 10:G5:2 12:Bb5:4',
    '0:A5:6 6:F5:2 8:D5:4 12:F5:2 14:G5:2',
    '0:A5:3 3:C6:3 6:F6:4 10:E6:2 12:C6:4',
    '0:C#6:6 6:A5:2 8:G5:4 12:E5:4',
    '0:F5:3 3:A5:3 6:D6:4 10:C6:2 12:A5:4',
    '0:G5:4 4:A5:2 6:G5:2 8:E5:4 12:D5:2 14:E5:2',
  ],
  bass: 'R.O.R.O.R.O.R.OO',
  arp: '0.12.3.45.3.4.32',
  kick: 'X...x...x..xx...',
  snare: '....X.......X..x',
  hat: 'x...x...x...x...',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X..xX.x.XxXx', tom: '................' },
};

const verseAgain: Section = {
  ...verse,
  name: 'verse again',
  lead: [
    ...verse.lead.slice(0, 6),
    '0:D5:3 3:E5:3 6:G5:2 8:A5:4 12:D6:4',
    '0:C#6:4 4:A5:2 6:G5:2 8:E5:4 12:A5:4',
  ],
  bass: 'R.RRO.R.R.R5O.5.',
  arp: '3210.1234.3210.2',
};

const breakdown: Section = {
  name: 'breakdown',
  chords: [Bbmaj9, Bbmaj9, Cadd9, Cadd9, Dm9, Dm9, Gm7, A7],
  lead: [
    '0:D5:2 2:F5:2 4:A5:4 8:C6:4 12:A5:4',
    '0:D6:6 6:C6:2 8:A5:4 12:F5:4',
    '0:E5:2 2:G5:2 4:C6:4 8:D6:4 12:C6:4',
    '0:G5:6 6:E5:2 8:D5:4 12:E5:4',
    '0:F5:2 2:A5:2 4:D6:4 8:E6:4 12:D6:4',
    '0:C6:6 6:A5:2 8:F5:4 12:E5:4',
    '0:D5:2 2:F5:2 4:G5:2 6:Bb5:2 8:D6:4 12:F6:4',
    '0:E6:4 4:C#6:2 6:A5:2 8:G5:4 12:E5:2 14:C#5:2',
  ],
  bass: 'R.....R...5.R...',
  arp: '0.2.4.3.5.4.3.2.',
  kick: 'X.........x.....',
  snare: '........X.......',
  hat: '..x...x...x...x.',
  openHat: '................',
  fill: { snare: 'x...x...x.x.xxXX', tom: '..3...2...1.....' },
};

export const SECTIONS: readonly Section[] = [verse, lift, verseAgain, breakdown];
export const SONG_BARS = SECTIONS.reduce((n, s) => n + s.chords.length, 0);
export const SONG_STEPS = SONG_BARS * STEPS_PER_BAR;

const CLAP = '....X.......X.x.';
const TAMBOURINE = 'x.xXx.xXx.xXx.xX';
const TOMS: Record<string, number> = { '3': 52, '2': 47, '1': 41 };

function parseLead(bar: string): { at: number; midi: number; steps: number }[] {
  return bar.split(' ').map((token) => {
    const [at, note, steps] = token.split(':');
    return { at: Number(at), midi: noteToMidi(note), steps: Number(steps) };
  });
}

interface Bar {
  section: Section;
  chord: Chord;
  lead: ReturnType<typeof parseLead>;
  isFill: boolean;
}

const BARS: readonly Bar[] = SECTIONS.flatMap((section) =>
  section.chords.map((c, i) => ({
    section,
    chord: c,
    lead: parseLead(section.lead[i]),
    isFill: i === section.chords.length - 1,
  })),
);

export function chordAt(step: number): Chord {
  return BARS[Math.floor(wrapStep(step) / STEPS_PER_BAR)].chord;
}

function wrapStep(step: number): number {
  return ((step % SONG_STEPS) + SONG_STEPS) % SONG_STEPS;
}

/** Every note that begins on `step`. The song loops, so any integer is valid. */
export function songStep(step: number): SongNote[] {
  const at = wrapStep(step);
  const { section, chord: c, lead, isFill } = BARS[Math.floor(at / STEPS_PER_BAR)];
  const i = at % STEPS_PER_BAR;
  const out: SongNote[] = [];

  const drum = (voice: Voice, pattern: string, layer: SongNote['layer'] = 'base') => {
    const ch = pattern[i];
    if (ch !== '.') out.push({ voice, layer, midi: 0, steps: 1, velocity: ch === 'X' ? 1 : 0.6 });
  };
  drum('kick', section.kick);
  drum('snare', isFill ? section.fill.snare : section.snare);
  drum('hat', section.hat);
  drum('openHat', section.openHat);
  drum('clap', CLAP, 'chorus');
  drum('tambourine', TAMBOURINE, 'chorus');

  const tom = isFill ? TOMS[section.fill.tom[i]] : undefined;
  if (tom !== undefined) out.push({ voice: 'tom', layer: 'base', midi: tom, steps: 2, velocity: 0.9 });

  const b = section.bass[i];
  if (b !== '.') {
    const interval = b === 'O' ? 12 : b === '5' ? 7 : 0;
    out.push({ voice: 'bass', layer: 'base', midi: c.bass + interval, steps: 1.6, velocity: i % 4 === 0 ? 1 : 0.8 });
  }

  const a = section.arp[i];
  if (a !== '.') {
    const n = Number(a);
    const octave = 12 * (1 + Math.floor(n / c.tones.length));
    out.push({ voice: 'arp', layer: 'base', midi: c.tones[n % c.tones.length] + octave, steps: 1, velocity: i % 4 === 0 ? 0.9 : 0.65 });
  }

  if (i === 0) {
    for (const midi of c.tones) out.push({ voice: 'pad', layer: 'base', midi, steps: STEPS_PER_BAR, velocity: 0.8 });
  }

  for (const n of lead) {
    if (n.at === i) out.push({ voice: 'lead', layer: 'chorus', midi: n.midi, steps: n.steps, velocity: 0.9 });
  }
  return out;
}
