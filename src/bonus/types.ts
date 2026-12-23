import type { CarInput } from '../car/types';
import type { Racer } from '../race/racers';
import type { Track } from '../track/types';

/** Best first. */
export const GRADES = ['S', 'A', 'B', 'C'] as const;
export type Grade = (typeof GRADES)[number];

/** What a bonus stage was worth to the tour it was part of. Kept in the save. */
export interface BonusResult {
  /** `StopDef.bonus` of the stop it followed. */
  stage: string;
  /** For the player, on top of those from the races. */
  points: number;
  /** Given back. */
  encores: number;
  /** For display; null if it was not played. */
  grade: string | null;
}

export type Judgement = 'perfect' | 'good' | 'miss';

/** A Music Video, as data. The road and what is on it are worked out from the song. */
export interface StageDef {
  id: string;
  /** Of the song too. Here because the title lists the stages before their songs have been fetched. */
  title: string;
  /** In `audio/songs/videos.ts`. */
  song: string;
  lanes: 3 | 5;
  /** For what the song leaves open. */
  seed: number;
  /** By the name of the section of the song. */
  parts: Readonly<Record<string, PartDef>>;
  /** Name of the section that everything has been leading up to. */
  drop: string;
}

export interface PartDef {
  /** Gates to the bar, on as many of its four beats. */
  gates: 1 | 2 | 3 | 4;
  /** Bars at the start with nothing in them. */
  rest?: number;
  /** Bars at the end that are one long bend to drift through. */
  hold?: number;
}

/** Something to drive through, on a beat of the song. */
export interface Gate {
  /** From the start of the song. */
  beat: number;
  /** 0 is the middle one, negative to the left. */
  lane: number;
}

/** A long bend, to hold a drift through. */
export interface Hold {
  from: number;
  /** In beats, like `from`. */
  to: number;
  /** 1 bends right, -1 left. */
  side: 1 | -1;
}

/** Everything there is to do in a stage, in order. */
export interface Chart {
  lanes: 3 | 5;
  secondsPerBeat: number;
  /** Length of the song. */
  beats: number;
  /** Where the big section begins. */
  drop: number;
  gates: readonly Gate[];
  holds: readonly Hold[];
}

/** The road of a stage: a `Track` that is not a lap, so what is before its start and after its end is out of sight. */
export interface Ribbon extends Track {
  chart: Chart;
  /** Metres between the middles of two lanes. */
  laneWidth: number;
  /** Where the car is `beat` beats into the song. */
  sAt(beat: number): number;
}

/** How it is going. */
export interface StageScore {
  /** Judged so far, by result. A drift counts once. */
  perfect: number;
  good: number;
  miss: number;
  /** In a row, right now and at best. */
  combo: number;
  bestCombo: number;
  /** 0..1 of what there was to get so far. */
  accuracy: number;
  /** 0..1, how far off the next Showtime is. */
  charge: number;
}

/**
 * A bonus stage being played: pure simulation, stepped by `Game` for as long as the phase is `bonus`. Its clock is that of
 * the song: it runs by itself, and `follow` keeps it in step with one that is being heard.
 */
export interface BonusStage {
  readonly id: string;
  readonly def: StageDef;
  /** Begun before on the same tour: there is no encore to be had any more. */
  readonly retake: boolean;
  readonly track: Ribbon;
  /** The player's car, in their livery, for whatever draws cars. */
  readonly racer: Racer;
  /** Seconds into the song; negative while the stage is being set. Runs on after the end. */
  readonly time: number;
  /** The same in beats. */
  readonly beat: number;
  /** By index into the chart; null until it has been judged. */
  readonly gates: readonly (Judgement | null)[];
  readonly holds: readonly (Judgement | null)[];
  /** Whether a drift is being held in a bend that asks for one. */
  readonly holding: boolean;
  readonly score: Readonly<StageScore>;
  /** 0..`LAYERS`, how much of the band is playing. */
  readonly layers: number;
  /** Null until the song is over. The car rolls to a stop behind the grade. */
  readonly result: BonusResult | null;
  update(dt: number, input: CarInput): void;
  /** What can be heard right now is this many seconds into the song. Ignored if that is too far off to catch up with. */
  follow(heard: number): void;
}

/** Instruments that good driving adds to the ones that are always there. */
export const LAYERS = 5;

/** Seconds the song and the stage can be apart before whoever plays the song has to start it again from where the stage is. */
export const RESYNC = 0.25;
