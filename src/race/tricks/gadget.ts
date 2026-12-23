import type { DriverDef } from '../roster';
import type { TrickDef } from './types';

/** Which of these a driver has on a button as the player: their own, or their band's answer to those of others. Not everybody has one. */
export function gadgetOf<Id extends string>({ id, band }: Pick<DriverDef, 'id' | 'band'>, tricks: Readonly<Record<Id, TrickDef>>): Id | null {
  const theirs = ({ owner, answers }: TrickDef) => ('driver' in owner ? owner.driver === id : answers === true && 'band' in owner && owner.band === band);
  return (Object.keys(tricks) as Id[]).find((k) => theirs(tricks[k])) ?? null;
}
