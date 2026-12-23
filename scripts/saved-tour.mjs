const IDS = ['glim', 'kit', 'azure', 'shay', 'rev', 'razz', 'moxie', 'squall', 'cortina'];
/** Who has to be unlocked, and joins the tour after its first leg. */
export const LOCKED = ['ruckus', 'velour', 'fugue'];
/** A tour finished once before, which is what it takes. */
export const TOURED = [{ driver: 'glim', difficulty: 'headliner', place: 4 }];

/** Where the player comes in, stop by stop. */
const PLACES = [3, 1, 2, 1, 4, 2, 1, 2, 1, 3, 1, 1];

/**
 * The save of a tour with `stops` behind it, or with `cut` one that ended in the third, for the screens. A bonus stage after the last
 * of them is done as well, or with `bonusDue` it comes next. `places` are where the player comes in.
 */
export function savedTour(stops, driver = 'glim', { places = PLACES, history = LOCKED.includes(driver) ? TOURED : [], bonusDue = false } = {}) {
  const cut = stops === 'cut';
  const results = Array.from({ length: cut ? 3 : Number(stops) }, (_, i) => {
    // From the second leg on there are three too many, who sit out in turn.
    const all = i < 4 ? IDS : [...IDS.slice(i), ...LOCKED, ...IDS.slice(0, i)];
    const others = all.filter((id) => id !== driver).slice(0, 8);
    const order = [...others.slice(i % 3), ...others.slice(0, i % 3)].sort((a, b) => ((others.indexOf(a) * 5 + i * 2) % 8) - ((others.indexOf(b) * 5 + i * 2) % 8));
    order.splice(places[i] - 1, 0, driver);
    return { outcome: 'finish', order, fastest: i % 2 ? driver : order[0] };
  });
  if (cut) results[2] = { ...results[2], outcome: 'timeUp', fastest: null };
  const bonuses = [4, 8].filter((n) => (bonusDue ? results.length > n : results.length >= n)).map((n) => ({ stage: `video-${n / 4}`, points: 0, encores: 0, grade: null }));
  return { current: { tour: 'glamour-prix', driver, difficulty: 'headliner', seed: 0, encores: cut ? 0 : 2, results, bonuses, cut }, history, begun: history.length + 1 };
}
