import { chord, compose, type Section } from '../song';

const Am9 = chord('A1', 'E3 G3 B3 C4');
const Fmaj7 = chord('F2', 'E3 A3 C4 E4');
const Cadd9 = chord('C2', 'E3 G3 C4 D4');
const GoverB = chord('B1', 'D3 G3 B3 D4');
const G = chord('G1', 'D3 G3 B3 D4');
const Dm9 = chord('D2', 'F3 A3 C4 E4');
const Em7 = chord('E2', 'D3 G3 B3 E4');
const Esus = chord('E2', 'D3 A3 B3 E4');
const E7 = chord('E2', 'D3 G#3 B3 E4');

const fadeIn: Section = {
  name: 'fade in',
  chords: [Am9, Am9, Fmaj7, Fmaj7, Am9, Am9, Fmaj7, G],
  lead: [
    '0:E5:4 6:G5:4 12:A5:4',
    '0:B5:6 8:A5:4 12:E5:4',
    '0:C6:4 6:A5:4 12:G5:4',
    '0:E5:6 8:F5:4 12:G5:4',
    '0:E5:4 6:G5:4 12:C6:4',
    '0:B5:6 8:G5:4 12:E5:4',
    '0:A5:4 6:C6:4 12:E6:4',
    '0:D6:4 4:B5:4 8:G5:4 12:B5:4',
  ],
  bass: 'R...R...R...R.5.',
  arp: '0.2.3.2.1.2.3.2.',
  kick: 'X...X...X...X...',
  snare: '............x...',
  hat: '..x...x...x...x.',
  openHat: '................',
  fill: { snare: '....x...x.x.XxXX', tom: '..........3.2.1.' },
};

const closeUp: Section = {
  name: 'close up',
  chords: [Am9, Fmaj7, Cadd9, GoverB, Am9, Fmaj7, Dm9, G],
  lead: [
    '0:A5:3 3:C6:3 6:B5:2 8:E5:4 12:G5:4',
    '0:A5:6 6:G5:2 8:F5:4 12:C5:4',
    '0:E5:3 3:G5:3 6:E5:2 8:C6:4 12:D6:4',
    '0:B5:6 6:A5:2 8:G5:4 12:D5:4',
    '0:C6:3 3:B5:3 6:A5:2 8:E5:4 12:A5:4',
    '0:C6:6 6:D6:2 8:E6:4 12:C6:4',
    '0:D6:3 3:C6:3 6:A5:2 8:F5:4 12:A5:4',
    '0:B5:4 4:D6:4 8:G5:2 10:A5:2 12:B5:4',
  ],
  bass: 'R..R..O.R..R.5O.',
  arp: '0213.213.0213.23',
  kick: 'X...X...X...X.x.',
  snare: '....X.......X...',
  hat: 'x.x.x.xxx.x.x.xx',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X...X.x.XxXX', tom: '..........3.2.1.' },
};

/** The one the title is about: everything at once, in full bloom. */
const bloom: Section = {
  name: 'bloom',
  chords: [Fmaj7, G, Am9, Cadd9, Fmaj7, G, Em7, Am9],
  lead: [
    '0:C6:3 3:C6:3 6:E6:2 8:F6:4 12:E6:4',
    '0:D6:3 3:D6:3 6:B5:2 8:G5:4 12:B5:4',
    '0:C6:3 3:C6:3 6:B5:2 8:A5:4 12:E6:4',
    '0:G5:4 4:C6:2 6:D6:2 8:E6:4 12:D6:4',
    '0:C6:3 3:C6:3 6:E6:2 8:A5:4 12:C6:4',
    '0:B5:3 3:D6:3 6:G6:2 8:D6:4 12:B5:4',
    '0:E6:4 4:D6:2 6:B5:2 8:G5:4 12:B5:4',
    '0:A5:4 4:B5:2 6:C6:2 8:E6:4 12:G6:4',
  ],
  bass: 'R.O.R.O.R.O.R.OO',
  arp: '0123432101234321',
  kick: 'X...X...X..xX...',
  snare: '....X.......X..x',
  hat: 'x.xxx.xxx.xxx.xx',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X..xX.x.XxXx', tom: '..........3.2.1.' },
};

const slowPan: Section = {
  name: 'slow pan',
  chords: [Dm9, Dm9, Am9, Am9, Fmaj7, Fmaj7, Esus, E7],
  lead: [
    '0:F5:4 4:A5:4 8:D6:4 12:C6:4',
    '0:A5:6 6:F5:2 8:E5:4 12:D5:4',
    '0:E5:4 4:A5:4 8:C6:4 12:B5:4',
    '0:G5:6 6:E5:2 8:C5:4 12:E5:4',
    '0:F5:4 4:A5:4 8:C6:4 12:D6:4',
    '0:E6:6 6:C6:2 8:A5:4 12:C6:4',
    '0:B5:4 4:A5:4 8:E5:4 12:A5:4',
    '0:G#5:4 4:B5:4 8:D6:4 12:E6:4',
  ],
  bass: 'R.....R.R...5.R.',
  arp: '0.2.4.3.5.4.3.2.',
  kick: 'X.......X.....x.',
  snare: '........X.......',
  hat: '..x...x...x...x.',
  openHat: '................',
  fill: { snare: 'x...x...x.x.xxXX', tom: '..3...2...1.....' },
};

const bloomAgain: Section = {
  ...bloom,
  name: 'bloom again',
  chords: [Fmaj7, G, Am9, Cadd9, Fmaj7, G, Fmaj7, Am9],
  lead: [...bloom.lead.slice(0, 6), '0:A5:4 4:C6:2 6:D6:2 8:E6:4 12:C6:4', '0:A5:4 4:B5:2 6:C6:2 8:A5:4 12:E5:4'],
};

/** "Soft Focus", the first Music Video: a slow fade up into a chorus with all the lights on, twice. */
export const softfocus = compose({
  title: 'Soft Focus',
  key: { tonic: 'A', mode: 'minor' },
  bpm: 128,
  sections: [fadeIn, closeUp, bloom, slowPan, bloomAgain],
  clap: '....X.......X.x.',
  tambourine: 'x.xXx.xXx.xXx.xX',
});
