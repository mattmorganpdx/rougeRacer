/** By track id: codes of the first ghost to beat there, and of the one that comes after it. Made by `pnpm ghosts`. */
export type StaffGhosts = Readonly<Record<string, readonly [string, string]>>;

/** Each venue's are a file of their own in the build. */
const FILES: Readonly<Record<string, () => Promise<{ GHOSTS: StaffGhosts }>>> = {
  'neon-boardwalk': () => import('./neon-boardwalk'),
  'galleria-loop': () => import('./galleria-loop'),
  'laser-peak': () => import('./laser-peak'),
  'backlot-boulevard': () => import('./backlot-boulevard'),
};

export const STAFFED = Object.keys(FILES);

export const fetchStaff = async (venue: string): Promise<StaffGhosts> => (await FILES[venue]?.())?.GHOSTS ?? {};
