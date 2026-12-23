import { chord, compose, type Section } from '../song';

const Cm9 = chord('C2', 'Eb3 G3 Bb3 D4');
const Abmaj7 = chord('Ab1', 'Eb3 G3 C4 Eb4');
const Ebadd9 = chord('Eb2', 'Eb3 G3 Bb3 F4');
const Bb = chord('Bb1', 'D3 F3 Bb3 D4');
const Fm9 = chord('F2', 'Eb3 G3 Ab3 C4');
const Gsus = chord('G1', 'D3 F3 G3 C4');
const G7 = chord('G1', 'D3 F3 G3 B3');

const play: Section = {
  name: 'play',
  chords: [Cm9, Cm9, Abmaj7, Bb, Cm9, Cm9, Fm9, Gsus],
  lead: [
    '0:G5:2 2:G5:2 4:Bb5:2 6:C6:2 8:Eb5:4 12:G5:4',
    '0:D5:4 4:Eb5:2 6:G5:2 8:C5:4 12:D5:4',
    '0:Eb5:2 2:Eb5:2 4:G5:2 6:Ab5:2 8:C6:4 12:Bb5:4',
    '0:D6:4 4:Bb5:2 6:F5:2 8:D5:4 12:F5:4',
    '0:G5:2 2:G5:2 4:Bb5:2 6:D6:2 8:Eb6:4 12:D6:4',
    '0:C6:4 4:Bb5:2 6:G5:2 8:Eb5:4 12:G5:4',
    '0:Ab5:2 2:Ab5:2 4:C6:2 6:Eb6:2 8:F6:4 12:Eb6:4',
    '0:D6:4 4:C6:2 6:Bb5:2 8:G5:4 12:F5:4',
  ],
  bass: 'R.RO.R.OR.RO.5.O',
  arp: '0.21.0.32.10.2.3',
  kick: 'X.....x.X...x...',
  snare: '....X.......X...',
  hat: 'x.xxx.x.x.xxx.x.',
  openHat: '..............x.',
  fill: { snare: '....X..x.x..XXXX', tom: '........3.32.21.' },
};

const record: Section = {
  name: 'record',
  chords: [Abmaj7, Bb, Cm9, Ebadd9, Abmaj7, Bb, Gsus, G7],
  lead: [
    '0:C6:4 4:Bb5:4 8:Ab5:4 12:C6:4',
    '0:D6:4 4:C6:4 8:Bb5:4 12:D6:4',
    '0:Eb6:4 4:D6:4 8:C6:4 12:G5:4',
    '0:Bb5:6 6:G5:2 8:Eb5:4 12:F5:4',
    '0:Ab5:4 4:C6:4 8:Eb6:4 12:C6:4',
    '0:F6:4 4:D6:4 8:Bb5:4 12:D6:4',
    '0:C6:4 4:D6:4 8:F5:4 12:G5:4',
    '0:B5:2 2:D6:2 4:F6:4 8:G6:4 12:D6:4',
  ],
  bass: 'R.R.R.R.O.O.R.5.',
  arp: '0.1.2.3.4.3.2.1.',
  kick: 'X...X...X...X...',
  snare: '....x...x...x.x.',
  hat: '..x...x...x...x.',
  openHat: '..x...x...x...x.',
  fill: { snare: 'x.x.x.x.xxxxXXXX', tom: '................' },
};

/** Round and round: the hook falls down the scale and starts again at the top. */
const rewind: Section = {
  name: 'rewind',
  chords: [Cm9, Abmaj7, Ebadd9, Bb, Cm9, Abmaj7, Fm9, G7],
  lead: [
    '0:G6:3 3:Eb6:3 6:D6:2 8:C6:4 12:Bb5:2 14:C6:2',
    '0:Eb6:3 3:C6:3 6:Bb5:2 8:Ab5:4 12:C6:4',
    '0:Bb5:3 3:G5:3 6:Bb5:2 8:Eb6:4 12:F6:4',
    '0:D6:3 3:Bb5:3 6:F5:2 8:Bb5:4 12:D6:4',
    '0:Eb6:3 3:D6:3 6:C6:2 8:G5:4 12:C6:4',
    '0:Eb6:3 3:G6:3 6:F6:2 8:Eb6:4 12:C6:4',
    '0:Ab5:3 3:C6:3 6:Eb6:2 8:F6:4 12:Eb6:4',
    '0:D6:4 4:B5:4 8:G5:4 12:B5:4',
  ],
  bass: 'R.O.R.O.R.O.R.OO',
  arp: '3210321043214321',
  kick: 'X...X..xX...X.x.',
  snare: '....X.......X..x',
  hat: 'x.x.x.x.x.x.x.x.',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X..xX.x.XxXx', tom: '..3...2...1.....' },
};

const pause: Section = {
  name: 'pause',
  chords: [Fm9, Fm9, Cm9, Cm9, Abmaj7, Abmaj7, Gsus, G7],
  lead: [
    '0:Ab5:4 4:C6:4 8:G5:4 12:F5:4',
    '0:Eb5:6 6:F5:2 8:Ab5:4 12:C6:4',
    '0:Bb5:4 4:G5:4 8:Eb5:4 12:D5:4',
    '0:C5:6 6:D5:2 8:G5:4 12:Bb5:4',
    '0:C6:4 4:Eb6:4 8:C6:4 12:Bb5:4',
    '0:Ab5:6 6:Bb5:2 8:C6:4 12:Eb6:4',
    '0:D6:4 4:C6:4 8:G5:4 12:C6:4',
    '0:B5:4 4:D6:4 8:F6:2 10:D6:2 12:G6:4',
  ],
  bass: 'R.......R...R.5.',
  arp: '0.2.4.5.4.2.3.1.',
  kick: 'X.........x.....',
  snare: '........X.......',
  hat: '..x...x...x...x.',
  openHat: '................',
  fill: { snare: 'x...x...x.x.xxXX', tom: '..3...2...1.....' },
};

const rewindAgain: Section = {
  ...rewind,
  name: 'rewind again',
  chords: [Cm9, Abmaj7, Ebadd9, Bb, Cm9, Abmaj7, Fm9, Bb],
  lead: [...rewind.lead.slice(0, 7), '0:F6:4 4:D6:4 8:Bb5:4 12:D6:4'],
};

const eject: Section = {
  ...rewind,
  name: 'eject',
  chords: [Abmaj7, Bb, Cm9, Cm9],
  lead: [
    '0:Eb6:4 4:C6:4 8:Ab5:4 12:C6:4',
    '0:F6:4 4:D6:4 8:Bb5:4 12:D6:4',
    '0:G6:4 4:Eb6:4 8:C6:4 12:G5:4',
    '0:Eb6:6 8:C6:4 12:C6:4',
  ],
};

/** "Rewind Me", the second Music Video: quicker, in C minor, with a hook that keeps going back to the start of itself. */
export const rewindme = compose({
  title: 'Rewind Me',
  key: { tonic: 'C', mode: 'minor' },
  bpm: 140,
  sections: [play, record, rewind, pause, rewindAgain, eject],
  clap: '....X..x....X...',
  tambourine: 'x.X.x.X.x.X.x.Xx',
});
