import { type Song, STEPS_PER_BAR } from '../audio/song';
import type { Chart, Gate, Hold, StageDef } from './types';

export const BEATS_PER_BAR = 4;
const STEPS_PER_BEAT = STEPS_PER_BAR / BEATS_PER_BAR;
/** Beats after a bend to get over it. */
const RECOVERY = 2;

/** Seconds it takes to see that the next gate is somewhere else, and to go one lane over. */
const REACT = 0.1;
const LANE_CHANGE = 0.2;

/** How many lanes over the next gate can be, this many seconds after the last. */
export const reach = (seconds: number): number => Math.max(0, Math.floor((seconds - REACT) / LANE_CHANGE));

/** 0..1, the same for the same numbers. */
function luck(seed: number, n: number): number {
  let t = (seed * 0x6d2b79f5 + n * 0x9e3779b1) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The tune on a beat, if it moves there. */
const melody = (song: Song, beat: number) => song.notesAt(beat * STEPS_PER_BEAT).find((n) => n.voice === 'lead')?.midi;

/** How much a beat stands out in the song. */
function accent(song: Song, beat: number): number {
  const notes = song.notesAt(beat * STEPS_PER_BEAT);
  const loud = notes.filter((n) => n.voice === 'kick' || n.voice === 'snare').reduce((most, n) => Math.max(most, n.velocity), 0);
  return loud + (notes.some((n) => n.voice === 'lead') ? 1 : 0) + (beat % BEATS_PER_BAR === 0 ? 0.5 : 0);
}

/**
 * Lays a stage out along its song. Gates are on the beats of each bar that stand out the most, and go left and right as the
 * tune goes down and up, as far as there is time to get to them. The same song and seed always make the same chart.
 */
export function makeChart(def: StageDef, song: Song): Chart {
  const secondsPerBeat = 60 / song.bpm;
  const edge = (def.lanes - 1) / 2;
  const gates: Gate[] = [];
  const holds: Hold[] = [];
  let free = 0;
  let pitch: number | null = null;

  const laneFor = (beat: number): number => {
    const last = gates.at(-1);
    const from = last && last.beat >= free ? last : { beat: free - RECOVERY, lane: 0 };
    const most = reach((beat - from.beat) * secondsPerBeat);
    const tune = melody(song, beat);
    const rise = tune !== undefined && pitch !== null ? tune - pitch : 0;
    pitch = tune ?? pitch;
    const chance = luck(def.seed, beat);
    let step = Math.sign(rise) * (Math.abs(rise) > 4 ? 2 : 1);
    // Never three in a row in the same place.
    const before = gates.at(-2);
    if (step === 0 && (chance < 0.6 || before?.lane === from.lane)) step = chance < 0.3 ? -1 : 1;
    step = Math.max(-most, Math.min(most, step));
    // From the edge there is only one way to go.
    if (Math.abs(from.lane + step) > edge) step = -step;
    return Math.max(-edge, Math.min(edge, from.lane + step));
  };

  for (const { name, bar, bars } of song.sections) {
    const part = def.parts[name];
    if (!part) throw new Error(`${def.id} has nothing for "${name}" of ${song.title}`);
    const bend = bars - (part.hold ?? 0);
    for (let i = part.rest ?? 0; i < bend; i++) {
      const beats = Array.from({ length: BEATS_PER_BAR }, (_, k) => (bar + i) * BEATS_PER_BAR + k).filter((b) => b >= free);
      const worth = new Map(beats.map((b) => [b, accent(song, b) + luck(def.seed + 1, b) * 0.4]));
      const chosen = beats.sort((a, b) => worth.get(b)! - worth.get(a)!).slice(0, part.gates);
      for (const beat of chosen.sort((a, b) => a - b)) gates.push({ beat, lane: laneFor(beat) });
    }
    if (part.hold) {
      const [from, to] = [(bar + bend) * BEATS_PER_BAR, (bar + bars) * BEATS_PER_BAR];
      holds.push({ from, to, side: holds.length % 2 === def.seed % 2 ? 1 : -1 });
      free = to + RECOVERY;
    }
  }
  const drop = song.sections.find((s) => s.name === def.drop);
  if (!drop) throw new Error(`${song.title} has no "${def.drop}" to drop into`);
  return { lanes: def.lanes, secondsPerBeat, beats: song.steps / STEPS_PER_BEAT, drop: drop.bar * BEATS_PER_BAR, gates, holds };
}
