/**
 * Takes `--venue <id>` and `--variant standard|reverse|night|extended` out of a command line, for the tools that work on
 * one track. By default the first venue on the tour, and the standard variant.
 */
export function venueArgs(argv = process.argv.slice(2)) {
  const args = [...argv];
  const take = (name) => {
    const at = args.indexOf(name);
    return at < 0 ? undefined : args.splice(at, 2)[1];
  };
  const venue = take('--venue');
  const variant = take('--variant') ?? 'standard';
  /** `tracks` is the module `src/track/tracks/index.ts`. */
  const trackFrom = (tracks) => tracks.venueTrack(venue ?? tracks.venues[0].id, variant);
  return { args, venue, variant, trackFrom };
}
