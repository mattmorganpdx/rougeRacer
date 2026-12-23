import type { Song } from '../audio/song';
import { type RawPoint, trackThrough } from '../track/build';
import type { TrackDef } from '../track/types';
import type { Chart, Ribbon, StageDef } from './types';

/** Metres of road to a beat. */
export const BEAT_LENGTH = 20;
/** Metres before the first beat, some of which the car covers while the stage is being set, and after the last. */
const RUN_IN = 260;
const RUN_OUT = 620;
const SPACING = 2;
const LANE_WIDTH = { 3: 3.4, 5: 2.7 };
const SHOULDER = 1.2;

/** Radians a bend turns by for each beat of it, and how far it leans over. */
const BEND = { turn: 0.1, bank: 0.17 };
/** Metres above the water; the road climbs towards the drop and falls away at it. */
const HEIGHT = { usual: 15, climb: 17 };

/** 0 at both ends of `from..to` and 1 in between, with this much of it at each end to get there. */
function swell(from: number, to: number, ease: number, at: number): number {
  const t = Math.max(0, Math.min(1, Math.min(at - from, to - at) / ease));
  return t * t * (3 - 2 * t);
}

/** The road for a chart: nearly straight, but for its bends. */
export function makeRibbon(def: StageDef, song: Song, chart: Chart): Ribbon {
  const { lanes, beats, holds, drop } = chart;
  const laneWidth = LANE_WIDTH[lanes];
  const width = lanes * laneWidth + 2 * SHOULDER;
  const count = Math.round((RUN_IN + beats * BEAT_LENGTH + RUN_OUT) / SPACING);
  const height = (beat: number) =>
    HEIGHT.usual + 3 * Math.sin(beat / 7) + 2 * Math.sin(beat / 3.1 + 1) + HEIGHT.climb * swell(drop - 20, drop + 14, 16, beat);

  const points: RawPoint[] = [];
  let [x, z, heading] = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const beat = (i * SPACING - RUN_IN) / BEAT_LENGTH;
    const y = height(beat);
    const hold = holds.find((h) => beat > h.from - 1 && beat < h.to + 1);
    const bend = hold ? hold.side * swell(hold.from - 1, hold.to + 1, 3, beat) : 0;
    points.push({ x, y, z, width, bank: bend * BEND.bank, dist: i * SPACING });
    // Right is the way the heading gets smaller.
    heading -= ((bend * BEND.turn + 0.012 * Math.sin(beat / 5)) * SPACING) / BEAT_LENGTH;
    const level = Math.sqrt(SPACING ** 2 - (height(beat + SPACING / BEAT_LENGTH) - y) ** 2);
    x += Math.sin(heading) * level;
    z += Math.cos(heading) * level;
  }
  const track: TrackDef = { id: def.id, name: song.title, theme: 'dreamscape', song: def.song, laps: 1, defaultWidth: width, nodes: [], checkpoints: [], startTime: 0, checkpointBonus: 0 };
  return { ...trackThrough(track, points, count * SPACING), chart, laneWidth, sAt: (beat) => RUN_IN + beat * BEAT_LENGTH };
}
