import type { CarInput } from '../../car/types';
import { type Coder, Decoder, Encoder, odds, SIGNED, signed, whole } from './coder';
import { LOCK, onGrid, PEDAL, ramped, WAYS } from './tidy';

const BUTTONS = 4;

/** Every frame of a race, exactly as the car was given them. */
export type Frame = Readonly<CarInput>;

/** How the wheel got to where it is: by a key, one of `WAYS`; by hand, on the grid; or somewhere that is neither, to the last bit. */
const BY_HAND = WAYS.length;
const RAW = BY_HAND + 1;

interface Written {
  how: number;
  steer: number;
  throttle: number;
  brake: number;
  buttons: number;
}

const buttonsOf = ({ showtime, trick, shift = 0 }: Frame) => (showtime ? 1 : 0) | (trick ? 2 : 0) | (shift > 0 ? 4 : shift < 0 ? 8 : 0);

function raw(c: Coder, value: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const even = odds(256);
  for (let i = 0; i < 8; i++) view.setUint8(i, whole(c, even, 8, view.getUint8(i)));
  return view.getFloat64(0);
}

/** One format for both ways: writes `frames`, or reads `count` of them. */
function run(c: Coder, count: number, frames: readonly Frame[]): Frame[] {
  /** By how long it has been since anything changed, and whether the wheel is on keys. */
  const still = odds(2 * 16);
  const [how, where] = [odds(RAW * 8), odds(2 * SIGNED)];
  const pedals = { throttle: { moved: odds(2), by: odds(SIGNED), raw: odds(1) }, brake: { moved: odds(2), by: odds(SIGNED), raw: odds(1) } };
  const [pressed, buttons] = [odds(2), odds(2 ** BUTTONS)];

  const read: Frame[] = [];
  let before: Written = { how: 0, steer: 0, throttle: 0, brake: 0, buttons: 0 };
  /** Steps since the last change, and how far the wheel went by hand the last time. */
  let quiet = 0;
  let last = 0;

  for (let i = 0; i < count; i++) {
    const f = frames[i];
    const expected = before.how < BY_HAND ? ramped(before.steer, WAYS[before.how]) : before.steer;
    const same = f && f.steer === expected && f.throttle === before.throttle && f.brake === before.brake && buttonsOf(f) === before.buttons;
    const mood = Math.min(15, Math.floor(Math.log2(quiet + 1) * 2)) + (before.how < BY_HAND ? 0 : 16);
    if (c.bit(still, mood, same ? 0 : 1) === 0) {
      quiet++;
      before = { ...before, steer: expected };
    } else {
      quiet = 0;
      let way = 0;
      if (f) {
        const at = f.steer === expected ? before.how : WAYS.findIndex((w) => f.steer === ramped(before.steer, w));
        way = at >= 0 ? at : f.steer === onGrid(f.steer, LOCK) ? BY_HAND : RAW;
      }
      way = whole(c, how.subarray(before.how * 8), 3, way);
      let steer = expected;
      if (way < BY_HAND) steer = ramped(before.steer, WAYS[way]);
      else if (way === BY_HAND) {
        // Hands go on the way they were going.
        const from = Math.round(before.steer * LOCK);
        const by = signed(c, where.subarray(Math.abs(last) > 2 ? SIGNED : 0), f ? Math.round(f.steer * LOCK) - from : 0);
        last = by;
        steer = (from + by) / LOCK + 0;
      } else steer = raw(c, f?.steer ?? 0);

      const pedal = (name: 'throttle' | 'brake'): number => {
        const { moved, by, raw: odd } = pedals[name];
        const was = before[name];
        if (c.bit(moved, 0, f && f[name] !== was ? 1 : 0) === 0) return was;
        if (c.bit(odd, 0, f && f[name] !== onGrid(f[name], PEDAL) ? 1 : 0)) return raw(c, f?.[name] ?? 0);
        const from = Math.round(was * PEDAL);
        return (from + signed(c, by, f ? Math.round(f[name] * PEDAL) - from : 0)) / PEDAL + 0;
      };
      const throttle = pedal('throttle');
      const brake = pedal('brake');
      const now = f ? buttonsOf(f) : 0;
      const changed = c.bit(pressed, before.buttons ? 1 : 0, now !== before.buttons ? 1 : 0);
      before = { how: Math.min(way, RAW - 1), steer, throttle, brake, buttons: changed ? whole(c, buttons, BUTTONS, now) : before.buttons };
    }
    if (!c.writing) read.push(frameOf(before));
  }
  return read;
}

function frameOf({ steer, throttle, brake, buttons }: Written): Frame {
  return { steer, throttle, brake, showtime: (buttons & 1) > 0, trick: (buttons & 2) > 0, shift: buttons & 4 ? 1 : buttons & 8 ? -1 : 0 };
}

export function packFrames(frames: readonly Frame[]): Uint8Array {
  const encoder = new Encoder();
  run(encoder, frames.length, frames);
  return encoder.finish();
}

/** Always `count` of them. From anything but what `packFrames` made of as many, they are junk. */
export const unpackFrames = (bytes: Uint8Array, count: number): Frame[] => run(new Decoder(bytes), count, []);
