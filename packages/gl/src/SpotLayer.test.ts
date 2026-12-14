import { describe, it, expect } from 'vitest';
import type { LayerContext } from '@deck.gl/core';
import type { Device } from '@luma.gl/core';
import SpotLayer from './SpotLayer.js';

// getShaders only reads these members of the layer context.
type ShaderContext = Pick<LayerContext, 'defaultShaderModules'> & { device: Pick<Device, 'type'> };

describe('SpotLayer', () => {
  it('modifies the ScatterplotLayer fragment shader to support square spots', () => {
    const layer = new SpotLayer({ id: 'spots', data: [] });
    // getShaders reads the device type and default modules from the layer context.
    const context: ShaderContext = { device: { type: 'webgl' }, defaultShaderModules: [] };
    layer.context = context as LayerContext;
    const { fs, modules }: { fs: string; modules: { name: string }[] } = layer.getShaders();
    expect(modules.map(m => m.name)).toContain('spot');
    expect(fs).toContain('spot.isSquare > 0.5');
    expect(fs).toContain('max(abs(unitPosition.x), abs(unitPosition.y))');
  });

  it('defaults to circle spots', () => {
    const layer = new SpotLayer({ id: 'spots', data: [] });
    expect(layer.props.spotShape).toBe('circle');
  });
});
