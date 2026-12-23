import { bouquet } from './bouquet';
import { coneSpill } from './cone-spill';
import { feedback } from './feedback';
import { inquiry } from './inquiry';
import { loophole } from './loophole';
import { slick } from './slick';
import { spotlight } from './spotlight';
import { synthiaEncore } from './synthia-encore';
import type { TrickDef } from './types';

export { TrickDirector } from './director';
export { gadgetOf } from './gadget';
export * from './types';

/** Every trick there is, by id. The id is also its `Hazard.kind`, for its looks (`render/tricks`) and its lines (`mc/tricks`). */
export const TRICKS = {
  'cone-spill': coneSpill,
  spotlight,
  loophole,
  slick,
  feedback,
  inquiry,
  'synthia-encore': synthiaEncore,
  bouquet,
} satisfies Record<string, TrickDef>;

export type TrickId = keyof typeof TRICKS;
