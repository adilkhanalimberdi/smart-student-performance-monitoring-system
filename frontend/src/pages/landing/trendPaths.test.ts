import { describe, expect, it } from 'vitest';
import { seededRandom, smoothPath, wanderingLine } from './trendPaths';

describe('the backdrop lines', () => {
  it('are the same on every visit and stay inside their band', () => {
    expect(wanderingLine(7, 1440, 300, 100)).toEqual(wanderingLine(7, 1440, 300, 100));
    const line = wanderingLine(7, 1440, 300, 100);
    expect(line[0][0]).toBe(-120);
    expect(line.at(-1)![0]).toBeGreaterThanOrEqual(1440);
    line.forEach(([, y]) => expect(Math.abs(y - 300)).toBeLessThanOrEqual(50));
    const random = seededRandom(1);
    for (let i = 0; i < 100; i++) expect(random()).toBeLessThan(1);
  });

  it('pass through every point as one smooth curve', () => {
    const path = smoothPath([[0, 10], [100, 30], [200, 10]]);
    expect(path.startsWith('M0,10')).toBe(true);
    expect(path.match(/C/g)).toHaveLength(2);
    expect(path.endsWith(' 200,10')).toBe(true);
  });
});
