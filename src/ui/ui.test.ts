import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, PAD } from '../core/bindings';
import type { RaceResult } from '../race/race';
import { CAPS } from './dom';
import { clockParts, formatGap, formatGapShort, formatTime, NO_TIME, ordinal, speedKmh } from './format';
import { glamMode, resultsView } from './view';

describe('formatTime', () => {
  it('pads seconds and carries rounding into the minute', () => {
    expect(formatTime(5.4)).toBe(`0'05.40"`);
    expect(formatTime(65.432)).toBe(`1'05.43"`);
    expect(formatTime(59.999)).toBe(`1'00.00"`);
    expect(formatTime(null)).toBe(NO_TIME);
  });
});

describe('ordinal', () => {
  it('gets the suffix right', () => {
    expect([1, 2, 3, 4, 9, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '9th', '11th', '12th', '13th', '21st']);
  });
});

describe('gaps', () => {
  it('goes to minutes only once it would round to one', () => {
    expect(formatGap(3.456)).toBe('+3.46');
    expect(formatGap(59.994)).toBe('+59.99');
    expect(formatGap(59.996)).toBe(`+1'00.00"`);
  });

  it('drops the tenths from ten seconds up', () => {
    expect([0, 3.44, 9.94, 9.96, 34.6].map(formatGapShort)).toEqual(['0.0s', '3.4s', '9.9s', '10s', '35s']);
  });
});

describe('clockParts', () => {
  it('shows zero only when time is out', () => {
    expect(clockParts(35)).toEqual({ whole: '35', tenth: '.0' });
    expect(clockParts(9.94)).toEqual({ whole: '10', tenth: '.0' });
    expect(clockParts(0.01)).toEqual({ whole: '0', tenth: '.1' });
    expect(clockParts(0)).toEqual({ whole: '0', tenth: '.0' });
    expect(clockParts(-1)).toEqual({ whole: '0', tenth: '.0' });
  });
});

describe('speedKmh', () => {
  it('uses ground speed in any direction', () => {
    expect(speedKmh({ vx: -30, vz: 40 })).toBe(180);
  });
});

describe('glamMode', () => {
  it('is showtime while boosting even though the meter starts full', () => {
    expect(glamMode({ glam: 0.99, showtime: 0 })).toBe('charging');
    expect(glamMode({ glam: 1, showtime: 0 })).toBe('ready');
    expect(glamMode({ glam: 1, showtime: 3 })).toBe('showtime');
  });
});

describe('resultsView', () => {
  const glim = { name: 'Glim', band: 'lumigrams' } as const;
  const razz = { name: 'Razz', band: 'misfires' } as const;
  const finish: RaceResult = {
    outcome: 'finish',
    totalTime: 190,
    lapTimes: [65, 62, 63],
    bestLap: 62,
    lapRecord: true,
    totalRecord: true,
    position: 3,
    total: 9,
    standings: [],
  };

  it('marks the best lap and prefers the race record callout', () => {
    const view = resultsView(finish, 3, glim);
    expect(view.laps.map((l) => l.best)).toEqual([false, true, false]);
    expect(view.callout).toBe('NEW RECORD!');
  });

  it('has a headline for each kind of ending', () => {
    const lines = (changes: Partial<RaceResult>, player: typeof glim | typeof razz = glim) => {
      const { headline, tagline } = resultsView({ ...finish, ...changes }, 3, player);
      return [headline, tagline];
    };
    expect(lines({ position: 1 })).toEqual(['YOU WIN!', "GLIM IS TONIGHT'S HEADLINE ACT"]);
    expect(lines({ position: 3 })).toEqual(['PODIUM!', 'GLIM: 3RD OF 9']);
    expect(lines({ position: 4 })).toEqual(['FINISH!', 'GLIM: 4TH OF 9']);
    expect(lines({ position: 1, outcome: 'timeUp' })).toEqual(["THAT'S A WRAP!", 'GLIM: OUT OF TIME IN 1ST OF 9']);
    expect(lines({ position: 1, total: 1 })).toEqual(['FINISH!', null]);
    expect(lines({ position: 1 }, razz)).toEqual(['SHOW STOLEN!', 'RAZZ TAKES IT. STEWARDS SAW NOTHING.']);
    expect(lines({ position: 2 }, razz)).toEqual(['PODIUM!', 'RAZZ: 2ND OF 9']);
  });

  it('calls out a lap record on its own', () => {
    expect(resultsView({ ...finish, totalRecord: false }, 3, glim).callout).toBe('NEW BEST LAP!');
    expect(resultsView({ ...finish, totalRecord: false, lapRecord: false }, 3, glim).callout).toBeNull();
  });

  it('leaves laps not completed blank on a time-up', () => {
    const view = resultsView(
      { ...finish, outcome: 'timeUp', totalTime: 90, lapTimes: [70], bestLap: 70, lapRecord: false, totalRecord: false },
      3,
      glim,
    );
    expect(view.headline).toBe("THAT'S A WRAP!");
    expect(view.laps).toEqual([
      { time: 70, best: true },
      { time: null, best: false },
      { time: null, best: false },
    ]);
  });

  it('marks no best lap when none was completed', () => {
    const view = resultsView(
      { ...finish, outcome: 'timeUp', totalTime: 35, lapTimes: [], bestLap: null, lapRecord: false, totalRecord: false },
      3,
      glim,
    );
    expect(view.laps.some((l) => l.best)).toBe(false);
  });
});

describe('key caps', () => {
  const KEY: Record<string, string> = { '↑': 'ArrowUp', '↓': 'ArrowDown', SPACE: 'Space', ENTER: 'Enter', ESC: 'Escape', BKSP: 'Backspace', R: 'KeyR', T: 'KeyT', E: 'KeyE', Q: 'KeyQ', N: 'KeyN' };

  it.each(['throttle', 'brake', 'showtime', 'confirm', 'pause', 'back', 'retry', 'next', 'transmission', 'shiftUp', 'shiftDown'] as const)('%s is labelled as it is bound', (action) => {
    const { keys, pad } = CAPS[action];
    for (const key of keys) expect(DEFAULT_BINDINGS[action].keys).toContain(KEY[key]);
    for (const button of pad) expect(DEFAULT_BINDINGS[action].pad).toContain(PAD[button as keyof typeof PAD]);
  });

  it('livery is up and down, on the pad as well', () => {
    expect(CAPS.livery.keys.map((key) => KEY[key])).toEqual([DEFAULT_BINDINGS.up.keys[0], DEFAULT_BINDINGS.down.keys[0]]);
    expect(DEFAULT_BINDINGS.up.pad).toContain(PAD.DPAD_UP);
    expect(DEFAULT_BINDINGS.down.pad).toContain(PAD.DPAD_DOWN);
  });
});
