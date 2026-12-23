// Runs a function of the game's own source on every core there is, for tools that need many races.
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { bundle, run } = workerData;
  const job = (await import(bundle))[run];
  parentPort.on('message', ({ i, args }) => parentPort.postMessage({ i, result: job(args) }));
}

/**
 * Bundles a module of `src` and puts workers to it. `source` is the module, `work` has the results of its function `run`
 * for a list of arguments, in order, and `dismiss` has to be called at the end.
 */
export async function crew(path, run) {
  const { build } = await import('vite');
  const dir = mkdtempSync(join(tmpdir(), 'crew-'));
  await build({ configFile: false, logLevel: 'error', build: { ssr: path, outDir: dir, rollupOptions: { output: { entryFileNames: 'source.mjs' } } } });
  const bundle = pathToFileURL(join(dir, 'source.mjs')).href;
  const workers = Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Worker(new URL(import.meta.url), { workerData: { bundle, run } }));
  const work = (jobs) => {
    const results = [];
    let next = 0;
    return Promise.all(
      workers.map(
        (worker) =>
          new Promise((done, fail) => {
            const give = () => (next < jobs.length ? worker.postMessage({ i: next, args: jobs[next++] }) : done());
            worker.removeAllListeners('message').on('message', ({ i, result }) => {
              results[i] = result;
              give();
            });
            worker.removeAllListeners('error').once('error', fail);
            give();
          }),
      ),
    ).then(() => results);
  };
  const dismiss = async () => {
    await Promise.all(workers.map((w) => w.terminate()));
    rmSync(dir, { recursive: true });
  };
  return { source: await import(bundle), work, dismiss };
}
