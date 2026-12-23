/** Where a mouth is for a sound: the first three resonances, Hz, how much of it is voice and how much breath, and where in the spectrum the breath is. */
export interface Phoneme {
  readonly f: readonly [number, number, number];
  /** 0..1 each. */
  readonly voice: number;
  readonly breath: number;
  readonly hiss: number;
  /** Seconds at an easy pace. */
  readonly seconds: number;
  /** One of these is the middle of a syllable. */
  readonly vowel?: true;
  /** Shut first, for this share of it, and then a pop. */
  readonly stop?: number;
}

const vowel = (f1: number, f2: number, f3: number, seconds = 0.095): Phoneme => ({ f: [f1, f2, f3], voice: 1, breath: 0, hiss: 1500, seconds, vowel: true });
const hum = (f1: number, f2: number, f3: number, voice: number, seconds = 0.06): Phoneme => ({ f: [f1, f2, f3], voice, breath: 0, hiss: 1500, seconds });
const hiss = (at: number, breath: number, voice = 0, seconds = 0.075): Phoneme => ({ f: [320, 1500, 2600], voice, breath, hiss: at, seconds });
const pop = (at: number, f2: number, voice: number): Phoneme => ({ f: [280, f2, 2500], voice, breath: voice ? 0.35 : 0.7, hiss: at, seconds: 0.065, stop: 0.55 });

/** The sounds there are to make a word of. */
export const PHONEMES = {
  AA: vowel(730, 1090, 2440), AE: vowel(660, 1720, 2410), AH: vowel(620, 1200, 2390, 0.07), AO: vowel(570, 840, 2410), EH: vowel(530, 1840, 2480),
  ER: vowel(490, 1350, 1690), IH: vowel(400, 1990, 2550, 0.075), IY: vowel(280, 2290, 3010), OH: vowel(480, 900, 2350), UH: vowel(440, 1020, 2240, 0.075), UW: vowel(310, 870, 2240),
  L: hum(360, 1050, 2700, 0.6), R: hum(320, 1060, 1400, 0.65), W: hum(300, 620, 2150, 0.6), Y: hum(270, 2100, 3000, 0.6, 0.045),
  M: hum(260, 950, 2200, 0.4), N: hum(270, 1650, 2550, 0.4), NG: hum(270, 2100, 2700, 0.4),
  S: hiss(6200, 0.75), Z: hiss(5600, 0.4, 0.35), SH: hiss(2900, 0.75), ZH: hiss(2700, 0.4, 0.35), F: hiss(4300, 0.35), V: hiss(3600, 0.18, 0.45, 0.055), TH: hiss(4900, 0.3), DH: hiss(3800, 0.12, 0.45, 0.045), H: hiss(1700, 0.35, 0, 0.05),
  P: pop(900, 900, 0), T: pop(4400, 1750, 0), K: pop(2100, 2000, 0), B: pop(700, 900, 0.3), D: pop(3600, 1750, 0.3), G: pop(1800, 2000, 0.3),
} as const satisfies Record<string, Phoneme>;
export type Sound = keyof typeof PHONEMES;

/** What letters do not say, for words that come up all the time. */
const WORDS: Readonly<Record<string, string>> = {
  a: 'AH', the: 'DH AH', i: 'AA IY', im: 'AA IY M', ive: 'AA IY V', ill: 'AA IY L', you: 'Y UW', your: 'Y AO R', youre: 'Y AO R', to: 'T UW', of: 'AH V', is: 'IH Z', was: 'W AH Z', his: 'H IH Z', has: 'H AE Z', as: 'AE Z',
  are: 'AA R', were: 'W ER', one: 'W AH N', once: 'W AH N S', two: 'T UW', do: 'D UW', does: 'D AH Z', done: 'D AH N', who: 'H UW', what: 'W AH T', there: 'DH EH R', their: 'DH EH R', where: 'W EH R', they: 'DH EH IY', be: 'B IY', he: 'H IY', she: 'SH IY', me: 'M IY', we: 'W IY',
  my: 'M AA IY', by: 'B AA IY', no: 'N OH UW', go: 'G OH UW', so: 'S OH UW', have: 'H AE V', give: 'G IH V', live: 'L AA IY V', some: 'S AH M', come: 'K AH M', love: 'L AH V', said: 'S EH D', been: 'B IH N', from: 'F R AH M', people: 'P IY P AH L',
  synthia: 'S IH N TH IY AH', glim: 'G L IH M', azure: 'AE ZH ER', misfires: 'M IH S F AA IY ER Z', hologram: 'H AA L AH G R AE M', ghost: 'G OH UW S T', race: 'R EH IY S', only: 'OH UW N L IY', very: 'V EH R IY', every: 'EH V R IY', nobody: 'N OH UW B AA D IY', could: 'K UH D', would: 'W UH D', should: 'SH UH D',
};

/** Letters to sounds, the longest first; `$` is the end of a word and `^` its beginning. Good enough for somebody made of light. */
const RULES: readonly (readonly [string, string])[] = ([
  ['^kn', 'N'], ['^wr', 'R'], ['^wh', 'W'], ['^y', 'Y'], ['^th', 'TH'], ['^x', 'Z'],
  ['ought', 'AO T'], ['ation', 'EH IY SH AH N'], ['tion', 'SH AH N'], ['sion', 'ZH AH N'], ['ture', 'CH ER'], ['eigh', 'EH IY'], ['igh', 'AA IY'], ['ough', 'OH UW'], ['augh', 'AO'], ['tch', 'CH'], ['dge', 'JH'],
  ['ous$', 'AH S'], ['ing', 'IH NG'], ['ted$', 'T IH D'], ['ded$', 'D IH D'], ['ed$', 'D'], ['les$', 'AH L Z'], ['le$', 'AH L'], ['ces$', 'S IH Z'], ['es$', 'Z'],
  ['air', 'EH R'], ['are$', 'EH R'], ['ear', 'IY R'], ['ere$', 'IY R'], ['ire$', 'AA IY ER'], ['ore', 'AO R'], ['our', 'AW R'], ['eer', 'IY R'],
  ['ee', 'IY'], ['ea', 'IY'], ['oo', 'UW'], ['ou', 'AW'], ['ow$', 'OH UW'], ['ow', 'AW'], ['oa', 'OH UW'], ['ai', 'EH IY'], ['ay', 'EH IY'], ['ei', 'IY'], ['ey', 'IY'], ['ie', 'IY'], ['oi', 'OH IY'], ['oy', 'OH IY'], ['au', 'AO'], ['aw', 'AO'], ['ue', 'UW'], ['ew', 'UW'], ['ui', 'UW'],
  ['ar', 'AA R'], ['er', 'ER'], ['ir', 'ER'], ['ur', 'ER'], ['or', 'AO R'], ['all', 'AO L'], ['alk', 'AO K'],
  ['th', 'DH'], ['sh', 'SH'], ['ch', 'CH'], ['ph', 'F'], ['ng', 'NG'], ['nk', 'NG K'], ['ck', 'K'], ['qu', 'K W'], ['gh', ''], ['ce', 'S'], ['ci', 'S IH'], ['cy', 'S IY'], ['ge$', 'JH'], ['mb$', 'M'],
  ['e$', ''], ['y$', 'IY'], ['o$', 'OH UW'], ['i$', 'IY'], ['a$', 'AH'], ['s$', 'Z'],
  ['a', 'AE'], ['e', 'EH'], ['i', 'IH'], ['o', 'AA'], ['u', 'AH'], ['y', 'IH'],
  ['b', 'B'], ['c', 'K'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'JH'], ['k', 'K'], ['l', 'L'], ['m', 'M'], ['n', 'N'], ['p', 'P'], ['q', 'K'], ['r', 'R'], ['s', 'S'], ['t', 'T'], ['v', 'V'], ['w', 'W'], ['x', 'K S'], ['z', 'Z'],
] as const);
/** Two sounds that go for one. */
const DOUBLE: Readonly<Record<string, readonly Sound[]>> = { CH: ['T', 'SH'], JH: ['D', 'ZH'], AW: ['AA', 'UW'] };
const LONG: Readonly<Record<string, string>> = { a: 'EH IY', e: 'IY', i: 'AA IY', o: 'OH UW', u: 'UW' };
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const sounds = (text: string): Sound[] => text.split(' ').filter(Boolean).flatMap((s) => DOUBLE[s] ?? [s as Sound]);

/** How a word is said, near enough. Never empty for one that has a letter or a digit in it. */
export function say(word: string): Sound[] {
  const plain = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/\d/.test(plain)) return [...plain].flatMap((c) => say(/\d/.test(c) ? DIGITS[Number(c)] : c));
  if (plain in WORDS) return sounds(WORDS[plain]);
  const said: Sound[] = [];
  for (let i = 0; i < plain.length; ) {
    const rest = plain.slice(i);
    // The same letter twice is one sound.
    if (i > 0 && plain[i] === plain[i - 1] && !'aeiou'.includes(plain[i])) {
      i++;
      continue;
    }
    const magic = /^([aeiou])[bcdfgklmnprstvz]e(s|d)?$/.exec(rest);
    if (magic) {
      said.push(...sounds(LONG[magic[1]]));
      i++;
      continue;
    }
    const [letters, as] = RULES.find(([pattern]) => {
      if (pattern.startsWith('^')) return i === 0 && rest.startsWith(pattern.slice(1));
      return pattern.endsWith('$') ? rest === pattern.slice(0, -1) && (i > 0 || pattern.length > 2) : rest.startsWith(pattern);
    }) ?? [rest[0], ''];
    // An s takes after what it follows.
    said.push(...(as === 'Z' && /^[PTKF]$/.test(said.at(-1) ?? '') ? (['S'] as const) : sounds(as)));
    i += letters.replace(/[$^]/g, '').length;
  }
  return said.length > 0 || plain === '' ? said : ['AH'];
}
