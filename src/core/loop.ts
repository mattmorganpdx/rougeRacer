export const STEP = 1 / 60;
const MAX_FRAME = 0.25;

/** Fixed-timestep loop: `update` runs at 60 Hz, `render` once per animation frame. */
export function startLoop(update: (dt: number) => void, render: () => void): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const frame = (now: number) => {
    acc += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
