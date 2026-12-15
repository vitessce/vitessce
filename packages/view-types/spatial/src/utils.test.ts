import { describe, it, expect } from 'vitest';
import { getObsIdFromHoverData } from './utils.js';

describe('getObsIdFromHoverData', () => {
  it('returns the hovered obs ID of polygon and molecule layers', () => {
    expect(getObsIdFromHoverData(['cell_1'])).toBe('cell_1');
  });

  it('returns the hovered pixel value of bitmask layers as a string obs ID', () => {
    // Obs sets and labels are keyed by string obs IDs.
    expect(getObsIdFromHoverData([5, 0])).toBe('5');
  });

  it('returns null for the bitmask background or no hover data', () => {
    expect(getObsIdFromHoverData([0, 7])).toBeNull();
    expect(getObsIdFromHoverData(null)).toBeNull();
  });
});
