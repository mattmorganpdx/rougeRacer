import type { BonusResult, Grade, Judgement } from './types';

/** What a gate is worth, of 1. */
export const WORTH: Readonly<Record<Judgement, number>> = { perfect: 1, good: 0.6, miss: 0 };

/** The accuracy each takes: for an S, no more than two slips in a whole song. Turning up is enough for a C. */
const TAKES: readonly [Grade, number][] = [['S', 0.97], ['A', 0.8], ['B', 0.55], ['C', 0]];
const REWARD: Readonly<Record<Grade, Pick<BonusResult, 'points' | 'encores'>>> = {
  S: { points: 3, encores: 1 },
  A: { points: 2, encores: 0 },
  B: { points: 1, encores: 0 },
  C: { points: 0, encores: 0 },
};

export const gradeOf = (accuracy: number): Grade => TAKES.find(([, least]) => accuracy >= least - 1e-9)![0];

/** An encore only comes of a first take. */
export const rewardFor = (stage: string, grade: Grade, retake = false): BonusResult => ({ stage, grade, ...REWARD[grade], ...(retake && { encores: 0 }) });
