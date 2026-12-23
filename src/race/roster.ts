import type { Band, DriverDef } from './drivers/define';
import { LUMIGRAMS } from './drivers/lumigrams';
import { MISFIRES } from './drivers/misfires';
import { ZINGERS } from './drivers/zingers';

export type { Band, CarBody, CarColors, CarDef, DriverDef, Livery, LiveryId } from './drivers/define';

/** Cars in a race, the player's included. */
export const FIELD_SIZE = 9;

/**
 * Everyone, band by band with its singer first: the order to show them in. For who races and the grid, see `rivalsOf`. A livery's body has to be as easy to tell
 * from each rival's as the house liveries are from each other.
 */
export const ROSTER: readonly DriverDef[] = [...LUMIGRAMS, ...MISFIRES, ...ZINGERS];

export const findDriver = (id: string | null | undefined): DriverDef | undefined => ROSTER.find((d) => d.id === id);

/** Who races against `id` out of these, in order of preference, in grid order from pole: the first eight of the others. */
export const firstOf = (id: string, field: readonly DriverDef[]): DriverDef[] =>
  field
    .filter((d) => d.id !== id)
    .slice(0, FIELD_SIZE - 1)
    .sort((a, b) => a.grid - b.grid);

/** Only in a race when one of them is the player, unless a tour asks for them. */
const GUESTS: Band = 'zingers';

/**
 * Who races against `id` in Free Race, in grid order from pole: their own band, then as many of each other band as there
 * is room for, singers first. For the Lumigrams and the Misfires, that is each other.
 */
export function rivalsOf(id: string, roster: readonly DriverDef[] = ROSTER): DriverDef[] {
  const mine = roster.find((d) => d.id === id)?.band;
  const turn = (d: DriverDef) => (d.band === mine ? 0 : d.band === GUESTS ? 100 : 1 + roster.filter((o) => o.band === d.band).indexOf(d));
  return firstOf(id, [...roster].sort((a, b) => turn(a) - turn(b)));
}
