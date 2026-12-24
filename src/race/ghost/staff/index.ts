import { trackId } from '../../../track/variants';
import { fromCode, toCode } from '../ghost';

/** From the first there is to beat to the last. `rookie` is for somebody new, `staff` for a good player, and `ace` comes out once `staff` has been beaten. */
export const TIERS = ['rookie', 'staff', 'ace'] as const;
export type Tier = (typeof TIERS)[number];

/** By track id: a code for each of `TIERS`. Made by `pnpm ghosts`, but for those of the night. */
export type StaffGhosts = Readonly<Record<string, readonly [string, string, string]>>;

/** A night race is the standard one with the lights off, so its ghosts are the same and not sent twice. */
export function withNights(venue: string, ghosts: StaffGhosts): StaffGhosts {
  const [day, night] = [trackId(venue, 'standard'), trackId(venue, 'night')];
  const after = (code: string) => toCode({ ...fromCode(code)!, track: night });
  const [rookie, staff, ace] = ghosts[day];
  return { ...ghosts, [night]: [after(rookie), after(staff), after(ace)] };
}

/** Each venue's are a file of their own in the build. */
const FILES: Readonly<Record<string, () => Promise<{ GHOSTS: StaffGhosts }>>> = {
  'neon-boardwalk': () => import('./neon-boardwalk'),
  'galleria-loop': () => import('./galleria-loop'),
  'laser-peak': () => import('./laser-peak'),
  'backlot-boulevard': () => import('./backlot-boulevard'),
};

export const STAFFED = Object.keys(FILES);

export async function fetchStaff(venue: string): Promise<StaffGhosts> {
  const file = await FILES[venue]?.();
  return file ? withNights(venue, file.GHOSTS) : {};
}
