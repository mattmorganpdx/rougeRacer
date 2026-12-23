import { chord, compose, type Section, type Song, type SongNote, STEPS_PER_BAR } from '../song';

const F6 = chord('F2', 'F3 A3 C4 D4');
const F7 = chord('F2', 'F3 A3 C4 Eb4');
const Bbadd9 = chord('Bb1', 'F3 Bb3 C4 D4');
const C7 = chord('C2', 'E3 G3 Bb3 C4');
const Am7 = chord('A1', 'E3 G3 A3 C4');
const Dm7 = chord('D2', 'F3 A3 C4 D4');
const Gm9 = chord('G1', 'F3 A3 Bb3 D4');
// From here on in B flat.
const Bb = chord('Bb1', 'F3 Bb3 D4 F4');
const FoverA = chord('A1', 'F3 A3 C4 F4');
const Gm7 = chord('G1', 'F3 G3 Bb3 D4');
const Ebmaj7 = chord('Eb2', 'G3 Bb3 D4 Eb4');
const D7 = chord('D2', 'F#3 A3 C4 D4');
const F11 = chord('F2', 'Eb3 G3 Bb3 C4');

const coldOpen: Section = {
  name: 'cold open',
  chords: [F6, Am7, Bbadd9, C7, F6, Dm7, Gm9, F7],
  lead: [
    '0:C5:2 3:C5:1 4:D5:2 6:F5:4 12:D5:2 14:C5:2',
    '0:A5:3 3:G5:3 6:E5:4 12:C5:2 14:E5:2',
    '0:D5:2 3:D5:1 4:F5:2 6:Bb5:4 12:A5:2 14:G5:2',
    '0:G5:6 8:E5:2 10:G5:2 12:Bb5:4',
    '0:C6:3 3:A5:3 6:G5:2 8:A5:3 11:C6:5',
    '0:D6:3 3:C6:3 6:A5:4 12:F5:2 14:A5:2',
    '0:Bb5:3 3:A5:3 6:G5:2 8:D5:4 12:F5:2 14:G5:2',
    '0:A5:6 8:C6:4 12:Eb6:4',
  ],
  bass: 'R..O.RO.R.5.O..O',
  arp: '..0.2..1..3.2.4.',
  kick: 'X..x..x.X.....x.',
  snare: '....X.......X..x',
  hat: 'xxXxxxXxxxXxxxXx',
  openHat: '......x.........',
  fill: { snare: '....X..x.xX.XxXX', tom: '........3.2..1..' },
};

/** Up a fourth by way of that F7, for when the title comes up on screen. */
const titles: Section = {
  name: 'titles',
  chords: [Bb, FoverA, Gm7, Ebmaj7, Bb, D7, Ebmaj7, F11],
  lead: [
    '0:D6:6 6:Bb5:2 8:F5:4 12:Bb5:2 14:C6:2',
    '0:C6:3 3:A5:3 6:C6:2 8:F6:6 14:Eb6:2',
    '0:D6:3 3:Bb5:3 6:G5:2 8:Bb5:4 12:D6:4',
    '0:Eb6:6 6:D6:2 8:Bb5:4 12:G5:4',
    '0:F5:3 3:Bb5:3 6:D6:2 8:F6:4 12:D6:2 14:Bb5:2',
    '0:C6:4 4:A5:2 6:F#5:2 8:A5:4 12:D6:4',
    '0:Bb5:3 3:C6:3 6:Eb6:2 8:G6:4 12:F6:2 14:Eb6:2',
    '0:C6:2 3:C6:2 6:C6:2 8:Eb6:4 12:C6:2 14:A5:2',
  ],
  bass: 'R.O.R.OR.RO.R.5O',
  arp: '0.2.4.2.1.3.5.3.',
  kick: 'X...x...X...x..x',
  snare: '....X.......X...',
  hat: 'x.x.x.x.x.x.x.x.',
  openHat: '..x...x...x...x.',
  fill: { snare: '....X..x..XxXXXX', tom: '..3...2...1.....' },
};

const chase: Section = {
  ...coldOpen,
  name: 'chase',
  chords: [F6, Am7, Bbadd9, C7, Gm9, C7, Dm7, F7],
  lead: [
    '0:F5:2 2:F5:1 4:A5:2 6:C6:2 8:D6:3 11:C6:3 14:A5:2',
    '0:C6:4 4:A5:2 6:E5:2 8:G5:4 12:E5:4',
    '0:Bb5:2 2:Bb5:1 4:C6:2 6:D6:2 8:F6:3 11:D6:3 14:C6:2',
    '0:Bb5:4 4:G5:2 6:E5:2 8:G5:4 12:A5:2 14:Bb5:2',
    '0:Bb5:3 3:D6:3 6:Bb5:2 8:A5:4 12:G5:4',
    '0:G5:3 3:Bb5:3 6:C6:2 8:E6:4 12:C6:4',
    '0:D6:3 3:F6:3 6:D6:2 8:C6:4 12:A5:4',
    '0:C6:4 4:A5:2 6:C6:2 8:Eb6:8',
  ],
  bass: 'R.RO..R.O.R.5.RO',
  arp: '0..1..2..3..4.3.',
};

const titlesAgain: Section = {
  ...titles,
  name: 'titles again',
  chords: [Bb, FoverA, Gm7, Ebmaj7, Bb, D7, Ebmaj7, C7],
  // The last bar turns for home.
  lead: [...titles.lead.slice(0, 7), '0:G5:4 4:Bb5:2 6:C6:2 8:E6:4 12:C6:4'],
};

const SECTIONS = [coldOpen, titles, chase, titlesAgain];

/** The horns, a bar at a time: `X` held a little, `x` cut off short. */
const HORNS: Readonly<Record<string, readonly string[]>> = {
  'cold open': ['X..x......x.....', '....x..X........', 'X..x......x.....', 'X.....x...x.X...'],
  titles: ['X.....x...X.....', 'X.....x...X..x..', 'X.....x...X.....', 'x..x..X.....x.x.'],
  chase: ['x.......x..x....', '......x.x.......', 'x.......x..x....', '....x...x.x.X...'],
  'titles again': ['X.....x...X.....', 'X.....x...X..x..', 'X.....x...X.....', 'x..x..X.....x.x.'],
};
const horns = SECTIONS.flatMap(({ name, chords }) => chords.map((_, i) => HORNS[name][i % HORNS[name].length]));

const band = compose({
  title: 'Roll Titles',
  key: { tonic: 'F', mode: 'major' },
  bpm: 138,
  sections: SECTIONS,
  clap: '....X..x....X...',
  tambourine: 'x.X.x.X.x.X.x.Xx',
});

/** The stabs that make it a television theme: the chord, with its top note doubled at the octave. */
function stabs(step: number): SongNote[] {
  const at = ((step % band.steps) + band.steps) % band.steps;
  const hit = horns[Math.floor(at / STEPS_PER_BAR)][at % STEPS_PER_BAR];
  if (hit === '.') return [];
  const { tones } = band.chordAt(at);
  return [...tones.slice(1), tones[1] + 12].map((midi) => ({ voice: 'brass', layer: 'base', midi, steps: hit === 'X' ? 2.6 : 1.2, velocity: hit === 'X' ? 0.62 : 0.52 }));
}

/** "Roll Titles", the theme of Backlot Boulevard: verse in F, up to B flat for the titles, twice round in about a lap. */
export const backlot: Song = { ...band, notesAt: (step) => [...band.notesAt(step), ...stabs(step)] };
