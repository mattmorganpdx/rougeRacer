import type { McCaption, McLine, McSpeaker } from '../../mc/types';
import type { Key } from '../song';
import { endOf, Floor, planLine, speakingTime } from './plan';
import { Throat } from './throat';

/** What the voices need of the rest of the sound: somewhere to go, and the music out of the way. */
export interface Stage {
  readonly voice: AudioNode;
  /** The key of the song that is on. */
  readonly key: Key;
  talkOver(at: number, seconds: number): void;
  talkDone(at: number): void;
}

/** Rex and SYNTHIA out loud: each caption is said while it is being read. */
export class Voices {
  private throats: Readonly<Record<McSpeaker, Throat>>;
  private floor = new Floor();

  /** Throws in a browser that has not got what it takes; then there are none. */
  constructor(ctx: BaseAudioContext, private stage: Stage) {
    this.throats = { rex: new Throat(ctx, 'rex', stage.voice), synthia: new Throat(ctx, 'synthia', stage.voice) };
  }

  /** Seconds one of them needs for a line. */
  timeFor(line: McLine): number {
    return speakingTime(line);
  }

  /** The captions have moved on to this one. */
  say(now: number, { who, text, duration }: Pick<McCaption, 'who' | 'text' | 'duration'>): void {
    const { at, until, cut } = this.floor.take(now, who, duration);
    if (cut !== null) for (const throat of Object.values(this.throats)) throat.hush(cut);
    const line = planLine({ who, text }, until - at, this.stage.key);
    if (line.length === 0) return;
    this.floor.hold(at + endOf(line));
    this.throats[who].speak(at, line);
    this.stage.talkOver(at, endOf(line));
  }

  /** Nobody says anything any more. */
  hush(now: number): void {
    if (!this.floor.clear(now)) return;
    for (const throat of Object.values(this.throats)) throat.hush(now);
    this.stage.talkDone(now);
  }
}
