import type { Track } from '../../track/types';
import { layoutOf } from '../records';
import type { LiveryId } from '../roster';
import { type Frame, packFrames, unpackFrames } from './tape';
import { packTrail, type Trail, trailLength, unpackTrail } from './trail';

/**
 * Which way of driving a tape is for: the same frames only make the same race as long as nothing about cars, rivals, tricks or tracks has
 * changed. Raise it when something has (`ghost.test.ts` notices), and record the staff's again with `pnpm ghosts`. Whatever is
 * from another version goes by its trail.
 */
export const SIM_VERSION = 1;

/** Whether a race was driven in a manual, and with help (`core/assist.ts`). What a time is marked with. */
export interface RunMarks {
  manual: boolean;
  helped: boolean;
}

/** One race, from GO to the flag or until the clock ran out: how it was driven, and where that led. Times are in steps from GO. */
export interface GhostRun extends RunMarks {
  /** The `SIM_VERSION` it was recorded in. */
  sim: number;
  driver: string;
  livery: LiveryId;
  /** `TrackDef.id`, and what the road was like then. */
  track: string;
  layout: string;
  /** Against the usual rivals, who have to be there again for the same race to come of it. */
  field: boolean;
  /** The luck in its dirty tricks; null without any. */
  tricks: number | null;
  finished: boolean;
  /** When it got to each checkpoint and to the line, in order. */
  gates: readonly number[];
  steps: number;
  frames: Uint8Array;
  trail: Uint8Array;
}

export const makeRun = (about: Omit<GhostRun, 'sim' | 'layout' | 'track' | 'steps' | 'frames' | 'trail'>, track: Track, frames: readonly Frame[], trail: Trail): GhostRun => ({
  ...about,
  sim: SIM_VERSION,
  track: track.def.id,
  layout: layoutOf(track),
  steps: frames.length,
  frames: packFrames(frames),
  trail: packTrail(trail),
});

export const framesOf = ({ frames, steps }: GhostRun): Frame[] => unpackFrames(frames, steps);
export const trailOf = ({ trail, steps }: GhostRun): Trail => unpackTrail(trail, trailLength(steps));

/** Seconds, for what is in steps. */
export const secondsOf = (steps: number): number => steps / 60;

/** Steps that each lap took. */
export function lapsOf({ gates }: Pick<GhostRun, 'gates'>, track: Track): number[] {
  const each = track.def.checkpoints.length + 1;
  const lines = gates.filter((_, i) => i % each === each - 1);
  return lines.map((at, i) => at - (lines[i - 1] ?? 0));
}

const PREFIX = 'RR1-';
/** Twenty minutes. Nobody's clock lasts that long. */
const MOST_STEPS = 72_000;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const checksum = (bytes: Uint8Array): number => (bytes.reduce((crc, b) => TABLE[(crc ^ b) & 255] ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

/** A run as text, to keep or to send to somebody. */
export function toCode(run: GhostRun): string {
  const { sim, driver, livery, track, layout, manual, helped, field, tricks, finished, gates, steps, frames, trail } = run;
  const flags = [manual, helped, field, finished].reduce((sum, on, i) => sum + (on ? 1 << i : 0), 0);
  const about = new TextEncoder().encode(JSON.stringify([sim, driver, livery, track, layout, flags, tricks, steps, frames.length, ...gates.map((g, i) => g - (gates[i - 1] ?? 0))]));
  const bytes = new Uint8Array(4 + 2 + about.length + frames.length + trail.length);
  const view = new DataView(bytes.buffer);
  view.setUint16(4, about.length);
  bytes.set(about, 6);
  bytes.set(frames, 6 + about.length);
  bytes.set(trail, 6 + about.length + frames.length);
  view.setUint32(0, checksum(bytes.subarray(4)));
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return PREFIX + btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const isCount = (v: unknown, most = MOST_STEPS): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most;

/** Null for anything but what `toCode` made, to the last letter. White space, which mail and chat put in, is no matter. */
export function fromCode(code: string): GhostRun | null {
  const text = code.replace(/\s+/g, '');
  if (!text.startsWith(PREFIX)) return null;
  try {
    const binary = atob(text.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    if (view.getUint32(0) !== checksum(bytes.subarray(4))) return null;
    const from = 6 + view.getUint16(4);
    const [sim, driver, livery, track, layout, flags, tricks, steps, size, ...between] = JSON.parse(new TextDecoder().decode(bytes.subarray(6, from)));
    const known = [driver, livery, track, layout].every((v) => typeof v === 'string');
    if (!known || !isCount(sim) || !isCount(flags, 15) || !(tricks === null || Number.isInteger(tricks))) return null;
    if (!isCount(steps) || steps === 0 || !isCount(size, bytes.length - from) || !between.every((g: unknown) => isCount(g))) return null;
    let at = 0;
    const gates = between.map((g: number) => (at += g));
    if (at > steps) return null;
    const [manual, helped, field, finished] = [1, 2, 4, 8].map((bit) => (flags & bit) > 0);
    return { sim, driver, livery, track, layout, manual, helped, field, tricks, finished, gates, steps, frames: bytes.slice(from, from + size), trail: bytes.slice(from + size) };
  } catch {
    return null;
  }
}
