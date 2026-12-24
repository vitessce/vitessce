import { describe, it, expect } from 'vitest';
import { getExtentAndNormData } from './data-hook-utils.js';

describe('getExtentAndNormData', () => {
  it('scales the values to the 0-255 range of their extent', () => {
    const [dataExtent, normData] = getExtentAndNormData(new Float32Array([0, 5, 10]));
    expect(dataExtent).toEqual([0, 10]);
    expect(normData).toEqual(new Uint8Array([0, 127, 255]));
  });

  it('maps missing (NaN) values to 0', () => {
    const [, normData] = getExtentAndNormData(new Float32Array([2, Number.NaN, 4]));
    expect(normData).toEqual(new Uint8Array([0, 0, 255]));
  });
});
