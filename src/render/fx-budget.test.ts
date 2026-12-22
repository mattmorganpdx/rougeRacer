import { describe, expect, it } from 'vitest';
import { FX_RANGE, PLAYER_SLOTS, RIVAL_SLOTS, RIVAL_SPARKS, shareFx, SlotRing, SMOKE_LIFE, STAR_LIFE, type FxDemand } from './fx-budget';

const rival = (distance: number, on: Partial<FxDemand> = {}): FxDemand => ({ drifting: false, showtime: false, distance, ...on });
const both = { drifting: true, showtime: true };

describe('shareFx', () => {
  it('gives nothing to cars that are just driving or too far off to see', () => {
    expect(shareFx([rival(10), rival(FX_RANGE + 1, both)])).toEqual([
      { smoke: 0, stars: 0 },
      { smoke: 0, stars: 0 },
    ]);
  });

  it('gives a nearer rival more', () => {
    const [near, far] = shareFx([rival(15, both), rival(90, both)]);
    expect(near.smoke).toBeGreaterThan(far.smoke);
    expect(near.stars).toBeGreaterThan(far.stars);
    expect(far.smoke).toBeGreaterThan(0);
  });

  it('never has more alive than the rivals have slots for, with some over for sparks', () => {
    for (let n = 1; n <= 8; n++) {
      const rates = shareFx(Array.from({ length: n }, (_, i) => rival(8 + i, both)));
      const alive = rates.reduce((sum, r) => sum + r.smoke * SMOKE_LIFE + r.stars * STAR_LIFE, 0);
      expect(alive).toBeLessThanOrEqual(RIVAL_SLOTS - RIVAL_SPARKS + 1e-6);
      for (const r of rates) expect(r.smoke).toBeGreaterThan(10);
    }
  });
});

describe('SlotRing', () => {
  it('keeps to its own slots, so the rivals cannot take the player’s', () => {
    const player = new SlotRing(0, PLAYER_SLOTS);
    const rivals = new SlotRing(PLAYER_SLOTS, RIVAL_SLOTS);
    const take = (ring: SlotRing) => new Set(Array.from({ length: 2000 }, () => ring.take()));
    const [mine, theirs] = [take(player), take(rivals)];
    expect(mine.size).toBe(PLAYER_SLOTS);
    expect(theirs.size).toBe(RIVAL_SLOTS);
    expect([...theirs].some((slot) => mine.has(slot))).toBe(false);
  });
});
