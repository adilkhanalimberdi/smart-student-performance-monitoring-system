import { describe, expect, it } from 'vitest';
import { canOpen } from '../routes';
import { cutUnderCard, holeAround, placeCard, STUDENT_TOUR, targetTop } from './tour';

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 800 };
const card = { width: 380, height: 220 };
const phoneCard = { width: 343, height: 240 };

describe('student tour steps', () => {
  it('stay on pages a student may open', () => {
    expect(STUDENT_TOUR.filter(step => !canOpen('student', step.path))).toEqual([]);
  });

  it('begin and end on Home, so the tour leaves the student where it found them', () => {
    expect(STUDENT_TOUR[0].path).toBe('/');
    expect(STUDENT_TOUR.at(-1)?.path).toBe('/');
  });
});

describe('placeCard', () => {
  it('stands in the middle when nothing is lit', () => {
    expect(placeCard(null, card, desktop)).toEqual({ left: 530, top: 340 });
  });

  it('goes beside a narrow target, such as a sidebar link', () => {
    const hole = { left: 16, top: 300, width: 200, height: 40 };
    expect(placeCard(hole, card, desktop)).toEqual({ left: 230, top: 300 });
  });

  it('goes under a wide target, and over it when there is no room under it', () => {
    expect(placeCard({ left: 300, top: 100, width: 1100, height: 200 }, card, desktop)).toEqual({ left: 300, top: 314 });
    expect(placeCard({ left: 300, top: 600, width: 1100, height: 280 }, card, desktop)).toEqual({ left: 300, top: 366 });
  });

  it('stays on a phone screen, also for a target at its right edge and for one taller than the screen', () => {
    expect(placeCard({ left: 320, top: 8, width: 45, height: 40 }, phoneCard, phone)).toEqual({ left: 16, top: 62 });
    expect(placeCard({ left: 8, top: 60, width: 359, height: 736 }, phoneCard, phone)).toEqual({ left: 16, top: 544 });
  });
});

describe('holeAround', () => {
  it('leaves room around the target but never goes past the screen', () => {
    expect(holeAround({ left: 100, top: 100, width: 50, height: 20 }, desktop)).toEqual({ left: 92, top: 92, width: 66, height: 36 });
    expect(holeAround({ left: 0, top: 70, width: 375, height: 2000 }, phone)).toEqual({ left: 4, top: 62, width: 367, height: 734 });
  });
});

describe('cutUnderCard', () => {
  it('ends the lit area above a card that would cover it, and leaves it alone otherwise', () => {
    const tall = { left: 8, top: 60, width: 359, height: 736 };
    expect(cutUnderCard(tall, { left: 16, top: 544 }, phoneCard)).toEqual({ ...tall, height: 470 });
    const small = { left: 8, top: 60, width: 359, height: 100 };
    expect(cutUnderCard(small, { left: 16, top: 174 }, phoneCard)).toEqual(small);
  });
});

describe('targetTop', () => {
  it('centres the target together with its card', () => {
    expect(targetTop(200, 220, 900, 0)).toBe(229);
  });

  it('puts a tall target right under the header', () => {
    expect(targetTop(900, 240, 800, 56)).toBe(80);
  });
});
