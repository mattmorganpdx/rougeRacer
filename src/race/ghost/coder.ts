/** What is known about a bit before it comes: 0..1 in 1/`ONE`s, how likely it is to be a 0. Learns as it goes. */
export type Odds = Uint16Array;

const ONE = 1 << 15;
/** How fast it learns: the higher, the slower. */
const RATE = 5;
const TOP = 2 ** 24;

export const odds = (count: number): Odds => new Uint16Array(count).fill(ONE / 2);

/**
 * An adaptive binary range coder: something that goes on as it was costs next to nothing, whatever it is. `Encoder` and `Decoder`
 * have the same methods, so that one function can describe a format for both ways: `bit(o, i, value)` writes `value`, or
 * takes no notice of it and returns what was written.
 */
export interface Coder {
  readonly writing: boolean;
  bit(o: Odds, i: number, value?: number): number;
}

export class Encoder implements Coder {
  readonly writing = true;
  private low = 0;
  private range = 2 ** 32 - 1;
  private cache = 0;
  private pending = 1;
  private out: number[] = [];

  bit(o: Odds, i: number, value = 0): number {
    const bound = (this.range >>> 15) * o[i];
    if (value === 0) {
      this.range = bound;
      o[i] += (ONE - o[i]) >> RATE;
    } else {
      this.low += bound;
      this.range -= bound;
      o[i] -= o[i] >> RATE;
    }
    while (this.range < TOP) {
      this.range *= 256;
      this.shift();
    }
    return value;
  }

  finish(): Uint8Array {
    for (let i = 0; i < 5; i++) this.shift();
    // The first byte is always nothing, and what is missing at the end reads as nothing.
    let end = this.out.length;
    while (end > 1 && this.out[end - 1] === 0) end--;
    return Uint8Array.from(this.out.slice(1, end));
  }

  private shift(): void {
    if (this.low < 0xff000000 || this.low >= 2 ** 32) {
      const carry = this.low >= 2 ** 32 ? 1 : 0;
      for (let byte = this.cache; this.pending > 0; this.pending--, byte = 0xff) this.out.push((byte + carry) & 0xff);
      this.cache = Math.floor(this.low / TOP) & 0xff;
    }
    this.pending++;
    this.low = (this.low % TOP) * 256;
  }
}

/** Reads anything at all without complaint, junk included: whether it makes sense is for the caller to say. */
export class Decoder implements Coder {
  readonly writing = false;
  private code = 0;
  private range = 2 ** 32 - 1;
  private at = 0;

  constructor(private bytes: Uint8Array) {
    for (let i = 0; i < 4; i++) this.code = this.code * 256 + this.next();
  }

  bit(o: Odds, i: number): number {
    const bound = (this.range >>> 15) * o[i];
    const value = this.code < bound ? 0 : 1;
    if (value === 0) {
      this.range = bound;
      o[i] += (ONE - o[i]) >> RATE;
    } else {
      this.code -= bound;
      this.range -= bound;
      o[i] -= o[i] >> RATE;
    }
    while (this.range < TOP) {
      this.range *= 256;
      this.code = this.code * 256 + this.next();
    }
    return value;
  }

  private next(): number {
    return this.bytes[this.at++] ?? 0;
  }
}

/** A whole number from 0 up to 2^`bits`, each of its bits by the ones before it. Takes 2^`bits` odds. */
export function whole(c: Coder, o: Odds, bits: number, value = 0): number {
  let node = 1;
  for (let i = bits - 1; i >= 0; i--) node = node * 2 + c.bit(o, node, (value >> i) & 1);
  return node - 2 ** bits;
}

/** Odds for `signed`. */
export const SIGNED = 64;

/** Any whole number up to a billion either way: cheap if it is small, and cheaper if it is as small as those before it. */
export function signed(c: Coder, o: Odds, value = 0): number {
  if (c.bit(o, 0, value === 0 ? 0 : 1) === 0) return 0;
  const minus = c.bit(o, 1, value < 0 ? 1 : 0);
  const size = Math.abs(value);
  // How many bits it has, one at a time, and then those bits but for the first, which is a 1.
  let bits = 1;
  while (bits < 30 && c.bit(o, 1 + bits, size >= 2 ** bits ? 1 : 0)) bits++;
  let read = 1;
  for (let i = bits - 2; i >= 0; i--) {
    // The bigger half of it has a pattern, and the rest is noise.
    const slot = i === bits - 2 ? 31 + bits : 62;
    read = read * 2 + c.bit(o, slot, Math.floor(size / 2 ** i) & 1);
  }
  return minus ? -read : read;
}
