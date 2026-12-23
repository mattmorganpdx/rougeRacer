import { chord, compose, type Section } from '../song';

const Fsm9 = chord('F#2', 'F#3 A3 C#4 G#4');
const Dmaj9 = chord('D2', 'F#3 A3 C#4 E4');
const Aadd9 = chord('A1', 'E3 A3 B3 C#4');
const Eadd9 = chord('E2', 'E3 G#3 B3 F#4');
const EoverGs = chord('G#1', 'E3 G#3 B3 F#4');
const Bm9 = chord('B1', 'F#3 A3 C#4 D4');
const Cs7sus = chord('C#2', 'F#3 G#3 B3 C#4');
/** The E sharp in it is written as F. */
const Cs7 = chord('C#2', 'F3 G#3 B3 C#4');

/** Half-time: one enormous snare a bar over a motor of a bass line. */
const climb: Section = {
  name: 'climb',
  chords: [Fsm9, Fsm9, Dmaj9, Dmaj9, Aadd9, Eadd9, Bm9, Cs7sus],
  lead: [
    '0:C#5:6 6:A4:2 8:F#5:6 14:G#5:2',
    '0:A5:6 6:G#5:2 8:F#5:4 12:C#5:4',
    '0:E5:6 6:F#5:2 8:A5:6 14:B5:2',
    '0:C#6:4 4:B5:4 8:A5:4 12:F#5:4',
    '0:E5:6 6:F#5:2 8:E5:4 12:C#5:4',
    '0:B4:6 6:C#5:2 8:E5:4 12:F#5:4',
    '0:D5:6 6:E5:2 8:F#5:4 12:A5:4',
    '0:G#5:6 6:F#5:2 8:C#5:4 12:B4:4',
  ],
  bass: 'R.RRR.RRR.RRR.RO',
  arp: '0123432101234321',
  kick: 'X...x...x...x.x.',
  snare: '........X.......',
  hat: 'x.x.x.x.x.x.x.x.',
  openHat: '......x.......x.',
  fill: { snare: '........X..x.xXX', tom: '....3.3...2.1...' },
};

/** Over the top: the beat doubles, the bass opens into octaves and the tune takes off. */
const summit: Section = {
  name: 'summit',
  chords: [Dmaj9, Eadd9, Fsm9, EoverGs, Aadd9, Eadd9, Dmaj9, Eadd9],
  lead: [
    '0:F#5:2 2:A5:2 4:D6:4 8:C#6:6 14:A5:2',
    '0:B5:6 6:G#5:2 8:E5:4 12:F#5:2 14:G#5:2',
    '0:A5:4 4:C#6:4 8:F#6:6 14:E6:2',
    '0:E6:6 6:B5:2 8:G#5:4 12:B5:4',
    '0:C#6:4 4:B5:2 6:A5:2 8:E6:6 14:C#6:2',
    '0:B5:6 6:A5:2 8:G#5:4 12:E5:4',
    '0:F#5:2 2:A5:2 4:C#6:4 8:D6:4 12:E6:2 14:F#6:2',
    '0:G#6:8 8:E6:4 12:B5:4',
  ],
  bass: 'R.O.R.O.R.O.R.OO',
  arp: '0135424301354243',
  kick: 'X...x...X...x..x',
  snare: '....X.......X...',
  hat: 'x.xxx.xxx.xxx.xx',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X...X.x.XxXX', tom: '..........3.2.1.' },
};

const climbAgain: Section = {
  ...climb,
  name: 'climb again',
  chords: [Fsm9, Fsm9, Dmaj9, Dmaj9, Bm9, Bm9, Cs7sus, Cs7],
  lead: [
    ...climb.lead.slice(0, 4),
    '0:D5:3 3:F#5:3 6:A5:2 8:D6:4 12:C#6:4',
    '0:B5:6 6:A5:2 8:F#5:4 12:D5:4',
    '0:C#5:4 4:F#5:4 8:G#5:4 12:B5:4',
    '0:G#5:6 6:B5:2 8:C#6:4 12:F6:4',
  ],
  arp: '3210123454321012',
  hat: 'x.xxx.x.x.xxx.x.',
};

/** Out on the ice: hardly any drums, and the arpeggio on its own under the stars. */
const ice: Section = {
  name: 'ice',
  chords: [Bm9, Bm9, Dmaj9, Dmaj9, Fsm9, Fsm9, Cs7sus, Cs7],
  lead: [
    '0:F#5:4 4:D5:2 6:F#5:2 8:A5:6 14:B5:2',
    '0:C#6:6 6:B5:2 8:A5:4 12:F#5:4',
    '0:A5:4 4:F#5:2 6:A5:2 8:C#6:6 14:D6:2',
    '0:E6:6 6:D6:2 8:C#6:4 12:A5:4',
    '0:C#6:4 4:A5:2 6:C#6:2 8:F#6:6 14:G#6:2',
    '0:A6:6 6:G#6:2 8:F#6:4 12:C#6:4',
    '0:B5:4 4:C#6:4 8:G#5:4 12:F#5:4',
    '0:F5:4 4:G#5:4 8:B5:4 12:C#6:4',
  ],
  bass: 'R.......R.....5.',
  arp: '0.2.4.5.4.3.2.1.',
  kick: 'X.......x.......',
  snare: '........X.......',
  hat: '....x.......x...',
  openHat: '................',
  fill: { snare: 'x...x...X.x.xXXX', tom: '..3...2...1.....' },
};

/** "Cold Light", the original theme of Laser Peak: up, over the top, up again and out on the ice, in about one lap. */
export const laserpeak = compose({
  title: 'Cold Light',
  key: { tonic: 'F#', mode: 'minor' },
  bpm: 102,
  sections: [climb, summit, climbAgain, ice],
  clap: '....X.......X..x',
  tambourine: 'x.x.X.x.x.x.X.xx',
});
