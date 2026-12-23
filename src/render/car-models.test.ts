import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { carModel } from './car-models';

const bounds = (geometry: THREE.BufferGeometry) => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

describe('car models', () => {
  it('gives every driver a body of their own', () => {
    expect(new Set(ROSTER.map((d) => carModel(d.car.body))).size).toBe(ROSTER.length);
  });

  describe.each(ROSTER.map((d) => [d.car.name, d] as const))('%s', (_, { car, spec, band, colors, liveries }) => {
    const model = carModel(car.body);

    it.each(['lumigrams', 'misfires', 'zingers'] as const)('has a shell, lamps and a mark in the colours of the %s', (band) => {
      for (const geometry of [model.shell(colors, band), model.lamps(band), model.mark(band)]) {
        expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
      }
    });

    it('shows every colour of every livery', () => {
      for (const { name, colors } of liveries) {
        const { array } = model.shell(colors, band).getAttribute('color');
        const painted = new Set<number>();
        for (let i = 0; i < array.length; i += 3) painted.add([0, 1, 2].reduce((hex, k) => hex * 256 + array[i + k], 0));
        for (const wanted of [colors.body, colors.accent, colors.third ?? colors.body]) expect(painted, name).toContain(wanted);
      }
    });

    it('is the same shape in every livery, so that one can be painted over another', () => {
      const shapes = liveries.map((l) => model.shell(l.colors, band).getAttribute('position').array);
      for (const shape of shapes) expect(shape).toEqual(shapes[0]);
    });

    it('is as big as the simulation takes it to be, and as it says it is', () => {
      expect([model.halfWidth, model.halfLength]).toEqual([spec.halfWidth, spec.halfLength]);
      const { min, max } = bounds(model.shell(colors, 'lumigrams'));
      expect(max.x).toBeCloseTo(-min.x, 1);
      // Mirrors and splitters may stick out past the drawn half-width; nothing may by much.
      expect(Math.abs(max.x - model.halfWidth)).toBeLessThan(0.12);
      expect(Math.abs((max.z - min.z) / 2 - model.halfLength)).toBeLessThan(0.25);
      expect(model.halfWidth).toBeGreaterThan(0.8);
      expect(model.halfWidth).toBeLessThan(1.1);
      expect(Math.max(max.z, -min.z)).toBeLessThan(2.6);
      // The wheel arches are whole discs, so they dip a little into the road.
      expect(min.y).toBeGreaterThan(-0.1);
      // Below the name tag's pointer.
      expect(max.y).toBeLessThan(1.65);
    });

    it('stands on its wheels', () => {
      expect(model.hubs).toHaveLength(4);
      for (const [x, y] of model.hubs) {
        expect(y).toBeCloseTo(model.wheelRadius);
        expect(Math.abs(x)).toBeLessThanOrEqual(model.halfWidth);
      }
      expect(model.hubs[0][2]).toBeGreaterThan(model.hubs[2][2]);
    });

    it.each(['lumigrams', 'misfires', 'zingers'] as const)('shows its lamps behind the bodywork, for the %s', (band) => {
      const lamps = bounds(model.lamps(band));
      expect(lamps.max.z).toBeLessThan(-model.halfLength * 0.9);
      for (const [x, y] of model.lampSpots) {
        expect(Math.abs(x)).toBeLessThan(lamps.max.x);
        expect(y).toBeGreaterThan(lamps.min.y);
        expect(y).toBeLessThan(lamps.max.y);
      }
    });
  });
});
