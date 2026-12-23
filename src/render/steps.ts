/**
 * Work in small steps, with something to show for it at the end: whoever runs it can leave off at each `yield` and go on in a
 * later frame. A step says 'wait' when there is nothing to do but wait for the graphics card, and is told whether it had better not.
 */
export type Steps<T> = Generator<'wait' | void, T, boolean | void>;

/** Does all that is left at once. */
export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const step = steps.next(true);
    if (step.done) return step.value;
  }
}

/** Does as much as fits in `ms`, and one step at the least. Undefined until there is nothing left to do. */
export function work<T>(steps: Steps<T>, ms: number, now: () => number = () => performance.now()): T | undefined {
  const until = now() + ms;
  do {
    const step = steps.next(false);
    if (step.done) return step.value;
    if (step.value === 'wait') return undefined;
  } while (now() < until);
  return undefined;
}
