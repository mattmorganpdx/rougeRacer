import { chord, compose, type Section, type Song } from '../song';

const Em9 = chord('E1', 'E3 G3 B3 F#4');
const Fmaj7s11 = chord('F1', 'F3 A3 B3 E4');
const Bbmaj7 = chord('Bb1', 'F3 A3 Bb3 D4');
const Abmaj7 = chord('Ab1', 'Eb3 Ab3 C4 G4');
const Cmaj9 = chord('C2', 'E3 G3 B3 D4');
const Ebmaj7s11 = chord('Eb2', 'G3 A3 Bb3 D4');
const Am9 = chord('A1', 'E3 G3 B3 C4');
const Csm7b5 = chord('C#2', 'E3 G3 B3 C#4');
const D6sus = chord('D2', 'E3 G3 A3 D4');
const B7b9 = chord('B1', 'F#3 A3 C4 D#4');

/** One bar of motorway, over and over, with a tune that is pretending not to try. */
const autobahn: Section = {
  name: 'autobahn',
  chords: [Em9, Em9, Fmaj7s11, Fmaj7s11, Em9, Em9, Bbmaj7, B7b9],
  lead: [
    '0:B4:6 6:A4:2 8:G4:4 12:F#4:4',
    '0:E5:6 6:F#5:2 8:B4:8',
    '0:A4:6 6:B4:2 8:E5:6 14:F5:2',
    '0:E5:4 4:B4:4 8:A4:8',
    '0:B4:6 6:C5:2 8:B4:4 12:G4:4',
    '0:F#5:6 6:E5:2 8:B4:4 12:D5:4',
    '0:D5:6 6:F5:2 8:A5:6 14:Bb5:2',
    '0:A5:4 4:F#5:4 8:D#5:4 12:C5:4',
  ],
  bass: 'R.R.R.R.R.R.R.RO',
  arp: '0..2..3..1..2.4.',
  kick: 'X.....x.X.....x.',
  snare: '....X.......X...',
  hat: 'x.x.x.x.x.x.x.x.',
  openHat: '..............x.',
  fill: { snare: '....X.......X.xx', tom: '................' },
};

/** The nearest they get to a chorus: two keys, a tone and a half apart, with a foot in each. */
const bothSides: Section = {
  name: 'both sides',
  chords: [Cmaj9, Ebmaj7s11, Cmaj9, Ebmaj7s11, Am9, Csm7b5, D6sus, B7b9],
  lead: [
    '0:E5:3 3:G5:3 6:B5:2 8:D6:4 12:B5:4',
    '0:Bb5:6 6:A5:2 8:G5:4 12:D5:4',
    '0:E5:3 3:G5:3 6:B5:2 8:E6:4 12:D6:4',
    '0:D6:6 6:Bb5:2 8:A5:4 12:G5:4',
    '0:C6:3 3:B5:3 6:A5:2 8:E5:4 12:G5:4',
    '0:C#6:3 3:B5:3 6:G5:2 8:E5:4 12:G5:4',
    '0:A5:4 4:G5:4 8:D6:4 12:E6:4',
    '0:D#6:6 6:C6:2 8:A5:4 12:F#5:4',
  ],
  bass: 'R.RRO.R.R.RRO.5.',
  arp: '0213021302130214',
  kick: 'X...x...X...x.x.',
  snare: '....X.......X...',
  hat: 'x.xxx.x.x.xxx.x.',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X...X.x.X.XX', tom: '..........3.2.1.' },
};

/** The theremin's turn: hardly any drums, and long notes that lean on one another. */
const hum: Section = {
  name: 'hum',
  chords: [Em9, Bbmaj7, Abmaj7, Fmaj7s11, Em9, Bbmaj7, Csm7b5, B7b9],
  lead: [
    '0:E5:8 8:F#5:6 14:G5:2',
    '0:A5:8 8:F5:6 14:E5:2',
    '0:Eb5:8 8:G5:6 14:Ab5:2',
    '0:A5:8 8:B5:6 14:A5:2',
    '0:G5:6 6:A5:2 8:B5:8',
    '0:D6:6 6:C6:2 8:Bb5:8',
    '0:B5:6 6:A5:2 8:G5:4 12:E5:4',
    '0:F#5:4 4:A5:4 8:C6:4 12:D#6:4',
  ],
  bass: 'R.......R.....5.',
  arp: '0...3...1...2...',
  kick: 'X.........x.....',
  snare: '............x...',
  hat: '..x...x...x...x.',
  openHat: '................',
  fill: { snare: '........X...X.XX', tom: '3...2...1.......' },
};

const autobahnAgain: Section = {
  ...autobahn,
  name: 'autobahn again',
  chords: [Em9, Em9, Fmaj7s11, Fmaj7s11, Abmaj7, Bbmaj7, D6sus, B7b9],
  lead: [
    ...autobahn.lead.slice(0, 4),
    '0:C5:3 3:Eb5:3 6:G5:2 8:Ab5:4 12:G5:4',
    '0:F5:3 3:A5:3 6:Bb5:2 8:D6:4 12:A5:4',
    '0:G5:4 4:A5:4 8:E5:4 12:D5:4',
    '0:D#5:4 4:F#5:4 8:A5:4 12:B5:4',
  ],
  arp: '0..2..3..1..4.5.',
  hat: 'x.xxx.x.x.xxx.x.',
};

const song = compose({
  title: 'Both Sides of It',
  key: { tonic: 'E', mode: 'minor' },
  bpm: 126,
  sections: [autobahn, bothSides, hum, autobahnAgain],
  clap: '....X..X....X...',
  tambourine: 'x.x.X.x.x.x.X.xx',
});

/** Steps of Velour's loop. She was told how long a bar is. */
export const LOOP = 5;

/** "Both Sides of It", by the Zingers: a straight road, some improbable chords and a loop of five against everybody's four. */
export const zingers: Song = {
  ...song,
  notesAt(step) {
    const i = ((step % song.steps) + song.steps) % song.steps;
    const notes = song.notesAt(i);
    return i % LOOP === 0 ? [...notes, { voice: 'tambourine', layer: 'base', midi: 0, steps: 1, velocity: 0.45 }] : notes;
  },
};
