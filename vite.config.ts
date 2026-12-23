import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { slimThree } from './scripts/slim-three.ts';
import { webApp } from './scripts/web-app.ts';

/** Bytes of JavaScript, minified: all that has to arrive before the first race, whichever venue it is at, and what each venue adds. */
const BUDGET = { start: 1_000_000, venue: 60_000 };

/** Fails the build when it is over budget (GDD §6), and says how much is left when it is not. */
const budget: Plugin = {
  name: 'budget',
  generateBundle(_, bundle) {
    const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');
    const named = new Map(chunks.map((c) => [c.fileName, c]));
    const gather = (name: string, seen: Set<string>): Set<string> => {
      if (seen.has(name)) return seen;
      seen.add(name);
      for (const next of named.get(name)?.imports ?? []) gather(next, seen);
      return seen;
    };
    const size = (names: Iterable<string>) => [...names].reduce((sum, name) => sum + Buffer.byteLength(named.get(name)?.code ?? ''), 0);
    const entry = chunks.find((c) => c.isEntry);
    if (!entry) return;
    const first = gather(entry.fileName, new Set());
    const venues = entry.dynamicImports.concat(chunks.flatMap((c) => c.dynamicImports)).filter((name, i, all) => all.indexOf(name) === i);
    const extra = venues.map((name) => size([...gather(name, new Set())].filter((n) => !first.has(n))));
    const [start, most] = [size(first) + Math.max(0, ...extra), Math.max(0, ...extra)];
    const kB = (n: number) => `${(n / 1000).toFixed(0)} kB`;
    this.info(`JavaScript before the first race: ${kB(size(first))} and at most ${kB(most)} for the venue, of ${kB(BUDGET.start)}, which leaves ${kB(BUDGET.start - start)}; ${kB(size(named.keys()))} in all`);
    if (start > BUDGET.start) this.error(`${kB(start)} of JavaScript before the first race; the budget is ${kB(BUDGET.start)}`);
    if (most > BUDGET.venue) this.error(`A venue takes ${kB(most)} of JavaScript; the budget is ${kB(BUDGET.venue)}`);
  },
};

export default defineConfig({
  base: './',
  plugins: [budget, slimThree, webApp],
  // Three.js alone is over the default limit; `budget` is the one that counts.
  build: { chunkSizeWarningLimit: 1000 },
  server: { watch: { ignored: ['**/.worktrees/**'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
