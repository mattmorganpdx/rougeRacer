import { describe, expect, it } from 'vitest';
import type { CarState } from '../car/types';
import { contactHit } from './contact-hit';

/** Everyone faces +z, so right is -x. */
const racer = (id: string, ahead: number, right: number) => ({
  id,
  car: { x: -right, z: ahead, vx: 0, vz: 50, heading: 0, speed: 50 } as CarState,
});
const field = [racer('glim', 0, 0), racer('left', 0.5, -1.9), racer('behind', -4.2, 0), racer('near', 15, 3), racer('nearer', 12, 3), racer('far', 90, 0), racer('farther', 94, 0)];

describe('contactHit', () => {
  it("hears the player's own knocks from the side they came from, harder for a faster one", () => {
    const soft = contactHit({ a: 'glim', b: 'left', speed: 2 }, field)!;
    const hard = contactHit({ a: 'glim', b: 'left', speed: 10 }, field)!;
    expect(soft.pan).toBeLessThan(-0.5);
    expect(contactHit({ a: 'glim', b: 'behind', speed: 5 }, field)!.pan).toBeCloseTo(0);
    expect(hard.strength).toBeGreaterThan(soft.strength * 1.5);
    expect(contactHit({ a: 'glim', b: 'left', speed: 200 }, field)!.strength).toBe(1);
  });

  it('hears rivals hitting each other only close by, and fainter', () => {
    const own = contactHit({ a: 'glim', b: 'left', speed: 8 }, field)!;
    const near = contactHit({ a: 'near', b: 'nearer', speed: 8 }, field)!;
    expect(near.strength).toBeLessThan(own.strength / 2);
    expect(near.pan).toBeGreaterThan(0);
    expect(contactHit({ a: 'far', b: 'farther', speed: 20 }, field)).toBeNull();
  });

  it('ignores a car it does not know', () => {
    expect(contactHit({ a: 'glim', b: 'ghost', speed: 8 }, field)).toBeNull();
  });
});
