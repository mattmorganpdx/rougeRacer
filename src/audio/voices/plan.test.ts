import { describe, expect, it } from 'vitest';
import { PROFILES } from '../../dev/bot';
import { playtest } from '../../dev/playtest';
import { lineDuration } from '../../mc/commentary';
import { linesFor, loadLines } from '../../mc/lines';
import { transcribe } from '../../mc/transcript';
import type { McBeat, McLine } from '../../mc/types';
import { findDriver, rivalsOf, ROSTER } from '../../race/roster';
import { venues, venueTrack } from '../../track/tracks';
import { variantsOf } from '../../track/variants';
import { PHONEMES, say } from './phonemes';
import { CUT, endOf, Floor, homeOf, HURRY, planLine, type Spoken, speakingTime, TAIL, type Turn, wordsOf } from './plan';

await loadLines();
/** Everything that can be said: by each driver's side of it, alone and in a field, at every venue. */
const bank = new Set(
  ROSTER.flatMap(({ id }) => [
    linesFor(id),
    ...venues.flatMap((v) => variantsOf(v).map((variant) => linesFor(id, true, { venue: v.id, variant }))),
  ]).flatMap((lines) => (Object.values(lines) as McBeat[][]).flat()),
);
const lines: { line: McLine; read: number }[] = [...bank].flatMap((beat) => beat.map((line, i) => ({ line, read: lineDuration(line, i === beat.length - 1) })));
/** Letters a second, and how long a vowel has to be, for anybody to follow. */
const MOST = { rex: 13, synthia: 12 };
const VOWEL = 0.11;

/** Whether this is the end of a long vowel, and not one by itself. */
const ends = (plan: readonly Spoken[], i: number) => {
  const { phoneme, at } = plan[i];
  const before = plan[i - 1];
  return (phoneme === PHONEMES.IY || phoneme === PHONEMES.UW) && before?.phoneme.vowel && at - before.at - before.seconds < 1e-9;
};

describe('how words are said', () => {
  it.each([
    ['race', 'R EH IY S'], ['checkpoint', 'T SH EH K P OH IY N T'], ['hair', 'H EH R'], ['light', 'L AA IY T'], ['clean', 'K L IY N'], ['the', 'DH AH'], ['station', 'S T EH IY SH AH N'],
    ['yes', 'Y EH S'], ["she's", 'SH IY Z'], ['that', 'DH AE T'], ['now', 'N AA UW'], ['why', 'W AA IY'], ['over', 'OH UW V ER'], ['red', 'R EH D'], ['passed', 'P AE S T'], ['waited', 'W EH IY T IH D'],
    ['sliding', 'S L AA IY D IH NG'], ['raised', 'R EH IY Z D'], ['gates', 'G EH IY T S'], ['misfires', 'M IH S F AA IY ER Z'], ['mirrors', 'M IH R ER Z'], ['smile', 'S M AA IY L'], ['title', 'T AA IY T AH L'],
    ['quick', 'K W IH K'], ['drive', 'D R AA IY V'], ['wall', 'W AO L'], ['happy', 'H AE P IY'], ['3', 'TH R IY'], ["it's", 'IH T S'],
  ])('%s', (word, as) => expect(say(word).join(' ')).toBe(as));

  it('has something for every word there is in the captions', () => {
    for (const { line } of lines) for (const word of line.text.split(/[\s-]+/)) if (/[a-z0-9]/i.test(word)) expect(say(word).length, word).toBeGreaterThan(0);
  });
});

describe('a line out loud', () => {
  it('is never faster than anybody can follow, for every line there is', () => {
    expect(lines.length).toBeGreaterThan(2000);
    for (const { line } of lines) {
      const plan = planLine(line);
      expect(plan.length, line.text).toBeGreaterThan(0);
      expect(line.text.length / endOf(plan), line.text).toBeLessThanOrEqual(MOST[line.who] + 1e-9);
      plan.forEach((s, i) => {
        if (s.phoneme.vowel && !ends(plan, i)) expect(s.seconds, line.text).toBeGreaterThanOrEqual(VOWEL - 1e-9);
        if (i > 0) expect(s.at, line.text).toBeGreaterThanOrEqual(plan[i - 1].at + plan[i - 1].seconds - 1e-9);
      });
    }
  });

  it('is not squeezed into the time its caption has, and is over by the end of it, for every line there is', () => {
    for (const { line, read } of lines) {
      const seconds = Math.max(read, speakingTime(line));
      const plan = planLine(line, seconds);
      expect(endOf(plan), line.text).toBeCloseTo(endOf(planLine(line)), 9);
      expect(endOf(plan), line.text).toBeLessThanOrEqual(seconds - TAIL + 1e-9);
    }
  });

  it('hurries a little if it has to, then leaves out the last sentences, and always says the first at the same pace', () => {
    const line: McLine = { who: 'synthia', text: 'Lights in sequence. Breathe out on one. Then in.' };
    const all = planLine(line);
    const easy = speakingTime(line);
    expect(endOf(planLine(line, easy / 1.05))).toBeLessThan(endOf(all));
    expect(planLine(line, easy / 1.05)).toHaveLength(all.length);
    for (let seconds = easy; seconds > 0.1; seconds -= 0.1) {
      const plan = planLine(line, seconds);
      expect(all[0].seconds / plan[0].seconds).toBeLessThanOrEqual(HURRY + 1e-9);
      expect(['Lights in sequence.', 'Lights in sequence. Breathe out on one.', line.text].map((text) => wordsOf(text).flatMap((w) => w.sounds).length)).toContain(plan.length);
    }
    expect(planLine(line, 0.1).length).toBe(wordsOf('Lights in sequence.')[0].sounds.length + wordsOf('in sequence').flatMap((w) => w.sounds).length);
  });

  it('has Rex say the same words as SYNTHIA', () => {
    const said = (who: McLine['who']) => planLine({ who, text: 'Did everybody see the GATE?' }).map((s) => s.phoneme);
    expect(said('rex')).toEqual(said('synthia'));
  });

  it('is longer for a longer caption', () => {
    const length = (text: string) => {
      const last = planLine({ who: 'synthia', text }, 60).at(-1)!;
      return last.at + last.seconds;
    };
    expect(length('Clean launch. The clock is now your rival.')).toBeGreaterThan(length('Clean launch.') * 2);
  });

  it('has SYNTHIA on the notes of the song, and coming home at the end', () => {
    for (const key of [{ tonic: 'D', mode: 'minor' }, { tonic: 'G', mode: 'major' }, { tonic: 'F#', mode: 'minor' }] as const) {
      const home = homeOf(key);
      // Any higher and there is hardly a note in the first resonance of a vowel.
      expect(home).toBeGreaterThan(120);
      expect(home).toBeLessThan(260);
      const plan = planLine({ who: 'synthia', text: 'Through. I have stamped your programme.' }, 3, key);
      const steps = plan.map((s) => 12 * Math.log2(s.from / home));
      for (const step of steps) expect((key.mode === 'minor' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).some((n) => Math.abs((((step - n) % 12) + 12) % 12) < 1e-6 || Math.abs((((step - n) % 12) + 12) % 12 - 12) < 1e-6)).toBe(true);
      expect(steps.at(-1)).toBeCloseTo(0, 6);
    }
  });

  it('has Rex go up at a question, down after a cheer, and get louder in capitals', () => {
    const rex = (text: string) => planLine({ who: 'rex', text }, 5);
    const end = (text: string) => rex(text).filter((s) => s.from !== s.to).at(-1)!;
    expect(end('Did everybody see the gate?').to).toBeGreaterThan(end('Did everybody see the gate?').from);
    expect(end('Everybody saw the gate!').to).toBeLessThan(end('Everybody saw the gate!').from);
    const [quiet, loud] = [rex('go'), rex('GO')];
    expect(loud[0].loud).toBeGreaterThan(quiet[0].loud);
    expect(Math.max(...loud.map((s) => s.from))).toBeGreaterThan(Math.max(...quiet.map((s) => s.from)));
    expect(wordsOf('Is it LEGAL?').map((w) => [w.shouted, w.end])).toEqual([[false, ''], [false, ''], [true, '?']]);
  });

  it('is the same every time', () => {
    const line: McLine = { who: 'rex', text: "Sorry. Professional voice. GO! Isn't it?" };
    expect(planLine(line, 2)).toEqual(planLine(line, 2));
  });
});

describe('who has the floor', () => {
  it('is never two of them, all through a race', () => {
    const track = venueTrack('neon-boardwalk');
    const { events } = playtest(track, findDriver('glim')!, PROFILES.sloppy, rivalsOf('glim'));
    const spoken = transcribe([{ t: 0, type: 'gridReset', payload: { player: 'glim' } }, ...events] as Parameters<typeof transcribe>[0], { random: () => 0.4, total: 9, venue: 'neon-boardwalk', speaking: speakingTime });
    expect(spoken.filter((s) => s.cut).length).toBeGreaterThan(0);
    const floor = new Floor();
    const turns: Turn[] = [];
    for (const { t, who, duration } of spoken) {
      // Whoever was cut off had until now.
      const before = turns.at(-1);
      const turn = floor.take(t, who, duration);
      if (before && turn.cut !== null) before.until = turn.cut + CUT;
      turns.push({ who, at: turn.at, until: turn.until });
    }
    expect(turns.length).toBeGreaterThan(30);
    turns.forEach((turn, i) => {
      if (i > 0) expect(turn.at).toBeGreaterThanOrEqual(turns[i - 1].until - 1e-9);
      expect(turn.at - spoken[i].t).toBeLessThanOrEqual(CUT + 1e-9);
      expect(turn.until).toBeLessThanOrEqual(spoken[i].t + spoken[i].duration + CUT);
    });
  }, 30_000);

  it('cuts off whoever had it, and falls silent when asked to', () => {
    const floor = new Floor();
    expect(floor.take(0, 'rex', 2)).toEqual({ who: 'rex', at: 0, until: 2, cut: null });
    expect(floor.take(1, 'synthia', 2)).toEqual({ who: 'synthia', at: 1 + CUT, until: 3, cut: 1 });
    expect(floor.clear(2)).toBe(true);
    expect(floor.clear(2.1)).toBe(false);
    expect(floor.take(2.5, 'rex', 1).cut).toBeNull();
    // Somebody who needs longer than they were given is still talking.
    floor.hold(4);
    expect(floor.take(3.8, 'synthia', 1).cut).toBe(3.8);
  });
});
