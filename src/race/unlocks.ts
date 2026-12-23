/** What the player can do in a race they take the flag in. */
export type RaceFeat = 'finish' | 'win';

/** What unlocks can depend on. A tour is finished by getting to the end of it, wherever in the standings, and won by topping them there. */
export type Feat = RaceFeat | 'tourFinish' | 'tourWin';

/** A `livery` takes the feat from the driver whose it is; a `driver` takes it from anybody. */
export type UnlockKind = 'livery' | 'driver';

export interface UnlockRule {
  kind: UnlockKind;
  /** `LiveryId` or `DriverDef.id`. */
  id: string;
  feat: Feat;
}

/** Everything that has to be earned. What is not in here is there from the start. */
export const UNLOCKS: readonly UnlockRule[] = [
  { kind: 'livery', id: 'tour', feat: 'finish' },
  { kind: 'livery', id: 'encore', feat: 'win' },
  { kind: 'livery', id: 'gold', feat: 'tourWin' },
  { kind: 'driver', id: 'ruckus', feat: 'tourFinish' },
  { kind: 'driver', id: 'velour', feat: 'tourFinish' },
  { kind: 'driver', id: 'fugue', feat: 'tourFinish' },
];

/** The feat it takes, or null if it is there from the start. */
export const featFor = (kind: UnlockKind, id: string, rules: readonly UnlockRule[] = UNLOCKS): Feat | null =>
  rules.find((r) => r.kind === kind && r.id === id)?.feat ?? null;

/** Whether somebody who has done all this has it. */
export function isEarned(kind: UnlockKind, id: string, done: readonly Feat[], rules: readonly UnlockRule[] = UNLOCKS): boolean {
  const feat = featFor(kind, id, rules);
  return feat === null || done.includes(feat);
}
