/**
 * What a song is, and how to write one as patterns. Pure: a `Song` says which notes begin on a step, nothing here makes
 * sound. The songs themselves are in `songs/`.
 */
export const STEPS_PER_BAR = 16;

export type Voice = 'kick' | 'snare' | 'hat' | 'openHat' | 'tom' | 'bass' | 'arp' | 'pad' | 'brass' | 'lead' | 'clap' | 'tambourine';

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

/** A stretch of the song, one bar per chord. Patterns are 16 steps, one character each: `X` loud, `x` softer, `.` nothing. */
export interface Section {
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

/** Major or natural minor on a tonic such as 'D' or 'Bb'. */
export interface Key {
  tonic: string;
  mode: 'major' | 'minor';
}

export interface Song {
  title: string;
  bpm: number;
  /** Seconds per sixteenth note. */
  stepSeconds: number;
  /** Length in sixteenths, after which it loops. */
  steps: number;
  /** The one it starts in. Stingers are played in it. */
  key: Key;
  /** Every note that begins on `step`, which can be any integer. */
  notesAt(step: number): SongNote[];
  chordAt(step: number): Chord;
  /** In order, from bar 0. */
  sections: readonly SongPart[];
}

/** Where a section is in the song. */
export interface SongPart {
  name: string;
  /** The first of its bars. */
  bar: number;
  bars: number;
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

export const chord = (bass: string, tones: string): Chord => ({ bass: noteToMidi(bass), tones: tones.split(' ').map(noteToMidi) });

export interface SongPatterns {
  title: string;
  key: Key;
  bpm: number;
  sections: readonly Section[];
  /** Extra percussion for the chorus layer, a bar of each. */
  clap: string;
  tambourine: string;
}

const TOMS: Record<string, number> = { '3': 52, '2': 47, '1': 41 };

function parseLead(bar: string): { at: number; midi: number; steps: number }[] {
  return bar.split(' ').map((token) => {
    const [at, note, steps] = token.split(':');
    return { at: Number(at), midi: noteToMidi(note), steps: Number(steps) };
  });
}

/**
 * The usual band: drums, bass, arp and pads throughout, and the lead with extra percussion as the chorus layer. Throws if
 * a pattern is not a bar long or a chord has no bar of lead.
 */
export function compose({ title, key, bpm, sections, clap, tambourine }: SongPatterns): Song {
  for (const s of sections) {
    const patterns = [s.bass, s.arp, s.kick, s.snare, s.hat, s.openHat, s.fill.snare, s.fill.tom, clap, tambourine];
    if (patterns.some((p) => p.length !== STEPS_PER_BAR)) throw new Error(`${title}, ${s.name}: every pattern has to be ${STEPS_PER_BAR} steps`);
    if (s.lead.length !== s.chords.length) throw new Error(`${title}, ${s.name}: ${s.lead.length} bars of lead for ${s.chords.length} chords`);
  }
  const bars = sections.flatMap((section) =>
    section.chords.map((c, i) => ({
      section,
      chord: c,
      lead: parseLead(section.lead[i]),
      isFill: i === section.chords.length - 1,
    })),
  );
  const steps = bars.length * STEPS_PER_BAR;
  const barAt = (step: number) => bars[Math.floor(wrap(step, steps) / STEPS_PER_BAR)];

  const notesAt = (step: number): SongNote[] => {
    const { section, chord: c, lead, isFill } = barAt(step);
    const i = wrap(step, STEPS_PER_BAR);
    const out: SongNote[] = [];

    const drum = (voice: Voice, pattern: string, layer: SongNote['layer'] = 'base') => {
      const ch = pattern[i];
      if (ch !== '.') out.push({ voice, layer, midi: 0, steps: 1, velocity: ch === 'X' ? 1 : 0.6 });
    };
    drum('kick', section.kick);
    drum('snare', isFill ? section.fill.snare : section.snare);
    drum('hat', section.hat);
    drum('openHat', section.openHat);
    drum('clap', clap, 'chorus');
    drum('tambourine', tambourine, 'chorus');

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
  };

  let bar = 0;
  const parts = sections.map(({ name, chords }) => ({ name, bar: (bar += chords.length) - chords.length, bars: chords.length }));
  return { title, bpm, key, steps, stepSeconds: 60 / bpm / 4, notesAt, chordAt: (step) => barAt(step).chord, sections: parts };
}

const wrap = (step: number, length: number) => ((step % length) + length) % length;

/** Semitones a song drops by after dark, and how much softer its cymbals are. */
const NIGHT = { shift: -2, cymbals: 0.55 };

/** The same song for a night race: a tone lower, with the cymbals held back. */
export function atNight(song: Song): Song {
  const { shift, cymbals } = NIGHT;
  const soften = ({ voice, velocity }: SongNote) => (voice === 'hat' || voice === 'openHat' ? velocity * cymbals : velocity);
  return {
    ...song,
    key: { ...song.key, tonic: transposeName(song.key.tonic, shift) },
    notesAt: (step) =>
      song.notesAt(step).map((n) => ({ ...n, midi: n.midi && n.voice !== 'tom' ? n.midi + shift : n.midi, velocity: soften(n) })),
    chordAt: (step) => {
      const { bass, tones } = song.chordAt(step);
      return { bass: bass + shift, tones: tones.map((t) => t + shift) };
    },
  };
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** 0..11, C to B. */
export const pitchClass = (tonic: string): number => noteToMidi(`${tonic}4`) % 12;

const transposeName = (tonic: string, semitones: number): string => NAMES[wrap(pitchClass(tonic) + semitones, 12)];
