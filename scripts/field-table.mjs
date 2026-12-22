/** Tables of what happened to the field over many races with a bot as the player. */

const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const sum = (v) => v.reduce((a, b) => a + b, 0);

/** `runs` are `playtest` reports of one profile; `solo` maps a rival's id to their laps alone on the track. */
export function fieldTable(runs, solo) {
  const total = runs[0].field.racers.length;
  const n = runs.length;
  const places = Array.from({ length: total }, (_, i) => runs.filter((r) => r.position === i + 1).length);
  const contacts = runs.flatMap((r) => r.field.contacts);
  const withPlayer = contacts.filter((c) => c.a === runs[0].field.racers[0].id).length;
  const laps = sum(runs.map((r) => sum(r.field.racers.slice(1).map((c) => c.laps.length))));
  const rivals = runs.flatMap((r) => r.field.racers.slice(1));
  const out = [
    `  finishing P1..P${total}  ${places.join(' ')}   mean ${mean(runs.map((r) => r.position)).toFixed(1)}, won ${((100 * places[0]) / n).toFixed(0)}%, top three ${((100 * sum(places.slice(0, 3))) / n).toFixed(0)}%`,
    `  a race       ${(withPlayer / n).toFixed(1)} contacts with the player, ${((contacts.length - withPlayer) / n).toFixed(1)} between rivals, ${mean(runs.map((r) => r.field.leadChanges)).toFixed(1)} lead changes`,
    `  rivals       ${sum(rivals.map((c) => c.hits.length))} wall hits in ${laps} laps, ${rivals.filter((c) => c.stuck > 3).length} stuck over 3 s (longest slow spell ${Math.max(...rivals.map((c) => c.stuck)).toFixed(1)} s)`,
    '  rival     solo lap  race lap  mean place  gap at flag  drifts  showtimes  wall hits',
  ];
  const order = (r) => [...r.field.racers].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity)).map((c) => c.id);
  const orders = runs.map(order);
  const rows = runs[0].field.racers.slice(1).map(({ id }) => {
    const mine = runs.map((r) => r.field.racers.find((c) => c.id === id));
    const gap = runs.map((r, i) => mine[i].finishTime - r.total);
    return { id, mine, place: mean(orders.map((o) => o.indexOf(id) + 1)), gap: mean(gap) };
  });
  for (const { id, mine, place, gap } of rows.sort((a, b) => a.place - b.place)) {
    const per = (f) => (sum(mine.map(f)) / n).toFixed(1);
    out.push(
      `  ${id.padEnd(8)} ${mean(solo.get(id)).toFixed(2).padStart(8)} ${mean(mine.flatMap((c) => c.laps)).toFixed(2).padStart(9)} ${place.toFixed(1).padStart(11)} ${((gap > 0 ? '+' : '') + gap.toFixed(1)).padStart(12)} ${per((c) => c.drifts).padStart(7)} ${per((c) => c.showtimes).padStart(10)} ${per((c) => c.hits.length).padStart(10)}`,
    );
  }
  return out.join('\n');
}
