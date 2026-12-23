import type { GhostKind, GhostOutcome } from '../core/ghosts';
import type { DriverDef } from '../race/roster';

type Named = Pick<DriverDef, 'id' | 'name'>;

/** Short, for where there is little room. */
export const KIND_NAMES: Readonly<Record<GhostKind, string>> = { staff: 'STAFF', ace: 'STAFF ACE', race: 'MY BEST', lap: 'MY BEST LAP', shared: 'SENT TO ME' };

/** Whose it is. */
export const ghostName = (kind: GhostKind, driver: string, roster: readonly Named[]): string =>
  kind === 'shared' ? `FROM ${roster.find((d) => d.id === driver)?.name ?? driver}`.toUpperCase() : KIND_NAMES[kind];

/** 0.84 AHEAD OF THE STAFF GHOST */
export function ghostVerdict({ kind, driver, seconds }: GhostOutcome, roster: readonly Named[]): string {
  const whose = { staff: 'THE STAFF GHOST', ace: 'THE STAFF ACE', race: 'YOUR BEST', lap: 'YOUR BEST LAP', shared: `THE GHOST OF ${roster.find((d) => d.id === driver)?.name.toUpperCase()}` }[kind];
  if (Math.abs(seconds) < 0.005) return `LEVEL WITH ${whose}`;
  return `${Math.abs(seconds).toFixed(2)} ${seconds < 0 ? 'AHEAD OF' : 'BEHIND'} ${whose}`;
}
