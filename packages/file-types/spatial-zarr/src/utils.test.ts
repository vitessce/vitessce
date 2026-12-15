import { describe, it, expect } from 'vitest';
import { getElementNgffMetadata } from './utils.js';

describe('getElementNgffMetadata', () => {
  it('reads axes and coordinate transformations', () => {
    const coordinateTransformations = [{ type: 'identity' }];
    expect(getElementNgffMetadata({ axes: ['x', 'y'], coordinateTransformations }))
      .toEqual({ axes: ['x', 'y'], coordinateTransformations });
  });

  it('treats null values as missing, as written from Python', () => {
    expect(getElementNgffMetadata({ axes: null, coordinateTransformations: null }))
      .toEqual({ axes: undefined, coordinateTransformations: undefined });
  });

  it('throws for malformed values', () => {
    expect(() => getElementNgffMetadata({ axes: 'xy' })).toThrow(/element axes/);
    expect(() => getElementNgffMetadata({ coordinateTransformations: [{}] }))
      .toThrow(/coordinateTransformations/);
  });
});
