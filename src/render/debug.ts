import type { CarState } from '../car/types';
import type { Track } from '../track/types';

/**
 * URL switches for looking at the renderer without driving there, e.g. for `pnpm shot`. Dev server only:
 *   ?view=0.35          park the drawn car at that fraction of the lap
 *   ?fx=drift|showtime|brake|hit  fake that state on the drawn car
 * They only change what is drawn; the simulation never sees them.
 */
export interface DebugView {
  at: number | null;
  fx: string | null;
}

export function readDebugView(search: string): DebugView | null {
  const q = new URLSearchParams(search);
  const view = q.get('view');
  const fx = q.get('fx');
  if (view === null && fx === null) return null;
  return { at: view === null ? null : Number(view) || 0, fx };
}

/** The car to draw: a copy of the real one with the requested position and effects applied. */
export function applyDebugView(debug: DebugView, car: CarState, track: Track): CarState {
  const out = { ...car };
  if (debug.at !== null) {
    const c = track.sampleAt(debug.at * track.length);
    out.s = c.s;
    out.lateral = 0;
    out.x = c.pos.x;
    out.y = c.pos.y;
    out.z = c.pos.z;
    out.heading = Math.atan2(c.tangent.x, c.tangent.z);
    out.speed = 45;
    out.vx = Math.sin(out.heading) * out.speed;
    out.vz = Math.cos(out.heading) * out.speed;
  }
  if (debug.fx === 'drift') {
    const slip = 0.55;
    out.drifting = true;
    out.driftAngle = slip;
    out.heading -= slip;
    out.steer = 0.6;
  }
  if (debug.fx === 'showtime') out.showtime = 2;
  return out;
}
