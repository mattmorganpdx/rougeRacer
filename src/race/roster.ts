import type { DriverDef } from './drivers/define';
import { LUMIGRAMS } from './drivers/lumigrams';
import { MISFIRES } from './drivers/misfires';

export type { Band, CarBody, CarColors, CarDef, DriverDef, Livery, LiveryId } from './drivers/define';

/** Cars in a race, the player's included. */
export const FIELD_SIZE = 9;

/**
 * Everyone, band by band with its singer first: the order to show them in, and the order of preference for a place in the
 * field when there are more of them than that. For the grid, see `rivalsOf`. A livery's body has to be as easy to tell
 * from each rival's as the house liveries are from each other.
 */
export const ROSTER: readonly DriverDef[] = [...LUMIGRAMS, ...MISFIRES];

export const findDriver = (id: string | null | undefined): DriverDef | undefined => ROSTER.find((d) => d.id === id);

/** Who races against `id`, in grid order from pole: the first eight of the others. */
export function rivalsOf(id: string, roster: readonly DriverDef[] = ROSTER): DriverDef[] {
  return roster
    .filter((d) => d.id !== id)
    .slice(0, FIELD_SIZE - 1)
    .sort((a, b) => a.grid - b.grid);
}
