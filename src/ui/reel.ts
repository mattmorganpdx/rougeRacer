import type { Exchange } from '../mc/story';

const CHARS_PER_SECOND = 48;
/** Seconds between the end of a line and the start of the answer. */
const BEAT = 0.4;

/** A string of exchanges being told: one at a time, each line typed out after the one before it. No DOM. */
export class Reel {
  /** Index of the exchange that is up. */
  at = 0;
  private time = 0;

  constructor(readonly exchanges: readonly Exchange[]) {}

  /** Null once it is over. */
  get exchange(): Exchange | null {
    return this.exchanges[this.at] ?? null;
  }

  update(dt: number): void {
    this.time += dt;
  }

  /** On to the next exchange, wherever the typing has got to. */
  next(): void {
    this.at++;
    this.time = 0;
  }

  skip(): void {
    this.at = this.exchanges.length;
  }

  /** Characters to show of each line of this exchange; null before its turn. */
  get typed(): (number | null)[] {
    let start = 0;
    return (this.exchange?.lines ?? []).map(({ text }) => {
      const since = this.time - start;
      start += text.length / CHARS_PER_SECOND + BEAT;
      return since < 0 ? null : Math.min(text.length, Math.floor(since * CHARS_PER_SECOND));
    });
  }
}
