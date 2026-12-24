/** The first three resonances of a mouth, Hz. */
export type Formants = readonly [number, number, number];

/** Where a mouth is for a sound, how much of it is voice and how much breath, and where in the spectrum the breath is. */
export interface Phoneme {
  readonly f: Formants;
  /** 0..1 each. */
  readonly voice: number;
  readonly breath: number;
  readonly hiss: number;
  /** How narrow a band of the spectrum that is. */
  readonly narrow: number;
  /** Breath that comes through the mouth as it is, instead of past the teeth: an h, and what follows a p, a t or a k. */
  readonly air: number;
  /** Seconds at an easy pace. */
  readonly seconds: number;
  /** One of these is the middle of a syllable. */
  readonly vowel?: true;
  /** Shut first, for this many of those seconds, and then a pop. */
  readonly stop?: number;
}

const QUIET = { voice: 0, breath: 0, hiss: 1500, narrow: 1, air: 0 };
const vowel = (f1: number, f2: number, f3: number, seconds = 0.125): Phoneme => ({ ...QUIET, f: [f1, f2, f3], voice: 1, seconds, vowel: true });
const hum = (f1: number, f2: number, f3: number, voice: number, seconds = 0.075): Phoneme => ({ ...QUIET, f: [f1, f2, f3], voice, seconds });
const hiss = (at: number, narrow: number, f2: number, breath: number, voice = 0, seconds = 0.115): Phoneme => ({ ...QUIET, f: [300, f2, 2550], voice, breath, hiss: at, narrow, seconds });
/** Long enough shut to be heard as nothing, then a pop, and for those without a voice a breath before the next sound has one. */
const pop = (at: number, narrow: number, f2: number, f3: number, voice: number, breath: number): Phoneme =>
  ({ f: [250, f2, f3], voice, breath, hiss: at, narrow, ...(voice ? { air: 0, seconds: 0.08, stop: 0.055 } : { air: 0.8, seconds: 0.115, stop: 0.06 }) });

/** The sounds there are to make a word of. */
export const PHONEMES = {
  AA: vowel(730, 1090, 2440), AE: vowel(660, 1720, 2410), AH: vowel(620, 1200, 2390, 0.11), AO: vowel(570, 840, 2410), EH: vowel(530, 1840, 2480, 0.115),
  ER: vowel(490, 1350, 1690), IH: vowel(400, 1990, 2550, 0.11), IY: vowel(280, 2290, 3010), OH: vowel(480, 900, 2350), UH: vowel(440, 1020, 2240, 0.11), UW: vowel(310, 870, 2240),
  L: hum(360, 1050, 2700, 0.6), R: hum(320, 1060, 1400, 0.65), W: hum(300, 620, 2150, 0.6), Y: hum(270, 2100, 3000, 0.6, 0.065),
  M: hum(260, 950, 2200, 0.4), N: hum(270, 1650, 2550, 0.4), NG: hum(270, 2100, 2700, 0.4),
  S: hiss(6400, 1.6, 1700, 0.75), Z: hiss(6000, 1.6, 1700, 0.4, 0.35, 0.095), SH: hiss(3000, 1.8, 1900, 0.75), ZH: hiss(2800, 1.8, 1900, 0.4, 0.35, 0.095), F: hiss(4300, 0.7, 1000, 0.35), V: hiss(3600, 0.7, 1000, 0.18, 0.45, 0.08), TH: hiss(5200, 0.7, 1400, 0.3), DH: hiss(4400, 0.7, 1400, 0.12, 0.45, 0.07),
  H: { ...QUIET, f: [500, 1500, 2500], air: 1, seconds: 0.08 },
  P: pop(900, 0.8, 900, 2300, 0, 0.7), T: pop(4400, 1.2, 1750, 2700, 0, 0.8), K: pop(2100, 2.2, 1900, 2300, 0, 0.8), B: pop(700, 0.8, 900, 2300, 0.3, 0.4), D: pop(3600, 1.2, 1750, 2700, 0.3, 0.45), G: pop(1800, 2.2, 1900, 2300, 0.3, 0.45),
} as const satisfies Record<string, Phoneme>;
export type Sound = keyof typeof PHONEMES;

/** What letters do not say, for words that come up all the time: a word, and how it is said. What `endings` can add to one does not have to be here as well. */
const WORDS: ReadonlyMap<string, string> = new Map(
  `a AH|the DH AH|i AA IY|im AA IY M|ive AA IY V|ill AA IY L|id AA IY D|you Y UW|your Y AO R|youre Y AO R|to T UW|of AH V|is IH Z|was W AH Z|his H IH Z|has H AE Z|as AE Z|this DH IH S|that DH AE T|thats DH AE T S|these DH IY Z|those DH OH UW Z|then DH EH N|than DH AE N|them DH EH M|though DH OH UW|with W IH DH
are AA R|were W ER|theyre DH EH R|theyve DH EH IY V|theyll DH EH IY L|theyd DH EH IY D|one W AH N|once W AH N S|two T UW|four F AO R|seven S EH V AH N|eleven IH L EH V AH N|ninth N AA IY N TH|second S EH K AH N D|zero Z IY R OH UW|hundred H AH N D R AH D|thousand TH AA UW Z AH N D
do D UW|does D AH Z|done D AH N|dont D OH UW N T|wont W OH UW N T|who H UW|whose H UW Z|whoever H UW EH V ER|what W AH T|there DH EH R|their DH EH R|where W EH R|why W AA IY|how H AA UW|now N AA UW|they DH EH IY|be B IY|being B IY IH NG|he H IY|she SH IY|me M IY|we W IY|my M AA IY|by B AA IY|hi H AA IY
no N OH UW|go G OH UW|so S OH UW|oh OH UW|ooh UW|have H AE V|give G IH V|live L AA IY V|some S AH M|come K AH M|love L AH V|above AH B AH V|said S EH D|says S EH Z|been B IH N|from F R AH M|front F R AH N T|people P IY P AH L|yes Y EH S|into IH N T UW|onto AA N T UW|could K UH D|would W UH D|should SH UH D|put P UH T|full F UH L|pull P UH L|push P UH SH|cushion K UH SH AH N
more M AO R|before B IH F AO R|only OH UW N L IY|over OH UW V ER|open OH UW P AH N|own OH UW N|okay OH UW K EH IY|both B OH UW TH|most M OH UW S T|almost AO L M OH UW S T|host H OH UW S T|post P OH UW S T|ghost G OH UW S T|poster P OH UW S T ER|don D AA N|gone G AO N|shall SH AE L|also AO L S OH UW|always AO L W EH IY Z|already AO L R EH D IY|alright AO L R AA IY T
very V EH R IY|every EH V R IY|nobody N OH UW B AA D IY|somebody S AH M B AA D IY|everybody EH V R IY B AA D IY|anybody EH N IY B AA D IY|someone S AH M W AH N|everyone EH V R IY W AH N|anyone EH N IY W AH N|nothing N AH TH IH NG|something S AH M TH IH NG|everything EH V R IY TH IH NG|anything EH N IY TH IH NG|any EH N IY|many M EH N IY|other AH DH ER|another AH N AH DH ER|mother M AH DH ER|brother B R AH DH ER
even IY V AH N|evening IY V N IH NG|away AH W EH IY|ahead AH H EH D|about AH B AA UW T|again AH G EH N|against AH G EH N S T|across AH K R AA S|along AH L AA NG|alone AH L OH UW N|around AH R AA UW N D|agree AH G R IY|ago AH G OH UW|afraid AH F R EH IY D|apology AH P AA L AH D ZH IY|approve AH P R UW V|arrive AH R AA IY V|avoid AH V OH IY D|adjust AH D ZH AH S T
because B IH K AO Z|behind B IH H AA IY N D|between B IH T W IY N|begun B IH G AH N|begin B IH G IH N|breath B R EH TH|breakfast B R EH K F AH S T|break B R EH IY K|great G R EH IY T|through TH R UW|enough IH N AH F|tough T AH F|laugh L AA F|half H AA F|halves H AA V Z|calm K AA M|watch W AA T SH|want W AA N T|wasnt W AH Z AH N T|isnt IH Z AH N T|didnt D IH D AH N T|doesnt D AH Z AH N T
view V Y UW|interview IH N T ER V Y UW|few F Y UW|use Y UW Z|used Y UW Z D|usual Y UW ZH UW AH L|queue K Y UW|music M Y UW Z IH K|beautiful B Y UW T IH F UH L|furious F Y UW R IY AH S|sure SH AO R|move M UW V|prove P R UW V|improve IH M P R UW V|lose L UW Z|whole H OH UW L|loophole L UW P H OH UW L|table T EH IY B AH L|able EH IY B AH L|touch T AH T SH|double D AH B AH L|trouble T R AH B AH L|country K AH N T R IY|company K AH M P AH N IY|colour K AH L ER|money M AH N IY|month M AH N TH
word W ER D|work W ER K|world W ER L D|worse W ER S|worst W ER S T|worth W ER TH|worry W AH R IY|early ER L IY|earn ER N|heard H ER D|heart H AA R T|hearts H AA R T S|learn L ER N|search S ER T SH|rehearse R IH H ER S|rehearsal R IH H ER S AH L|weather W EH DH ER|wear W EH R|bear B EH R|dead D EH D|head H EH D|headline H EH D L AA IY N|headset H EH D S EH T|ready R EH D IY|steady S T EH D IY|instead IH N S T EH D|red R EH D|cent S EH N T|meant M EH N T|friend F R EH N D|eye AA IY|goes G OH UW Z
solo S OH UW L OH UW|moment M OH UW M AH N T|notice N OH UW T IH S|total T OH UW T AH L|programme P R OH UW G R AE M|professional P R AH F EH SH AH N AH L|problem P R AA B L AH M|promise P R AA M IH S|trophy T R OH UW F IY|podium P OH UW D IY AH M|cocoa K OH UW K OH UW|radio R EH IY D IY OH UW|stereo S T EH R IY OH UW|video V IH D IY OH UW|studio S T Y UW D IY OH UW|robot R OH UW B AA T|broadcast B R AO D K AE S T
final F AA IY N AH L|finally F AA IY N AH L IY|finale F IH N AA L IY|legal L IY G AH L|personal P ER S AH N AH L|several S EH V R AH L|title T AA IY T AH L|quiet K W AA IY AH T|science S AA IY AH N S|myself M AA IY S EH L F|sideways S AA IY D W EH IY Z|sidecar S AA IY D K AA R|classified K L AE S IH F AA IY D|horizon H AH R AA IY Z AH N|pilot P AA IY L AH T|private P R AA IY V AH T|inquiry IH N K W AA IY R IY|silence S AA IY L AH N S|silent S AA IY L AH N T|vinyl V AA IY N AH L|driver D R AA IY V ER|rival R AA IY V AH L|tyre T AA IY ER|tie T AA IY
engine EH N D ZH IH N|change T SH EH IY N D ZH|strange S T R EH IY N D ZH|danger D EH IY N D ZH ER|gorgeous G AO R D ZH AH S|gently D ZH EH N T L IY|magic M AE D ZH IH K|gadget G AE D ZH IH T|guitar G IH T AA R|guess G EH S|angle AE NG G AH L|single S IH NG G AH L|finger F IH NG G ER|longer L AA NG G ER|orchestra AO R K IH S T R AH|chorus K AO R AH S|chord K AO R D|schedule SH EH D Y UW L|machine M AH SH IY N|chicane SH IH K EH IY N|echo EH K OH UW|excellent EH K S AH L AH N T|exact IH G Z AE K T|scene S IY N|scenery S IY N ER IY|receipt R IH S IY T
favourite F EH IY V R IH T|lady L EH IY D IY|later L EH IY T ER|label L EH IY B AH L|laser L EH IY Z ER|paper P EH IY P ER|taste T EH IY S T|taken T EH IY K AH N|steward S T Y UW ER D|record R EH K AO R D|barrier B AE R IY ER|carry K AE R IY|careful K EH R F UH L|carefully K EH R F UH L IY|parent P EH R AH N T|area EH R IY AH|aerial EH R IY AH L|encore AA NG K AO R|bouquet B UW K EH IY|prix P R IY|suit S UW T|tour T AO R|chair T SH EH R|air EH R|mirror M IH R ER|neutral N Y UW T R AH L|neon N IY AA N|meter M IY T ER|rhythm R IH DH AH M|purpose P ER P AH S|welcome W EH L K AH M|lovely L AH V L IY|television T EH L IH V IH ZH AH N|spotlight S P AA T L AA IY T|sunglasses S AH N G L AA S IH Z|island AA IY L AH N D|sign S AA IY N|mountain M AA UW N T IH N|fountain F AA UW N T IH N|certain S ER T AH N|village V IH L IH D ZH|minute M IH N IH T|sugar SH UH G ER|sewer S UW ER|physics F IH Z IH K S|decibel D EH S IH B EH L
ever EH V ER|never N EH V ER|however H AA UW EH V ER|hes H IY Z|going G OH UW IH NG|doing D UW IH NG|call K AO L|fall F AO L|wall W AO L|small S M AO L|ball B AO L|hall H AO L|try T R AA IY|cry K R AA IY|dry D R AA IY|fly F L AA IY|die D AA IY|bye B AA IY|goodbye G UH D B AA IY|shoe SH UW|shoulder SH OH UW L D ER|water W AO T ER|close K L OH UW Z|allow AH L AA UW|fourth F AO R TH|key K IY|keytar K IY T AA R|volcano V AA L K EH IY N OH UW|cheque T SH EH K|different D IH F R AH N T|wow W AA UW|cover K AH V ER|comfort K AH M F ER T|group G R UW P|nowhere N OH UW W EH R|elsewhere EH L S W EH R|rulebook R UW L B UH K
decide D IH S AA IY D|excite IH K S AA IY T|spoken S P OH UW K AH N|patience P EH IY SH AH N S|service S ER V IH S|practice P R AE K T IH S|minor M AA IY N ER|item AA IY T AH M|cable K EH IY B AH L|waste W EH IY S T|shiny SH AA IY N IY|style S T AA IY L|iron AA IY ER N|believe B IH L IY V|lawyer L AO Y ER|present P R EH Z AH N T|photograph F OH UW T AH G R AA F|statement S T EH IY T M AH N T|typeface T AA IY P F EH IY S|racetrack R EH IY S T R AE K|headphone H EH D F OH UW N|sequin S IY K W IH N|triangle T R AA IY AE NG G AH L|apologise AH P AA L AH D ZH AA IY Z|business B IH Z N AH S|genuine D ZH EH N Y UW IH N|genuinely D ZH EH N Y UW IH N L IY|weapon W EH P AH N|biscuit B IH S K IH T|applause AH P L AO Z|cello T SH EH L OH UW|pretty P R IH T IY|listen L IH S AH N|hiss H IH S|b B IY|p P IY|t T IY|s EH S
race R EH IY S|misfire M IH S F AA IY ER|hologram H AA L AH G R AE M|lumigram L UW M IH G R AE M|zinger Z IH NG ER|boardwalk B AO R D W AO K|galleria G AE L ER IY AH|payola P EH IY OH UW L AH|bandmate B AE N D M EH IY T|backstage B AE K S T EH IY D ZH|backlot B AE K L AA T|showtime SH OH UW T AA IY M
synthia S IH N TH IY AH|rex R EH K S|glim G L IH M|kit K IH T|azure AE ZH ER|shay SH EH IY|rev R EH V|razz R AE Z|moxie M AA K S IY|squall S K W AO L|cortina K AO R T IY N AH|ruckus R AH K AH S|velour V AH L UW R|fugue F Y UW G|derek D EH R IH K|jess D ZH EH S`
    .split(/[|\n]/)
    .map((entry) => {
      const cut = entry.indexOf(' ');
      return [entry.slice(0, cut), entry.slice(cut + 1)];
    }),
);

/**
 * Letters to sounds, the longest first; `$` is the end of a word, `^` its beginning, and `~` is for after the first vowel, where they get careless.
 * Good enough for somebody made of light.
 */
const RULES: readonly (readonly [string, string])[] = ([
  ['^kn', 'N'], ['^wr', 'R'], ['^wh', 'W'], ['^y', 'Y'], ['^x', 'Z'], ['^sch', 'S K'], ['^rh', 'R'],
  ['ought', 'AO T'], ['ation', 'EH IY SH AH N'], ['tion', 'SH AH N'], ['ssion', 'SH AH N'], ['sion', 'ZH AH N'], ['cial', 'SH AH L'], ['tial', 'SH AH L'], ['cious', 'SH AH S'], ['ture', 'CH ER'], ['eigh', 'EH IY'], ['igh', 'AA IY'], ['ough', 'OH UW'], ['augh', 'AO'], ['tch', 'CH'], ['dge', 'JH'],
  ['~ment', 'M AH N T'], ['~ious', 'IY AH S'], ['ous$', 'AH S'], ['~age$', 'IH JH'], ['~able$', 'AH B AH L'], ['~ful', 'F UH L'], ['~est$', 'IH S T'], ['~al$', 'AH L'], ['~ally$', 'AH L IY'], ['~en$', 'AH N'], ['~on$', 'AH N'], ['~an$', 'AH N'], ['~et$', 'IH T'], ['~or$', 'ER'], ['~ard$', 'ER D'], ['~our$', 'ER'],
  ['ows$', 'OH UW Z'], ['owing', 'OH UW IH NG'], ['owed$', 'OH UW D'], ['ing', 'IH NG'], ['~ged$', 'JH D'], ['~ness$', 'N AH S'], ['~less$', 'L AH S'], ['~ely$', 'L IY'], ['~ward', 'W ER D'], ['view', 'V Y UW'], ['where$', 'W EH R'], ['~ted$', 'T IH D'], ['~ded$', 'D IH D'], ['~ed$', 'D'], ['les$', 'AH L Z'], ['le$', 'AH L'], ['~ces$', 'S IH Z'], ['~ses$', 'Z IH Z'], ['~shes$', 'SH IH Z'], ['~ches$', 'CH IH Z'], ['~es$', 'Z'],
  ['air', 'EH R'], ['are$', 'EH R'], ['ear', 'IY R'], ['ere$', 'IY R'], ['ire$', 'AA IY ER'], ['ired$', 'AA IY ER D'], ['iring', 'AA IY R IH NG'], ['ore', 'AO R'], ['oor', 'AO R'], ['oar', 'AO R'], ['our', 'AW R'], ['eer', 'IY R'],
  ['old', 'OH UW L D'], ['olk', 'OH UW K'], ['oll$', 'OH UW L'], ['ind$', 'AA IY N D'], ['ign$', 'AA IY N'], ['ild$', 'AA IY L D'], ['ook', 'UH K'], ['alf', 'AA F'], ['ange', 'EH IY N JH'], ['nger$', 'NG G ER'],
  ['ee', 'IY'], ['ea', 'IY'], ['oo', 'UW'], ['ou', 'AW'], ['ow$', 'OH UW'], ['own', 'AW N'], ['ow', 'AW'], ['oa', 'OH UW'], ['ai', 'EH IY'], ['ay', 'EH IY'], ['ei', 'IY'], ['~ey$', 'IY'], ['ey', 'EH IY'], ['ie', 'IY'], ['oi', 'OH IY'], ['oy', 'OH IY'], ['au', 'AO'], ['aw', 'AO'], ['ue', 'UW'], ['ew', 'UW'], ['ui', 'UW'],
  ['arr', 'AE R'], ['ar', 'AA R'], ['err', 'EH R'], ['er', 'ER'], ['ir', 'ER'], ['urr', 'AH R'], ['ur', 'ER'], ['orr', 'AA R'], ['wor', 'W ER'], ['or', 'AO R'], ['all$', 'AO L'], ['alk', 'AO K'],
  ['ther', 'DH ER'], ['th', 'TH'], ['sh', 'SH'], ['ch', 'CH'], ['ph', 'F'], ['ng', 'NG'], ['nk', 'NG K'], ['ck', 'K'], ['qu', 'K W'], ['gh', ''], ['cce', 'K S EH'], ['cci', 'K S IH'], ['sce', 'S EH'], ['sci', 'S AA IY'], ['ce$', 'S'], ['ce', 'S EH'], ['ci', 'S IH'], ['cy', 'S IY'], ['ge$', 'JH'], ['gy$', 'JH IY'], ['mb$', 'M'],
  ['~e$', ''], ['e$', 'IY'], ['~y$', 'IY'], ['y$', 'AA IY'], ['o$', 'OH UW'], ['i$', 'IY'], ['a$', 'AH'], ['ss$', 'S'], ['~us$', 'AH S'], ['~is$', 'IH S'], ['s$', 'Z'],
  ['a', 'AE'], ['e', 'EH'], ['i', 'IH'], ['o', 'AA'], ['u', 'AH'], ['y', 'IH'],
  ['b', 'B'], ['c', 'K'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'JH'], ['k', 'K'], ['l', 'L'], ['m', 'M'], ['n', 'N'], ['p', 'P'], ['q', 'K'], ['r', 'R'], ['s', 'S'], ['t', 'T'], ['v', 'V'], ['w', 'W'], ['x', 'K S'], ['z', 'Z'],
] as const);
/** Two sounds that go for one. */
const DOUBLE: Readonly<Record<string, readonly Sound[]>> = { CH: ['T', 'SH'], JH: ['D', 'ZH'], AW: ['AA', 'UW'] };
const LONG: Readonly<Record<string, string>> = { a: 'EH IY', e: 'IY', i: 'AA IY', o: 'OH UW', u: 'UW', y: 'AA IY' };
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const sounds = (text: string): Sound[] => text.split(' ').filter(Boolean).flatMap((s) => DOUBLE[s] ?? [s as Sound]);
const isVowel = (s: Sound) => 'vowel' in PHONEMES[s];
const HISSES = /^(S|Z|SH|ZH)$/;
const VOICELESS = /^(P|T|K|F|S|SH|TH)$/;

/** What an s or an ed sounds like after this. */
const plural = (after: Sound): Sound[] => (HISSES.test(after) ? ['IH', 'Z'] : VOICELESS.test(after) ? ['S'] : ['Z']);
const past = (after: Sound): Sound[] => (after === 'T' || after === 'D' ? ['IH', 'D'] : VOICELESS.test(after) ? ['T'] : ['D']);

const ENDINGS: readonly (readonly [string, (after: Sound) => Sound[]])[] = [
  ['s', plural], ['es', plural], ['ed', past], ['d', past], ['ing', () => ['IH', 'NG']], ['ly', () => ['L', 'IY']], ['er', () => ['ER']], ['est', () => ['IH', 'S', 'T']], ['self', () => ['S', 'EH', 'L', 'F']], ['selves', () => ['S', 'EH', 'L', 'V', 'Z']],
];

/** A word that is in `WORDS` but for its ending. */
function ended(word: string): Sound[] | null {
  for (const [letters, as] of ENDINGS) {
    if (!word.endsWith(letters)) continue;
    const stem = word.slice(0, -letters.length);
    const known = WORDS.get(stem) ?? (/^[ei]/.test(letters) ? WORDS.get(`${stem}e`) : undefined) ?? WORDS.get(stem.replace(/i$/, 'y'));
    // Not "as" for more than one "a".
    if (!known || stem.length < 3) continue;
    const said = sounds(known);
    const more = as(said[said.length - 1]);
    return [...said, ...more.slice(said.at(-1) === more[0] ? 1 : 0)];
  }
  return null;
}

/** How a word is said, near enough. Never empty for one that has a letter or a digit in it. */
export function say(word: string): Sound[] {
  const plain = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/\d/.test(plain)) return [...plain].flatMap((c) => say(/\d/.test(c) ? DIGITS[Number(c)] : c));
  const known = WORDS.get(plain);
  if (known) return sounds(known);
  const nearly = ended(plain);
  if (nearly) return nearly;
  const said: Sound[] = [];
  for (let i = 0; i < plain.length; ) {
    const rest = plain.slice(i);
    // The same letter twice is one sound.
    if (i > 0 && plain[i] === plain[i - 1] && !'aeiou'.includes(plain[i])) {
      i++;
      continue;
    }
    const begun = said.some(isVowel);
    // An e that is not said makes the vowel before it a long one, and so does the ending that has taken its place, in a short word.
    const magic = /^([aiouy])[bcdfgklmnpstvz]e(s|d|r|rs|ly)?$|^e[bcdfgklmnpstvz]e(s|d)?$/.exec(rest) ?? (begun ? null : /^([aio])[bcdgklmnptvz]ing(s|ly)?$/.exec(rest));
    if (magic && !/[aeio]$|[^q]u$/.test(plain.slice(0, i))) {
      said.push(...sounds(LONG[magic[1] ?? 'e']));
      i++;
      continue;
    }
    // "Raise", but "house".
    if (/^s(e|ed|er|ing)$/.test(rest) && /[aiouy]$/.test(plain.slice(0, i)) && !plain.slice(0, i).endsWith('ou')) {
      said.push('Z');
      i++;
      continue;
    }
    const [letters, as] = RULES.find(([pattern]) => {
      if (pattern.startsWith('^')) return i === 0 && rest.startsWith(pattern.slice(1));
      if (pattern.startsWith('~') && !begun) return false;
      const plainly = pattern.replace('~', '');
      return plainly.endsWith('$') ? rest === plainly.slice(0, -1) && (i > 0 || plainly.length > 2) : rest.startsWith(plainly);
    }) ?? [rest[0], ''];
    const last = said.at(-1);
    // An s and an ed take after what they follow, and there is one syllable in "smile" but two in "title".
    said.push(...(last && isVowel(last) && letters === 'le$' ? (['L'] as const) : last && as === 'Z' ? plural(last) : last && letters === '~ed$' ? past(last) : sounds(as)));
    i += letters.replace(/[$^~]/g, '').length;
  }
  return said.length > 0 || plain === '' ? said : ['AH'];
}
