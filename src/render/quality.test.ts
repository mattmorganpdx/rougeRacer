import { describe, expect, it } from 'vitest';
import { AutoQuality, DETAIL, LEVELS, type QualityLevel } from './quality';

/** Plays for some seconds on a machine that takes this long for a frame at each level. Returns every level it went to, with the time. */
function play(auto: AutoQuality, seconds: number, frame: (level: QualityLevel, t: number) => number) {
  const changes: { level: QualityLevel; t: number }[] = [];
  for (let t = 0; t < seconds; ) {
    const ms = frame(auto.level, t);
    t += ms / 1000;
    if (auto.frame(ms)) changes.push({ level: auto.level, t });
  }
  return changes;
}

describe('AutoQuality', () => {
  it('leaves a machine that keeps up alone, hiccups and all', () => {
    let n = 0;
    expect(play(new AutoQuality(), 300, () => (n++ % 60 === 0 ? 90 : 16.7))).toEqual([]);
  });

  it('goes down one level at a time while frames stay slow, and stops where they are not', () => {
    const costs = { high: 40, medium: 28, low: 18 };
    const changes = play(new AutoQuality(), 300, (level) => costs[level]);
    expect(changes.map((c) => c.level)).toEqual(['medium', 'low']);
    expect(changes[0].t).toBeGreaterThan(4);
    expect(changes[0].t).toBeLessThan(8);
    expect(play(new AutoQuality(), 300, (level) => (level === 'high' ? 30 : 17)).map((c) => c.level)).toEqual(['medium']);
  });

  it('does not go up again when frames get faster, or down for a slow moment', () => {
    const auto = new AutoQuality();
    expect(play(auto, 12, (level) => (level === 'high' ? 30 : 17)).map((c) => c.level)).toEqual(['medium']);
    expect(play(auto, 300, () => 8)).toEqual([]);
    expect(play(new AutoQuality(), 300, (_, t) => (t % 20 < 2 ? 40 : 16.7))).toEqual([]);
  });

  it('gives the best picture back, for good, where drawing less is no help', () => {
    const changes = play(new AutoQuality(), 600, () => 33.3);
    expect(changes.map((c) => c.level)).toEqual(['medium', 'low', 'high']);
  });

  it('never changes more than three times, whatever happens', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let x = seed;
      const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
      let ms = 16;
      expect(play(new AutoQuality(), 600, () => (random() < 0.002 ? (ms = 8 + random() * 60) : ms)).length).toBeLessThanOrEqual(3);
    }
  });

  it('takes no notice of a tab that was away', () => {
    let n = 0;
    expect(play(new AutoQuality(), 600, () => (n++ % 100 === 0 ? 60_000 : 16.7))).toEqual([]);
  });

  it('comes to the rescue of a machine that takes ages', () => {
    const costs = { high: 900, medium: 600, low: 300 };
    expect(play(new AutoQuality(), 60, (level) => costs[level]).map((c) => c.level)).toEqual(['medium', 'low']);
  });
});

it('draws less at every level down', () => {
  for (const [i, level] of LEVELS.slice(1).entries()) {
    const [more, less] = [DETAIL[LEVELS[i]], DETAIL[level]];
    expect(less.lines).toBeLessThanOrEqual(more.lines);
    expect(less.crowd).toBeLessThan(more.crowd);
    expect(less.particles).toBeLessThan(more.particles);
    expect(less.stars).toBeLessThan(more.stars);
  }
});
