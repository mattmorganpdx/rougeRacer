import { chord, compose, type Section, type Song, STEPS_PER_BAR } from '../song';

const G = chord('G1', 'G3 B3 D4 A4');
const GoverB = chord('B1', 'G3 B3 D4 G4');
const Bm7 = chord('B1', 'F#3 A3 B3 D4');
const Cmaj9 = chord('C2', 'E3 G3 B3 D4');
const Cadd9 = chord('C2', 'E3 G3 C4 D4');
const Dadd9 = chord('D2', 'F#3 A3 D4 E4');
const D7 = chord('D2', 'F#3 A3 C4 D4');
const Em7 = chord('E2', 'G3 B3 D4 E4');
const Am7 = chord('A1', 'G3 A3 C4 E4');
const A7 = chord('A1', 'G3 A3 C#4 E4');

const browse: Section = {
  name: 'browse',
  chords: [G, Bm7, Cmaj9, Dadd9, G, Em7, Am7, D7],
  lead: [
    '0:D5:2 2:D5:2 4:B5:3 8:A5:2 10:G5:2 12:B5:4',
    '0:F#5:3 3:A5:3 6:F#5:2 8:D5:4 12:E5:2 14:F#5:2',
    '0:G5:2 2:E5:2 4:G5:3 8:B5:2 10:A5:2 12:G5:4',
    '0:A5:6 6:F#5:2 8:E5:2 10:F#5:2 12:D5:4',
    '0:D5:2 2:D5:2 4:B5:3 8:D6:2 10:B5:2 12:G5:4',
    '0:E5:3 3:G5:3 6:B5:2 8:B5:3 11:A5:1 12:G5:4',
    '0:C6:3 3:B5:3 6:A5:2 8:G5:2 10:E5:2 12:A5:4',
    '0:F#5:2 2:G5:2 4:A5:4 8:C6:4 12:A5:2 14:F#5:2',
  ],
  bass: 'R..RO..RR..RO.5.',
  arp: '0.2.1.3.4.3.2.1.',
  kick: 'X...x...x...x...',
  snare: '....X.......X...',
  hat: 'x.x.x.x.x.x.x.xx',
  openHat: '..x.......x.....',
  fill: { snare: '....X.......X.X.', tom: '..........3.2.1.' },
};

const escalator: Section = {
  name: 'escalator',
  chords: [Cadd9, Dadd9, Bm7, Em7, Am7, D7, G, GoverB],
  lead: [
    '0:E6:3 3:D6:3 6:C6:2 8:G5:2 10:A5:2 12:C6:4',
    '0:A5:3 3:B5:3 6:A5:2 8:F#5:4 12:A5:4',
    '0:D6:3 3:B5:3 6:A5:2 8:F#5:2 10:A5:2 12:B5:4',
    '0:B5:6 6:G5:2 8:E5:2 10:G5:2 12:A5:2 14:B5:2',
    '0:C6:3 3:C6:3 6:B5:2 8:A5:2 10:B5:2 12:C6:4',
    '0:D6:3 3:C6:3 6:A5:2 8:F#5:4 12:G5:2 14:A5:2',
    '0:B5:2 2:D6:2 4:G6:4 8:D6:2 10:B5:2 12:G5:4',
    '0:D6:4 4:B5:2 6:G5:2 8:D5:4 12:G5:2 14:A5:2',
  ],
  bass: 'R.ORR.OR5.ORR.O5',
  arp: '0123421301234213',
  kick: 'X...x...x..xx...',
  snare: '....X.......X..x',
  hat: 'x...x...x...x...',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X..xX.x.XxXx', tom: '................' },
};

const fountain: Section = {
  name: 'fountain',
  chords: [Em7, Bm7, Cadd9, G, Am7, Bm7, Cadd9, D7],
  lead: [
    '0:G5:4 4:B5:4 8:E6:4 12:D6:4',
    '0:F#5:4 4:A5:4 8:D6:4 12:B5:4',
    '0:E5:2 2:G5:2 4:C6:4 8:D6:4 12:G5:4',
    '0:B5:6 6:A5:2 8:G5:4 12:D5:4',
    '0:A5:2 2:C6:2 4:E6:4 8:C6:4 12:A5:4',
    '0:B5:2 2:D6:2 4:F#6:4 8:D6:4 12:B5:4',
    '0:E6:3 3:D6:3 6:C6:2 8:G5:2 10:C6:2 12:E6:4',
    '0:D6:2 2:C6:2 4:A5:2 6:F#5:2 8:A5:2 10:C6:2 12:D6:2 14:F#6:2',
  ],
  bass: 'R.....O.R..O..5.',
  arp: '0.4.2.5.3.6.2.4.',
  kick: 'X.........x.....',
  snare: '............X...',
  hat: 'x.x.x.x.x.x.x.x.',
  openHat: '................',
  fill: { snare: 'x...x...x.x.XXXX', tom: '..3...2...1.....' },
};

const checkout: Section = {
  name: 'checkout',
  chords: [G, Dadd9, Em7, Cadd9, GoverB, Cadd9, A7, D7],
  lead: [
    '0:G5:2 2:B5:2 4:D6:3 8:D6:2 10:E6:2 12:D6:4',
    '0:A5:3 3:F#5:3 6:A5:2 8:D6:4 12:A5:4',
    '0:B5:2 2:G5:2 4:B5:3 8:E6:2 10:D6:2 12:B5:4',
    '0:G5:6 6:A5:2 8:C6:2 10:A5:2 12:G5:4',
    '0:D6:2 2:D6:2 4:G6:4 8:D6:2 10:B5:2 12:D6:4',
    '0:E6:3 3:C6:3 6:E6:2 8:G6:4 12:E6:4',
    '0:E6:3 3:C#6:3 6:A5:2 8:C#6:4 12:E6:4',
    '0:D6:4 4:A5:2 6:F#5:2 8:C6:4 12:D6:4',
  ],
  bass: 'R..RO..RR.5.O.5O',
  arp: '3210.1234.3210.2',
  kick: 'X...x...x...x.x.',
  snare: '....X.......X...',
  hat: 'x.xxx.xxx.xxx.xx',
  openHat: '..............x.',
  fill: { snare: '....X.......X.xx', tom: '........3.32.21.' },
};

const song = compose({
  title: 'Everything Must Go',
  key: { tonic: 'G', mode: 'major' },
  bpm: 144,
  sections: [browse, escalator, fountain, checkout],
  clap: '..x...x...x...XX',
  tambourine: 'x.xXx.xXx.xXx.xX',
});

/** Handclaps are half the point of this one, so it has some all the way through, a bar of each in turn. */
const HANDCLAPS = ['....X.......X...', '....X.......X.X.'];

/** "Everything Must Go", the theme of Galleria Loop: bubblegum with a bouncing bass, about a lap long. */
export const galleria: Song = {
  ...song,
  notesAt(step) {
    const i = ((step % song.steps) + song.steps) % song.steps;
    const bar = HANDCLAPS[Math.floor(i / STEPS_PER_BAR) % HANDCLAPS.length];
    const notes = song.notesAt(i);
    return bar[i % STEPS_PER_BAR] === '.' ? notes : [...notes, { voice: 'clap', layer: 'base', midi: 0, steps: 1, velocity: 0.7 }];
  },
};
