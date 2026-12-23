import { describe, it, expect } from 'vitest';
import {
  hexToRgb,
} from './spatial.js';

describe('Spatial.js', () => {
  describe('hexToRgb', () => {
    it('converts a hex color to RGB', () => {
      expect(hexToRgb('#FF8000')).toEqual([255, 128, 0]);
    });

    it('throws a descriptive error for a value that is not a hex color', () => {
      expect(() => hexToRgb('red')).toThrow('Expected a hex color like #FF0000, got "red".');
    });
  });
});
