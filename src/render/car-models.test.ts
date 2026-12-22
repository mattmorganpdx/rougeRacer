import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { carModel } from './car-models';

describe('car models', () => {
  it.each(ROSTER.map((d) => [d.car.name, d] as const))('has something to draw for %s', (_, { car, colors, band }) => {
    const model = carModel(car.body);
    for (const geometry of [model.shell(colors, band), model.lamps(band), model.mark(band)]) {
      expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
    }
    expect(model.hubs).toHaveLength(4);
    for (const [, y] of model.hubs) expect(y).toBeCloseTo(model.wheelRadius);
  });
});
