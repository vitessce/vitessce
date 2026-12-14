import { describe, it, expect } from 'vitest';
import { getScreenToWorldMatrix } from './ScaleBarLayer.js';

describe('getScreenToWorldMatrix', () => {
  it('maps screen pixels to world coordinates of an OrthographicView', () => {
    const viewState = { target: [1000, 500, 0], zoom: -2 };
    const matrix = getScreenToWorldMatrix(viewState, 400, 200);
    // The view center is the target.
    expect(matrix.transform([200, 100, 0])).toEqual([1000, 500, 0]);
    // At zoom -2, one screen pixel spans four world units.
    expect(matrix.transform([0, 0, 0])).toEqual([200, 100, 0]);
    expect(matrix.transform([400, 200, 0])).toEqual([1800, 900, 0]);
  });
});
