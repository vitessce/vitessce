import { describe, it, expect } from 'vitest';
import { getContours } from './contours.js';

describe('getContours', () => {
  it('fills the bands between consecutive thresholds', () => {
    const contours = getContours([1, 5, 10], true, [255, 0, 0], 0);
    expect(contours.map(c => c.threshold)).toEqual([[1, 5], [5, 10], [10, Infinity]]);
    expect(contours.map(c => c.color[3])).toEqual([42.5, 127.5, 212.5]);
  });

  it('strokes a line at each threshold', () => {
    const contours = getContours([1, 5, 10], false, [255, 0, 0], 0);
    expect(contours.map(c => c.threshold)).toEqual([1, 5, 10]);
    expect(contours.map(c => c.color)).toEqual([
      [255, 0, 0, 85], [255, 0, 0, 170], [255, 0, 0, 255],
    ]);
    expect(contours.map(c => c.zIndex)).toEqual([1, 2, 3]);
  });
});
