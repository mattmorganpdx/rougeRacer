import { chord, compose, type Section } from '../song';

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

/** "Neon Tide", the original theme of Neon Boardwalk: verse, lift, verse again, breakdown, in about one lap. */
export const boardwalk = compose({
  title: 'Neon Tide',
  key: { tonic: 'D', mode: 'minor' },
  bpm: 124,
  sections: [verse, lift, verseAgain, breakdown],
  clap: '....X.......X.x.',
  tambourine: 'x.xXx.xXx.xXx.xX',
});
