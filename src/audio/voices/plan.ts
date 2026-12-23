import type { McLine, McSpeaker } from '../../mc/types';
import type { Key } from '../song';
import { PHONEMES, type Phoneme, say } from './phonemes';

/** Seconds a line leaves at the end of its time, so that the last sound has died away when the next one begins. */
export const TAIL = 0.14;
/** Seconds one of them takes to stop when the other cuts in, and until that one is heard. */
export const CUT = 0.05;

/** One sound of a line, with everything there is to know to make it. */
export interface Spoken {
  /** Seconds from the start of the line. */
  at: number;
  seconds: number;
  phoneme: Phoneme;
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
  /** Seconds between two words, and after a comma and a full stop. */
  gap: number;
  comma: number;
  stop: number;
}
const MANNER: Readonly<Record<McSpeaker, Manner>> = {
  rex: { pitch: 118, pace: 0.95, gap: 0.025, comma: 0.08, stop: 0.13 },
  // Unhurried.
  synthia: { pitch: 220, pace: 1.1, gap: 0.035, comma: 0.1, stop: 0.16 },
};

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
  /** In capitals, and more than a letter long. */
  shouted: boolean;
  /** What ends with it, if anything. */
  end: '' | ',' | '.' | '!' | '?';
}

/** Lips together, for whatever Rex does not bother with. */
const SHUT: Phoneme = { f: [240, 760, 2100], voice: 0.12, breath: 0, hiss: 1500, seconds: 0.045 };

/** Rex goes at a word with his mouth half full: the vowels are there and what hums between them, and everything else is a flap of the lips. */
const babble = (sounds: readonly Phoneme[]): Phoneme[] => sounds.map((p) => (p.vowel || p.voice > 0.5 ? p : SHUT)).filter((p, i, all) => p !== SHUT || (all[i - 1] !== SHUT && i < all.length - 1));

/** Whether the captions shout: a word in capitals, unless it is a name that is written so. */
const isLoud = (word: string) => word.length > 1 && /[A-Z]/.test(word) && word === word.toUpperCase();

export function wordsOf(text: string): Word[] {
  return text.split(/[\s-]+/).flatMap((raw) => {
    const sounds = say(raw).map((s): Phoneme => PHONEMES[s]);
    if (sounds.length === 0) return [];
    const mark = /[,;:.!?]+["')]*$/.exec(raw)?.[0] ?? '';
    const end = mark.includes('?') ? '?' : mark.includes('!') ? '!' : mark.includes('.') ? '.' : mark ? ',' : '';
    return [{ sounds, shouted: isLoud(raw.replace(/[^A-Za-z]/g, '')), end }];
  });
}

/** Steps up the scale for each syllable of a line, falling home at the end of a sentence. */
function tune(random: () => number, syllable: number, left: number): number {
  if (left === 0) return 0;
  if (left === 1) return 1;
  return [2, 3, 2, 4, 1, 3][(syllable + Math.floor(random() * 2)) % 6];
}

/**
 * A line of one of the MCs as sounds, for as long as its caption has the floor and never longer. SYNTHIA says it, each syllable on a note that goes with
 * the song. Rex means it: what comes out has the syllables, the stress and the ups and downs of what he says, and the vowels, and hardly a word.
 */
export function planLine({ who, text }: McLine, seconds: number, key: Key = { tonic: 'D', mode: 'minor' }): Spoken[] {
  const words = wordsOf(text);
  const manner = MANNER[who];
  const random = dice(text);
  const spoken: Spoken[] = [];
  const home = homeOf(key);
  const scale = SCALE[key.mode];
  const note = (step: number) => up(home, scale[step % scale.length] + 12 * Math.floor(step / scale.length));
  const isMiddle = (sounds: readonly Phoneme[], i: number) => sounds[i].vowel === true && sounds[i - 1]?.vowel !== true;

  let at = 0;
  let syllable = 0;
  let pitch = who === 'rex' ? manner.pitch : note(2);
  words.forEach((word, w) => {
    // Up to the end of the sentence, for where its tune is going.
    const ends = words.findIndex((other, i) => i >= w && other.end !== '' && other.end !== ',');
    const last = words[ends < 0 ? words.length - 1 : ends];
    const after = words.slice(w + 1, (ends < 0 ? words.length - 1 : ends) + 1).reduce((sum, o) => sum + o.sounds.filter((_, i) => isMiddle(o.sounds, i)).length, 0);
    const own = word.sounds.filter((_, i) => isMiddle(word.sounds, i)).length;
    const sounds = who === 'rex' ? babble(word.sounds) : word.sounds;
    let nth = 0;
    const loud = who === 'synthia' ? 0.85 : word.shouted ? 1 : 0.62 + 0.12 * random();
    sounds.forEach((phoneme, i) => {
      let from = pitch;
      let to = pitch;
      if (isMiddle(sounds, i)) {
        const left = after + Math.max(0, own - 1 - nth);
        nth++;
        if (who === 'synthia') from = to = note(last.end === '?' && left === 0 ? 3 : tune(random, syllable, left));
        else {
          // Somewhere else for every syllable, higher when he shouts, up at the end of a question and down off the top of an exclamation.
          const lift = (word.shouted ? 6 : 0) + (nth === 1 ? 2 : -1) + Math.floor(random() * 5) - 2;
          from = up(manner.pitch, lift);
          to = up(from, last.end === '?' && left <= 1 ? 7 : left === 0 ? (last.end === '!' ? -7 : -4) : random() < 0.5 ? 2 : -2);
        }
        syllable++;
      } else if (sounds[i - 1]?.vowel && phoneme.vowel) from = to = pitch;
      pitch = to;
      const long = phoneme.seconds * manner.pace * (word.shouted && phoneme.vowel ? 1.35 : 1) * (word.end !== '' && i === sounds.length - 1 && phoneme.vowel ? 1.3 : 1);
      spoken.push({ at, seconds: long, phoneme, from, to, loud });
      at += long;
    });
    at += word.end === '' ? manner.gap : word.end === ',' ? manner.comma : manner.stop;
  });

  const said = spoken.at(-1);
  if (!said) return [];
  // They talk as fast as they have to.
  const squeeze = Math.min(1, Math.max(0, seconds - TAIL) / (said.at + said.seconds));
  return spoken.map((s) => ({ ...s, at: s.at * squeeze, seconds: s.seconds * squeeze }));
}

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

  /** Silence. Returns whether anybody was talking. */
  clear(now: number): boolean {
    const busy = this.last !== null && this.last.until > now;
    if (busy) this.last!.until = now + CUT;
    return busy;
  }
}
