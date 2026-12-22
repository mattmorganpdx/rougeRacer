import { EventBus, type GameEvents } from '../core/events';
import { STEP } from '../core/loop';
import { Commentary, type CommentaryOptions } from './commentary';
import type { McCaption } from './types';

export type TimedEvent = { [K in keyof GameEvents]: { t: number; type: K; payload: GameEvents[K] } }[keyof GameEvents];

export interface SpokenLine extends McCaption {
  /** When it began. */
  t: number;
  /** Something more urgent took the floor before it was over. */
  cut: boolean;
}

/** Everything the MCs say over a list of events, for reading the pacing. Runs on for `tail` seconds after the last. */
export function transcribe(events: readonly TimedEvent[], options?: CommentaryOptions, tail = 12): SpokenLine[] {
  const bus = new EventBus();
  const mc = new Commentary(bus, options);
  const spoken: SpokenLine[] = [];
  let t = events[0]?.t ?? 0;
  mc.onCaption((caption) => {
    const before = spoken.at(-1);
    if (before && t - before.t < before.duration - 2 * STEP) before.cut = true;
    if (caption) spoken.push({ ...caption, t, cut: false });
  });
  const end = (events.at(-1)?.t ?? 0) + tail;
  for (let i = 0; t <= end; t += STEP) {
    for (; i < events.length && events[i].t <= t; i++) bus.emit(events[i].type, events[i].payload as never);
    mc.update(STEP);
  }
  return spoken;
}
