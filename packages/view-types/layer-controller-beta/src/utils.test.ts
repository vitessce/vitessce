import { describe, it, expect } from 'vitest';
import { getTargetResolution } from './utils.js';

describe('getTargetResolution', () => {
  it('returns null for the auto option', () => {
    expect(getTargetResolution('auto')).toBeNull();
  });

  it('returns the index of a resolution option', () => {
    expect(getTargetResolution('0')).toEqual(0);
    expect(getTargetResolution('2')).toEqual(2);
  });
});
