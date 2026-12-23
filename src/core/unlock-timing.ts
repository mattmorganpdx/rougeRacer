/**
 * Seconds after the race at which the `n`th livery earned in it (from 0) is shown and heard. Late enough for the fanfare
 * and the bells of a record, which every first finish is.
 */
export const unlockMoment = (n: number): number => 2.4 + n * 0.7;

/** Seconds later than that at the end of a tour, where the fanfare has a run-up. */
export const TOUR_RUN_UP = 1.4;
