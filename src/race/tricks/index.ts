import { coneSpill } from './cone-spill';
import type { TrickDef } from './types';

export { TrickDirector } from './director';
export * from './types';

/** Every trick there is, by id. The id is also its `Hazard.kind`, for its looks (`render/tricks`) and its lines (`mc/tricks`). */
export const TRICKS = {
  'cone-spill': coneSpill,
} satisfies Record<string, TrickDef>;

export type TrickId = keyof typeof TRICKS;
