/**
 * Seconds after the race at which the `n`th livery earned in it (from 0) is shown and heard. Late enough for the fanfare
 * and the bells of a record, which every first finish is.
 */
export const unlockMoment = (n: number): number => 2.4 + n * 0.7;
