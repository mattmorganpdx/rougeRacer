// Review a track layout without running the game: `pnpm map [track-id] [out.svg]`
// Prints an ASCII map, stats, the corner list and any validation problems; also writes an SVG if a path is given.
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const COLS = 110;
const MARGIN = 60;
const ZONE_COLOURS = { stage: '#ff3fa4', beach: '#ffd23f', tunnel: '#8a5cff', city: '#2de2e6', hill: '#6ddc6d' };
const PLAIN = '#999';

const args = process.argv.slice(2);
const out = args.find((a) => a.endsWith('.svg'));
const id = args.find((a) => a !== out);

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
const { trackDefs } = await load('/src/track/tracks/index.ts');
const { buildTrack } = await load('/src/track/build.ts');
const { trackStats, findCorners, validateTrack } = await load('/src/track/inspect.ts');
const { zoneAt } = await load('/src/track/query.ts');
await vite.close();

const def = id ? trackDefs.find((d) => d.id === id) : trackDefs[0];
if (!def) {
  console.error(`Unknown track "${id}". Known: ${trackDefs.map((d) => d.id).join(', ')}`);
  process.exit(1);
}
const track = buildTrack(def);
const stats = trackStats(track);

// North (+z) up. With Y up that puts east at -x, so flip x to keep right-handers turning right on the page.
const east = track.samples.map((c) => -c.pos.x);
const north = track.samples.map((c) => c.pos.z);
const minE = Math.min(...east);
const maxN = Math.max(...north);
const w = Math.max(...east) - minE;
const h = maxN - Math.min(...north);

const marks = [{ s: 0, label: 'S' }, ...def.checkpoints.map((f, i) => ({ s: f * track.length, label: String(i + 1) }))];

function ascii() {
  const cell = w / (COLS - 1);
  const rows = Math.ceil(h / (cell * 2)) + 1;
  const grid = Array.from({ length: rows }, () => Array(COLS).fill(' '));
  const put = (c, ch) => (grid[Math.round((maxN - c.pos.z) / (cell * 2))][Math.round((-c.pos.x - minE) / cell)] = ch);
  for (const c of track.samples) put(c, zoneAt(track, c.s)?.kind[0] ?? '.');
  for (const m of marks) put(track.sampleAt(m.s), m.label);
  return grid.map((r) => r.join('').trimEnd()).join('\n');
}

function svg() {
  const X = (x) => (-x - minE + MARGIN).toFixed(1);
  const Y = (z) => (maxN - z + MARGIN).toFixed(1);
  const n = track.samples.length;
  const edge = (c, side) => `${X(c.pos.x + (c.right.x * c.width * side) / 2)},${Y(c.pos.z + (c.right.z * c.width * side) / 2)}`;
  const quads = track.samples.map((c, i) => {
    const d = track.samples[(i + 1) % n];
    const fill = ZONE_COLOURS[zoneAt(track, c.s)?.kind] ?? PLAIN;
    return `<polygon points="${edge(c, -1)} ${edge(c, 1)} ${edge(d, 1)} ${edge(d, -1)}" fill="${fill}" stroke="${fill}" stroke-width=".3"/>`;
  });
  const text = (c, offset, label, size) =>
    `<text x="${X(c.pos.x + c.right.x * offset)}" y="${Y(c.pos.z + c.right.z * offset)}" font-size="${size}" text-anchor="middle" dominant-baseline="middle" fill="#fff">${label}</text>`;
  const distances = [];
  for (let s = 0; s < track.length; s += 200) {
    const c = track.sampleAt(s);
    distances.push(text(c, 28, `${s} m / y${c.pos.y.toFixed(0)}`, 11));
  }
  const lines = marks.map((m) => {
    const c = track.sampleAt(m.s);
    const [a, b] = [edge(c, -1.4).split(','), edge(c, 1.4).split(',')];
    return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="4"/>${text(c, -26, m.label === 'S' ? 'START ↑' : `CP${m.label}`, 15)}`;
  });
  const legend = Object.entries(ZONE_COLOURS).map(
    ([kind, fill], i) => `<text x="${10 + i * 70}" y="20" font-size="15" fill="${fill}">${kind}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(w + MARGIN * 2).toFixed(0)} ${(h + MARGIN * 2).toFixed(0)}" font-family="sans-serif"><rect width="100%" height="100%" fill="#1a0a30"/>${[...quads, ...lines, ...distances, ...legend].join('\n')}</svg>\n`;
}

const m = (v, digits = 0) => `${v.toFixed(digits)} m`;
console.log(ascii());
console.log(`
${def.name}
  length      ${m(stats.length)}
  min radius  ${m(stats.minRadius, 1)} at s=${stats.minRadiusS.toFixed(0)}
  elevation   ${m(stats.minY, 1)} to ${m(stats.maxY, 1)} (range ${m(stats.maxY - stats.minY, 1)}), steepest ${(stats.maxGrade * 100).toFixed(1)}%
  width       ${m(stats.minWidth, 1)} to ${m(stats.maxWidth, 1)}
  checkpoints ${def.checkpoints.map((f) => m(f * track.length)).join(', ')}
  zones       ${(def.zones ?? []).map((z) => `${z.kind} ${m(z.from * track.length)}-${m(z.to * track.length)}`).join(', ') || 'none'}

Corners`);
for (const c of findCorners(track)) {
  const degrees = Math.abs((c.turn * 180) / Math.PI).toFixed(0);
  console.log(
    `  ${c.from.toFixed(0).padStart(5)}-${c.to.toFixed(0).padEnd(5)} ${c.turn > 0 ? 'right' : 'left '} ${degrees.padStart(4)}°  R${c.minRadius.toFixed(0)}`,
  );
}
if (out) {
  writeFileSync(out, svg());
  console.log(`\nwrote ${out}`);
}
const problems = validateTrack(track);
if (problems.length) {
  console.error(`\nProblems:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exitCode = 1;
}
