import { describe, expect, it } from 'vitest';
import { timingLabel } from './pause';
import { titleMenu, videoMenu } from './title';
import { rewardText } from './video';

describe('the Music Videos on the title', () => {
  it('are last on the menu once one has been seen', () => {
    expect(titleMenu(true).map((m) => m.action)).not.toContain('videos');
    expect(titleMenu(true, true).map((m) => m.action)).toEqual(['resume', 'freeRace', 'newTour', 'videos']);
  });

  it('are listed in the order of the tour, with the best grade of each', () => {
    expect(videoMenu({})).toEqual([]);
    expect(videoMenu({ 'video-2': 'S', 'video-1': 'B', 'video-9': 'A' })).toEqual([
      { stage: 'video-1', label: 'SOFT FOCUS · B' },
      { stage: 'video-2', label: 'REWIND ME · S' },
    ]);
  });
});

it('says what a grade is worth on tour, if anything', () => {
  expect([[3, 1], [1, 0], [0, 0]].map(([points, encores]) => rewardText({ points, encores }))).toEqual(['+3 TOUR POINTS · +1 ENCORE', '+1 TOUR POINT', '']);
});

it('labels the timing either side of nothing', () => {
  expect([20, 0, -10].map(timingLabel)).toEqual(['TIMING: +20 MS', 'TIMING: 0 MS', 'TIMING: −10 MS']);
});
