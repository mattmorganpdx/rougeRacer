import { describe, expect, it } from 'vitest';
import { EventBus, type GameEvents } from '../core/events';
import { BONUS_BOTS, BonusBot, playBonus, steerOnly } from '../dev/bonus-bot';
import { ROSTER } from '../race/roster';
import { createBonus, LAYERS, loadStages, STAGES } from '.';
import { gradeOf, rewardFor } from './grade';
import { WINDOW } from './stage';

await loadStages();

const DT = 1 / 60;
const EVENTS = ['bonusGate', 'bonusHold', 'bonusComboLost', 'bonusShowtime', 'bonusDrop'] as const;

function setup(id = 'video-1') {
  const bus = new EventBus();
  const events: { type: keyof GameEvents; payload: unknown; beat: number }[] = [];
  for (const type of EVENTS) bus.on(type, (payload) => events.push({ type, payload, beat: stage.beat }));
  const stage = createBonus(id, ROSTER[0], bus);
  /** Drives with the wheel where `steer` has it, until then. */
  const until = (seconds: number, steer: (time: number) => number = () => 0) => {
    while (stage.time < seconds) stage.update(DT, steerOnly(steer(stage.time)));
  };
  return { stage, events, until, of: (type: keyof GameEvents) => events.filter((e) => e.type === type) };
}
const play = (id: string, bot: keyof typeof BONUS_BOTS, seed = 1) => playBonus(createBonus(id, ROSTER[0]), new BonusBot(BONUS_BOTS[bot], seed));

describe.each(Object.keys(STAGES))('%s', (id) => {
  it('gives an S to somebody who plays it perfectly', () => {
    const { result, score, layers } = play(id, 'perfect');
    expect(score).toMatchObject({ good: 0, miss: 0, accuracy: 1 });
    expect(result).toEqual({ stage: id, grade: 'S', points: 3, encores: 1 });
    expect(layers).toBe(LAYERS);
  });

  it('gives a C to somebody who never touches the wheel, and plays on to the end for them', () => {
    const { result, layers } = play(id, 'idle');
    expect(result).toEqual({ stage: id, grade: 'C', points: 0, encores: 0 });
    expect(layers).toBeLessThan(2);
  });

  it('puts everybody else in between', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      expect(['S', 'A']).toContain(play(id, 'keen', seed).result!.grade);
      expect(['A', 'B']).toContain(play(id, 'sloppy', seed).result!.grade);
    }
  });

  it('goes the same way every time', () => {
    const [a, b] = [play(id, 'sloppy', 7), play(id, 'sloppy', 7)];
    expect(a.gates).toEqual(b.gates);
    expect(a.racer.car).toEqual(b.racer.car);
  });
});

describe('a gate', () => {
  /** How the first gate off the middle is judged when the car is sent there so as to arrive this many seconds after the beat. */
  function arrive(late: number): string | null {
    const { stage, until } = setup();
    const { gates, secondsPerBeat } = stage.track.chart;
    const i = gates.findIndex((g) => g.lane !== 0);
    // From the wheel going over to the car being within reach of the middle of the lane.
    const TRAVEL = 0.117;
    const go = gates[i].beat * secondsPerBeat + late - TRAVEL;
    until(go + 0.5, (t) => (t >= go && t < go + 0.05 ? gates[i].lane : 0));
    return stage.gates[i];
  }

  it('is perfect up to the beat and a little after, then good, then missed', () => {
    expect([-0.2, 0, WINDOW.perfect - 0.03, WINDOW.perfect + 0.03, WINDOW.good - 0.03, WINDOW.good + 0.04].map(arrive)).toEqual(['perfect', 'perfect', 'perfect', 'good', 'good', 'miss']);
  });

  it('is judged on the beat for a car that is already there', () => {
    const { stage, until, of } = setup();
    const at = stage.track.chart.gates.find((g) => g.lane === 0)!;
    until((at.beat + 1) * stage.track.chart.secondsPerBeat);
    expect(of('bonusGate')[0].payload).toEqual({ result: 'perfect', lane: 0, combo: 1 });
    expect(of('bonusGate')[0].beat).toBeCloseTo(at.beat, 1);
  });

  it('counts for a car that leaves just before the beat', () => {
    const { stage, until } = setup();
    const { gates, secondsPerBeat } = stage.track.chart;
    expect(gates[0].lane).toBe(0);
    const beat = gates[0].beat * secondsPerBeat;
    until(beat + 0.4, (t) => (t > beat - 0.1 ? 1 : 0));
    expect(stage.gates[0]).toBe('perfect');
  });
});

describe('the wheel', () => {
  const lanesOver = (stage: ReturnType<typeof setup>['stage']) => Math.round(stage.racer.car.lateral / stage.track.laneWidth);

  it('goes one lane over for a tap, more for as long as it is held, and no further than the edge', () => {
    const { stage, until } = setup('video-2');
    until(0.5, (t) => (t > 0 && t < 0.1 ? 1 : 0));
    expect(lanesOver(stage)).toBe(1);
    until(1.2, (t) => (t < 0.92 ? -1 : 0));
    expect(lanesOver(stage)).toBe(-2);
    until(3, () => -1);
    expect(lanesOver(stage)).toBe(-2);
  });

  it('drifts through a bend, on its own side only, and comes out in the middle', () => {
    const { stage, until } = setup();
    const { holds, secondsPerBeat } = stage.track.chart;
    const [from, to] = [holds[0].from * secondsPerBeat, holds[0].to * secondsPerBeat];
    until(from + 1, (t) => (t > from ? -holds[0].side : 0));
    expect([stage.holding, stage.racer.car.drifting]).toEqual([false, false]);
    until(to - 0.1, () => holds[0].side);
    expect([stage.holding, stage.racer.car.drifting]).toEqual([true, true]);
    expect(Math.sign(stage.racer.car.driftAngle)).toBe(holds[0].side);
    until(to + 0.6, () => holds[0].side);
    expect(lanesOver(stage)).toBe(0);
    expect(stage.holding).toBe(false);
  });

  it('is judged by how much of the bend was held', () => {
    const held = (share: number) => {
      const { stage, until } = setup();
      const { holds, secondsPerBeat } = stage.track.chart;
      const [from, to] = [holds[0].from * secondsPerBeat, holds[0].to * secondsPerBeat];
      until(to + 0.1, (t) => (t > from && t < from + (to - from) * share ? holds[0].side : 0));
      return stage.holds[0];
    };
    expect([1, 0.7, 0.3, 0].map(held)).toEqual(['perfect', 'good', 'miss', 'miss']);
  });
});

describe('the combo', () => {
  it('sets off Showtime when it is full, and again after another', () => {
    const { stage, events, of } = setup();
    playBonus(stage, new BonusBot(BONUS_BOTS.perfect));
    expect(of('bonusShowtime').length).toBeGreaterThanOrEqual(3);
    expect(of('bonusComboLost')).toEqual([]);
    expect(of('bonusDrop')).toHaveLength(1);
    expect(of('bonusDrop')[0].beat).toBeCloseTo(stage.track.chart.drop, 1);
    expect(events.filter((e) => e.type === 'bonusGate')).toHaveLength(stage.gates.length);
  });

  it('is lost to a miss, along with part of the band', () => {
    const { stage, of } = setup();
    const bot = new BonusBot(BONUS_BOTS.perfect);
    while (stage.score.combo < 12) stage.update(DT, steerOnly(bot.update(stage)));
    expect(stage.layers).toBe(LAYERS);
    while (of('bonusComboLost').length === 0) stage.update(DT, steerOnly(0));
    expect(stage.score).toMatchObject({ combo: 0, charge: 0 });
    expect(stage.layers).toBe(LAYERS - 1);
  });
});

describe('its clock', () => {
  it.each([[1.002, 0], [0.998, 0], [1, 0.12], [1, -0.12]])('keeps to a song that runs at %f times the speed and is heard %f s ahead', (rate, ahead) => {
    const { stage } = setup();
    let real = stage.time;
    let worst = 0;
    while (!stage.result) {
      // Two steps to a frame, as on a machine that draws 30 a second.
      for (let k = 0; k < 2; k++) stage.update(DT, steerOnly(0));
      real += 2 * DT;
      const heard = real * rate + ahead;
      if (stage.time > 3) worst = Math.max(worst, Math.abs(heard - stage.time));
      stage.follow(heard);
    }
    expect(worst).toBeLessThan(0.005);
  });

  it('never goes backwards, and takes no notice of a song that is somewhere else', () => {
    const { stage, until } = setup();
    until(5);
    stage.follow(5 - 0.2);
    let before = stage.time;
    for (let i = 0; i < 60; i++) {
      stage.update(DT, steerOnly(0));
      expect(stage.time).toBeGreaterThan(before);
      before = stage.time;
    }
    stage.follow(60);
    stage.update(DT, steerOnly(0));
    expect(stage.time - before).toBeCloseTo(DT);
  });
});

describe('the grade', () => {
  it('goes by accuracy', () => {
    expect([1, 0.95, 0.949, 0.8, 0.79, 0.55, 0.54, 0].map(gradeOf)).toEqual(['S', 'S', 'A', 'A', 'B', 'B', 'C', 'C']);
  });

  it('is worth 0 to 3 points, and an encore for an S', () => {
    expect((['S', 'A', 'B', 'C'] as const).map((g) => rewardFor('x', g)).map((r) => [r.points, r.encores])).toEqual([[3, 1], [2, 0], [1, 0], [0, 0]]);
  });
});

it('lets the car roll to a stop on the road behind the grade', () => {
  const stage = play('video-1', 'idle');
  for (let i = 0; i < 60 * 60; i++) stage.update(DT, steerOnly(1));
  expect(stage.racer.car.speed).toBeLessThan(0.1);
  expect(stage.racer.car.s).toBeLessThan(stage.track.length - 300);
  expect(stage.score.miss).toBeGreaterThan(0);
});
