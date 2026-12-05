import { describe, it, expect } from 'vitest';
import SpotLayer from './SpotLayer.js';

describe('SpotLayer', () => {
  it('modifies the ScatterplotLayer fragment shader to support square spots', () => {
    const layer = new SpotLayer({ id: 'spots', data: [] });
    // getShaders reads the device type and default modules from the layer context.
    layer.context = { device: { type: 'webgl' }, defaultShaderModules: [] };
    const { fs, modules } = layer.getShaders();
    expect(modules.map(m => m.name)).toContain('spot');
    expect(fs).toContain('spot.isSquare > 0.5');
    expect(fs).toContain('max(abs(unitPosition.x), abs(unitPosition.y))');
  });

  it('defaults to circle spots', () => {
    const layer = new SpotLayer({ id: 'spots', data: [] });
    expect(layer.props.spotShape).toBe('circle');
  });
});
