import { describe, it, expect } from 'vitest';
import { toRgbUIString, getMultiSelectionStats } from './layer-controller.js';

const GREY = [220, 220, 220];

describe('layer-controller/RasterChannelController.js', () => {
  describe('toRgbUIString()', () => {
    it('Maps color value to itself when colormap off and not white with dark theme', () => {
      expect(toRgbUIString(false, [200, 200, 200], 'dark')).toEqual(`rgb(${[200, 200, 200]})`);
    });
    it('Maps color value to grey when colormap on with dark theme', () => {
      expect(toRgbUIString(true, [200, 200, 200], 'dark')).toEqual(`rgb(${GREY})`);
    });
    it('Maps color value to grey when colormap on with light theme', () => {
      expect(toRgbUIString(true, [200, 200, 200], 'light')).toEqual(`rgb(${GREY})`);
    });
    it('Maps color value to grey when colormap off and white with light theme', () => {
      expect(toRgbUIString(false, [255, 255, 255], 'light')).toEqual(`rgb(${GREY})`);
    });
    it('Maps color value to grey when colormap off and white with light theme', () => {
      expect(toRgbUIString(false, [200, 200, 200], 'light')).toEqual(`rgb(${[200, 200, 200]})`);
    });
  });
});

describe('getMultiSelectionStats()', () => {
  it('returns finite quartiles for 3D stats', async () => {
    // Three z planes, each a ramp from z * 100 to z * 100 + 99.
    const source = {
      labels: ['c', 'z', 'y', 'x'],
      shape: [1, 3, 10, 10],
      async getRaster({ selection }: { selection: Record<string, number> }) {
        return { data: Float32Array.from({ length: 100 }, (_, i) => selection.z * 100 + i) };
      },
    };
    const { domains, q1s, q3s } = await getMultiSelectionStats({
      loader: [source], selections: [{ c: 0 }], use3d: true,
    });
    expect(domains[0]).toEqual([0, 299]);
    expect(q1s[0]).toBe(25);
    expect(q3s[0]).toBe(275);
  });

  it('ignores NaN values', async () => {
    // A ramp from 1 to 100, followed by as many NaN values.
    const source = {
      labels: ['c', 'y', 'x'],
      shape: [1, 20, 10],
      async getRaster() {
        return { data: Float32Array.from({ length: 200 }, (_, i) => (i < 100 ? i + 1 : NaN)) };
      },
    };
    const { domains, sliders, q1s, q3s } = await getMultiSelectionStats({
      loader: [source], selections: [{ c: 0 }], use3d: false,
    });
    expect(domains[0]).toEqual([1, 100]);
    expect(sliders[0]).toEqual([1, 100]);
    expect(q1s[0]).toBe(26);
    expect(q3s[0]).toBe(76);
  });
});
