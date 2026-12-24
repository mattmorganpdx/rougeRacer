import type { McLine, McSpeaker } from '../../mc/types';
import type { Key } from '../song';
import { type Formants, PHONEMES, type Phoneme, say } from './phonemes';

/** Seconds a line leaves at the end of its time, so that the last sound has died away when the next one begins. */
export const TAIL = 0.14;
/** The most a line is ever hurried, for a caption that turns out to have less time than it takes. */
export const HURRY = 1.1;
/** Seconds one of them takes to stop when the other cuts in, and until that one is heard. */
export const CUT = 0.05;

/** One sound of a line, with everything there is to know to make it. */
export interface Spoken {
  /** Seconds from the start of the line. */
  at: number;
  seconds: number;
  phoneme: Phoneme;
  /** Where the mouth goes for it here, between these neighbours. */
  f: Formants;
  /** Hz, where the breath is. */
  hiss: number;
  /** 0..1, how much breath comes through the mouth. */
  air: number;
  /** Hz where it begins and where it ends. */
  from: number;
  to: number;
  /** 0..1 */
  loud: number;
}

interface Manner {
  /** Hz. */
  pitch: number;
  /** Of the time a sound takes at an easy pace. */
  pace: number;
  /** Letters a second at the most, whatever the words: speech is 12 to 15. */
  most: number;
  /** Seconds between two words, and after a comma and a full stop. */
  gap: number;
  comma: number;
  stop: number;
}
const MANNER: Readonly<Record<McSpeaker, Manner>> = {
  rex: { pitch: 118, pace: 1, most: 13, gap: 0.03, comma: 0.13, stop: 0.22 },
  // Unhurried.
  synthia: { pitch: 180, pace: 1.08, most: 12, gap: 0.035, comma: 0.15, stop: 0.26 },
};
/** How much longer the vowel is that a word leans on, one in capitals, and the last before a pause. */
const LONGER = { stressed: 1.15, shouted: 1.3, last: 1.3 };
/** Seconds of what a long vowel ends in, as in "go" or "my": it belongs to the one before it. */
const OFFGLIDE = 0.075;

const SEMITONES: Readonly<Record<string, number>> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** Steps of a scale that go with anything that is being played. */
const SCALE = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] } as const;

const up = (hz: number, semitones: number) => hz * 2 ** (semitones / 12);

/** The tonic nearest to where SYNTHIA talks. */
export function homeOf(key: Key, near = MANNER.synthia.pitch): number {
  const c = 261.6256;
  const home = up(c, SEMITONES[key.tonic] ?? 0);
  return home * 2 ** Math.round(Math.log2(near / home));
}

/** The same for the same words every time, and different for others. */
function dice(text: string): () => number {
  let state = [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}

interface Word {
  sounds: Phoneme[];
  /** Which of its syllables it leans on, from 0; -1 for none. */
  stress: number;
  /** In capitals, and more than a letter long. */
  shouted: boolean;
  /** What ends with it, if anything. */
  end: '' | ',' | '.' | '!' | '?';
}

/** Words that are only there to hold the others together, and are not leant on. */
const SMALL = new Set('a an the of to in on at is it as be am are was were and or but for from by my your his her its our their you he she we they that this with than so do does has have had will would can could if not'.split(' '));
/** Beginnings of a word that leave the weight to what comes next. */
const LIGHT = /^(a[bcdfglmnprst]?[^aeiou]|be|de|re|ex|en|un|dis|mis|im|in|pro|per|com|con|sur|sup|to)[a-z]{3}/;

/** Whether the captions shout: a word in capitals, unless it is a name that is written so. */
const isLoud = (word: string) => word.length > 1 && /[A-Z]/.test(word) && word === word.toUpperCase();

const isMiddle = (sounds: readonly Phoneme[], i: number) => sounds[i].vowel === true && sounds[i - 1]?.vowel !== true;
const isOffglide = (sounds: readonly Phoneme[], i: number) => sounds[i - 1]?.vowel === true && (sounds[i] === PHONEMES.IY || sounds[i] === PHONEMES.UW);
const isBack = (p: Phoneme | undefined) => p === PHONEMES.K || p === PHONEMES.G;

/** A mouth does not wait for its turn: an h is already the vowel after it, and a k is made wherever that vowel is. */
function shape(sounds: readonly Phoneme[], i: number): Pick<Spoken, 'f' | 'hiss' | 'air'> {
  const { f, hiss, air } = sounds[i];
  const next = sounds[i + 1];
  if (sounds[i] === PHONEMES.H && next) return { f: next.f, hiss, air };
  // In "stage" there is no breath after the t.
  const less = sounds[i - 1] === PHONEMES.S && sounds[i].stop ? air * 0.3 : air;
  if (!isBack(sounds[i]) || !next) return { f, hiss, air: less };
  const at = Math.min(2300, Math.max(1100, next.f[1] * 1.08));
  return { f: [f[0], at, Math.max(at + 250, 2250)], hiss: at * 1.1, air: less };
}

export function wordsOf(text: string): Word[] {
  return text.split(/[\s-]+/).flatMap((raw) => {
    const sounds = say(raw).map((s): Phoneme => PHONEMES[s]);
    if (sounds.length === 0) return [];
    const mark = /[,;:.!?]+["')]*$/.exec(raw)?.[0] ?? '';
    const end = mark.includes('?') ? '?' : mark.includes('!') ? '!' : mark.includes('.') ? '.' : mark ? ',' : '';
    const plain = raw.toLowerCase().replace(/[^a-z]/g, '');
    const syllables = sounds.filter((_, i) => isMiddle(sounds, i)).length;
    return [{ sounds, stress: SMALL.has(plain) ? -1 : syllables > 1 && LIGHT.test(plain) ? 1 : 0, shouted: isLoud(raw.replace(/[^A-Za-z]/g, '')), end }];
  });
}

/** Steps up the scale for each syllable of a line, falling home at the end of a sentence. */
function tune(random: () => number, syllable: number, left: number): number {
  if (left === 0) return 0;
  if (left === 1) return 1;
  return [1, 2, 1, 3, 1, 2][(syllable + Math.floor(random() * 2)) % 6];
}

/**
 * A line of one of the MCs as sounds, at the pace of somebody who wants to be understood. With less time than that takes they hurry, but never by more
 * than `HURRY`: sooner than that they leave out the last sentences, down to the first, which is said whatever happens. SYNTHIA has each syllable on a note that goes with the song; Rex goes up and down as it takes him.
 */
export function planLine({ who, text }: McLine, seconds = Infinity, key: Key = { tonic: 'D', mode: 'minor' }): Spoken[] {
  const words = wordsOf(text);
  const manner = MANNER[who];
  const random = dice(text);
  const spoken: Spoken[] = [];
  /** How many of them there are up to the end of each sentence. */
  const sentences: number[] = [];
  const home = homeOf(key);
  const scale = SCALE[key.mode];
  const note = (step: number) => up(home, scale[step % scale.length] + 12 * Math.floor(step / scale.length));

  let at = 0;
  let syllable = 0;
  let pitch = who === 'rex' ? manner.pitch : note(2);
  words.forEach((word, w) => {
    // Up to the end of the sentence, for where its tune is going.
    const ends = words.findIndex((other, i) => i >= w && other.end !== '' && other.end !== ',');
    const last = words[ends < 0 ? words.length - 1 : ends];
    const after = words.slice(w + 1, (ends < 0 ? words.length - 1 : ends) + 1).reduce((sum, o) => sum + o.sounds.filter((_, i) => isMiddle(o.sounds, i)).length, 0);
    const { sounds } = word;
    const own = sounds.filter((_, i) => isMiddle(sounds, i)).length;
    let nth = -1;
    const level = who === 'synthia' ? 0.85 : word.shouted ? 1 : 0.66 + 0.1 * random();
    sounds.forEach((phoneme, i) => {
      let from = pitch;
      let to = pitch;
      if (isMiddle(sounds, i)) {
        nth++;
        const left = after + own - 1 - nth;
        if (who === 'synthia') from = to = note(last.end === '?' && left === 0 ? 3 : tune(random, syllable, left));
        else {
          // Somewhere else for every syllable, higher when he shouts, up at the end of a question and down off the top of an exclamation.
          const lift = (word.shouted ? 6 : 0) + (nth === word.stress ? 2 : -1) + Math.floor(random() * 5) - 2;
          from = up(manner.pitch, lift);
          to = up(from, last.end === '?' && left <= 1 ? 7 : left === 0 ? (last.end === '!' ? -7 : -4) : random() < 0.5 ? 2 : -2);
        }
        syllable++;
      }
      pitch = to;
      const leant = nth === word.stress;
      let long = (isOffglide(sounds, i) ? OFFGLIDE : phoneme.seconds) * manner.pace;
      if (phoneme.vowel) long *= (word.shouted ? LONGER.shouted : leant ? LONGER.stressed : 1) * (word.end !== '' && nth === own - 1 ? LONGER.last : 1);
      spoken.push({ at, seconds: long, phoneme, ...shape(sounds, i), from, to, loud: level * (word.stress < 0 || (phoneme.vowel && !leant) ? 0.85 : 1) });
      at += long;
    });
    if (word.end !== '' && word.end !== ',') sentences.push(spoken.length);
    at += word.end === '' ? manner.gap : word.end === ',' ? manner.comma : manner.stop;
  });

  // A line of short sounds and few pauses would run away with them.
  const easy = Math.max(1, text.length / manner.most / endOf(spoken));
  const room = Math.max(0.01, seconds - TAIL) / easy;
  const fits = [...sentences, spoken.length].filter((n) => endOf(spoken.slice(0, n)) <= room * HURRY);
  const said = spoken.slice(0, fits.at(-1) ?? sentences[0]);
  const pace = easy / Math.min(HURRY, Math.max(1, endOf(said) / room));
  return said.map((s) => ({ ...s, at: s.at * pace, seconds: s.seconds * pace }));
}

/** Seconds until the last sound of a line is over. */
export function endOf(line: readonly Spoken[]): number {
  const last = line.at(-1);
  return last ? last.at + last.seconds : 0;
}

/** Seconds a line needs to be said without hurrying, and to die away. */
export const speakingTime = (line: McLine): number => endOf(planLine(line)) + TAIL;

/** When something is said, on the clock of the sound card. */
export interface Turn {
  who: McSpeaker;
  at: number;
  until: number;
}

/** Sees to it that only one of them talks at a time: whoever is told to while the other still is comes in just after they have been cut off. */
export class Floor {
  private last: Turn | null = null;

  /** `cut` is when to silence whoever was talking, if anybody was. */
  take(now: number, who: McSpeaker, seconds: number): Turn & { cut: number | null } {
    const busy = this.last !== null && this.last.until > now;
    if (busy) this.last!.until = now + CUT;
    const at = Math.max(now, this.last?.until ?? now);
    // The caption has not waited.
    this.last = { who, at, until: Math.max(at, now + seconds) };
    return { ...this.last, cut: busy ? now : null };
  }

  /** Whoever has it is not done before this. */
  hold(until: number): void {
    if (this.last) this.last.until = Math.max(this.last.until, until);
  }

  /** Silence. Returns whether anybody was talking. */
  clear(now: number): boolean {
    const busy = this.last !== null && this.last.until > now;
    if (busy) this.last!.until = now + CUT;
    return busy;
  }
}
