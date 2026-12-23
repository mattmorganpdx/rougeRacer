import { GHOST_LINES } from './lines-ghost';
import { TOUR_LINES } from './lines-tour';
import { VIDEO_LINES } from './lines-video';
import { TRICK_LINES } from './tricks';

/**
 * What there is to say about the bands and who is in the race, about each venue, and on tour. The longer half of the bank, and a race can do without it, so
 * it is a file of its own in the build: see `loadLines`.
 */
export { BAND_LINES } from './lines-bands';
export { EXTRA_LINES } from './lines-extra';
export { CLASSIC_LINES, ZINGERS_THERE } from './lines-field';
export { PRESENCE_LINES } from './lines-presence';
export { ANYWHERE, VENUE_LINES } from './venues';

/** Whole categories, which `LINES` is without until then. */
export const LATER = { ...TOUR_LINES, ...VIDEO_LINES, ...TRICK_LINES, ...GHOST_LINES };
