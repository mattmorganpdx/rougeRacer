// Everything there is to read in a whole tour, in order, for reading it through: `node scripts/tour-text.mjs [--as id] [--bot clean|grip|sloppy]
// [--difficulty openingAct|headliner|legend] [--seed N]`. A bot plays it, faster than real time. Ends with the lines that came up more than twice.
import { createServer } from 'vite';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(name) ? args[args.indexOf(name) + 1] : otherwise);
const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
const { readTour } = await vite.ssrLoadModule('/src/dev/tour-text.ts');
const said = readTour({ driver: option('--as', 'glim'), profile: option('--bot', 'clean'), difficulty: option('--difficulty', 'headliner'), seed: Number(option('--seed', 0)) });
let at = '';
for (const { stop, where, who, text } of said) {
  const here = `${stop < 12 ? `STOP ${stop + 1}` : 'AFTER IT'}, ${where}`;
  if (here !== at) console.log(`\n== ${here}`);
  at = here;
  console.log(`${who.padEnd(8)} ${text}`);
}
const counts = new Map();
for (const { text } of said) counts.set(text, (counts.get(text) ?? 0) + 1);
console.log(`\n${said.length} lines, ${counts.size} of them different. More than twice:`);
for (const [text, n] of [...counts].filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(3)} ${text}`);
await vite.close();
