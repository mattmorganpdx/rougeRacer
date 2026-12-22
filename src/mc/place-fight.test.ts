import { beforeEach, describe, expect, it } from 'vitest';
import { PlaceFight, RUN_LIMIT, SETTLE } from './place-fight';

const DT = 1 / 60;

describe('PlaceFight', () => {
  let fight: PlaceFight;
  let aired: boolean;

  const change = (position: number, previous: number, rival: string | null) => {
    fight.change({ position, previous, total: 9, rival }, !aired);
    aired = false;
  };
  /** The news within so many seconds, and how long it took. */
  const wait = (seconds: number) => {
    for (let t = DT; t <= seconds; t += DT) {
      const news = fight.update(DT);
      if (news) return { ...news, after: t };
    }
    return null;
  };

  beforeEach(() => {
    fight = new PlaceFight();
    aired = false;
  });

  it('reports once, a moment after the last change', () => {
    change(7, 8, 'kit');
    const news = wait(5);
    expect(news).toMatchObject({ from: 8, to: 7, total: 9, rival: 'kit' });
    expect(news?.after).toBeCloseTo(SETTLE, 1);
    expect(wait(5)).toBeNull();
  });

  it('names the last car still on its new side', () => {
    change(7, 8, 'kit');
    change(6, 7, 'shay');
    change(7, 6, 'shay');
    expect(wait(5)).toMatchObject({ from: 8, to: 7, rival: 'kit' });
  });

  it('names nobody after a change by several cars at once', () => {
    change(7, 8, 'kit');
    change(5, 7, null);
    expect(wait(5)).toMatchObject({ from: 8, to: 5, rival: null });
  });

  it('does not wait for ever on a run through the field', () => {
    let news = null;
    let t = 0;
    for (let p = 8; p >= 1 && !news; p--) {
      change(p, p + 1, null);
      news = wait(0.8);
      t += news ? news.after : 0.8;
    }
    expect(news).not.toBeNull();
    expect(t).toBeCloseTo(RUN_LIMIT, 0);
  });

  it('does wait on a fight that keeps changing hands', () => {
    for (let i = 0; i < 10; i++) {
      change(i % 2 ? 8 : 7, i % 2 ? 7 : 8, 'kit');
      expect(wait(0.8)).toBeNull();
    }
  });

  it('carries on from the old place if the news never aired, and from the new one if it did', () => {
    change(7, 8, 'kit');
    wait(5);
    change(6, 7, 'shay');
    expect(wait(5)).toMatchObject({ from: 8, to: 6, rival: 'shay' });
    aired = true;
    change(5, 6, 'rev');
    expect(wait(5)).toMatchObject({ from: 6, to: 5, rival: 'rev' });
  });
});
