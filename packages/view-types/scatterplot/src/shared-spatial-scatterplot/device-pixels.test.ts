import { describe, it, expect } from 'vitest';
import { getUseDevicePixels } from './device-pixels.js';

describe('getUseDevicePixels', () => {
  it('uses device pixels for 2D views of fewer than 100,000 observations', () => {
    expect(getUseDevicePixels(false, { length: 5000 }, null)).toBe(true);
    expect(getUseDevicePixels(false, null, { length: 5000 })).toBe(true);
    expect(getUseDevicePixels(false, { length: 200000 }, { length: 200000 })).toBe(false);
  });

  it('does not use device pixels without observation data or in 3D', () => {
    expect(getUseDevicePixels(false, null, undefined)).toBe(false);
    expect(getUseDevicePixels(true, { length: 5000 }, { length: 5000 })).toBe(false);
  });
});
