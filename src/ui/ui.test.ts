import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, PAD } from '../core/bindings';
import type { GhostKind } from '../core/ghosts';
import type { RaceResult } from '../race/race';
import { ROSTER } from '../race/roster';
import { CAPS } from './dom';
import { clockParts, formatGap, formatGapShort, formatSplit, formatTime, NO_TIME, ordinal, speedIn } from './format';
import { ghostName, ghostVerdict } from './ghost-text';
import { capsFor, keyLabel, spokenControl, useLayout } from './keys';
import { glamMode, resultsView } from './view';

describe('formatTime', () => {
  it('pads seconds and carries rounding into the minute', () => {
    expect(formatTime(5.4)).toBe(`0'05.40"`);
    expect(formatTime(65.432)).toBe(`1'05.43"`);
    expect(formatTime(59.999)).toBe(`1'00.00"`);
    expect(formatTime(null)).toBe(NO_TIME);
  });
});

describe('against a ghost', () => {
  it('has a sign for ahead and one for behind', () => {
    expect([-0.42, 0.42, 0, -0.001, 12.345].map(formatSplit)).toEqual(['−0.42', '+0.42', '+0.00', '+0.00', '+12.35']);
  });

  it('says whose it was and how it went', () => {
    const verdict = (kind: GhostKind, seconds: number) => ghostVerdict({ kind, driver: 'kit', seconds, unlocked: false }, ROSTER);
    expect(verdict('staff', -0.841)).toBe('0.84 AHEAD OF THE STAFF GHOST');
    expect(verdict('race', 1.2)).toBe('1.20 BEHIND YOUR BEST');
    expect(verdict('shared', 1.2)).toBe('1.20 BEHIND THE GHOST OF KIT');
    expect(verdict('ace', 0)).toBe('LEVEL WITH THE STAFF ACE');
    expect([ghostName('ace', 'kit', ROSTER), ghostName('shared', 'kit', ROSTER)]).toEqual(['STAFF ACE', 'FROM KIT']);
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

describe('speedIn', () => {
  it('uses ground speed in any direction', () => {
    expect(speedIn('kmh', { vx: -30, vz: 40 })).toBe(180);
    expect(speedIn('mph', { vx: -30, vz: 40 })).toBe(112);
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
    unaidedRecord: false,
    helped: false,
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

  it('has a word for the best without help, if that is all it is', () => {
    expect(resultsView({ ...finish, totalRecord: false, unaidedRecord: true }, 3, glim).callout).toBe('BEST WITHOUT HELP!');
    expect(resultsView({ ...finish, unaidedRecord: true }, 3, glim).callout).toBe('NEW RECORD!');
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
  const caps = (name: keyof typeof CAPS, bindings = DEFAULT_BINDINGS) => capsFor(bindings, CAPS[name]);

  it('say what is on the keyboard there is, if the browser tells', () => {
    useLayout(new Map([['KeyQ', 'a'], ['KeyA', 'q'], ['Semicolon', 'ö'], ['Minus', 'ß'], ['Digit1', '&'], ['Comma', ','], ['KeyW', '']]));
    expect(['KeyQ', 'KeyA', 'Semicolon', 'Minus', 'Digit1', 'Comma', 'KeyW', 'ArrowUp'].map(keyLabel)).toEqual(['A', 'Q', 'Ö', 'ß', '1', ',', 'W', '↑']);
    expect(['Semicolon', 'Comma'].map(spokenControl)).toEqual(['ö', 'comma']);
    useLayout(new Map());
    expect(['KeyQ', 'Semicolon'].map(keyLabel)).toEqual(['Q', ';']);
  });

  it('are those of the keys and buttons things are on', () => {
    expect(caps('steer')).toEqual({ keys: ['←', '→'], pad: ['STICK'] });
    expect(caps('livery')).toEqual({ keys: ['↑', '↓'], pad: ['↑', '↓'] });
    expect(caps('throttle')).toEqual({ keys: ['↑'], pad: ['RT'] });
    expect(caps('confirm')).toEqual({ keys: ['ENTER'], pad: ['A'] });
    expect(caps('back')).toEqual({ keys: ['BKSP'], pad: ['VIEW'] });
    expect(caps('pause')).toEqual({ keys: ['ESC'], pad: ['START'] });
    expect(caps('mute')).toEqual({ keys: ['M'], pad: [] });
  });

  it('change with them', () => {
    const moved = { ...DEFAULT_BINDINGS, left: { keys: ['KeyJ'], pad: [PAD.LB] }, confirm: { keys: ['NumpadEnter', 'Enter'], pad: [PAD.R3] } };
    expect(caps('steer', moved)).toEqual({ keys: ['J', '→'], pad: ['LB', 'L→'] });
    expect(caps('confirm', moved)).toEqual({ keys: ['NUM ENTER'], pad: ['R3'] });
  });

  it('can be read out', () => {
    expect(['ArrowUp', 'KeyF', 'Space', PAD.DPAD_LEFT, PAD.STICK_RIGHT, PAD.B].map(spokenControl)).toEqual(['up arrow', 'f', 'space', 'd-pad left', 'left stick right', 'B button']);
  });
});
