import React from 'react';
import type { ComponentProps } from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
  render, screen, fireEvent, waitFor,
} from '@testing-library/react';
import { imageLayerObj } from '@vitessce/schemas';
import LayerController from './LayerController.js';
import type { ImageLayer, LayerLoader } from './types.js';

// A 2-channel image with a z-stack of 2, so that 3D can be turned on.
const source = {
  labels: ['t', 'c', 'z', 'y', 'x'],
  shape: [1, 2, 2, 8, 8],
  dtype: 'Uint8',
  getRaster: vi.fn(async () => ({ data: Uint8Array.from({ length: 64 }, (_, i) => i) })),
};
const loader: LayerLoader = { data: [source], channels: ['A', 'B'] };

const layer: ImageLayer = {
  index: 0,
  colormap: null,
  opacity: 1,
  channels: [{
    selection: { t: 0, c: 0, z: 0 }, color: [255, 0, 0], slider: [0, 10], visible: true,
  }],
};

function renderController(props: Partial<ComponentProps<typeof LayerController>> = {}) {
  const handleLayerChange = vi.fn();
  render(
    <LayerController
      layer={layer}
      name="Image"
      loader={loader}
      theme="light"
      handleLayerRemove={vi.fn()}
      handleLayerChange={handleLayerChange}
      shouldShowTransparentColor
      shouldShowDomain
      shouldShowColormap
      ChannelController={() => null}
      setViewState={vi.fn()}
      disable3d={false}
      setImageLayerCallback={vi.fn()}
      setAreLayerChannelsLoading={vi.fn()}
      areLayerChannelsLoading={[false]}
      disabled={false}
      spatialHeight={100}
      spatialWidth={100}
      shouldShowRemoveLayerButton={false}
      channelsSortOrder="original"
      setChannelsSortOrder={vi.fn()}
      {...props}
    />,
  );
  return handleLayerChange;
}

describe('LayerController', () => {
  it('adds a channel to a layer without a domain type', async () => {
    // The domain type is optional in the view config.
    const handleLayerChange = renderController();
    fireEvent.click(screen.getByRole('button', { name: 'Add Channel' }));
    await waitFor(() => expect(handleLayerChange).toHaveBeenCalled());
    expect(handleLayerChange.mock.lastCall?.[0].channels).toHaveLength(2);
  });

  it('keeps the layer valid for the view config when switching from 3D to 2D', async () => {
    const handleLayerChange = renderController({
      layer: { ...layer, use3d: true, resolution: 0 },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Resolution selector' }), {
      target: { value: '2D' },
    });
    await waitFor(() => expect(handleLayerChange).toHaveBeenCalled());
    const newLayer = handleLayerChange.mock.lastCall?.[0];
    expect(newLayer.use3d).toBe(false);
    expect(imageLayerObj.safeParse([newLayer]).error).toBeUndefined();
  });

  it('offsets the value label of the opacity slider', () => {
    renderController();
    const valueLabel = screen.getByRole('slider', { name: 'Layer opacity slider' })
      .closest('.MuiSlider-root')?.querySelector('.MuiSlider-valueLabel');
    if (!valueLabel) throw new Error('No value label');
    expect(getComputedStyle(valueLabel).marginTop).toEqual('7px');
  });

  it('truncates a long layer name with an ellipsis', () => {
    const name = 'A very long image layer name that does not fit in the layer controller';
    renderController({ name });
    const nameBox = screen.getByTitle(name);
    expect(getComputedStyle(nameBox)).toMatchObject({
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      textOverflow: 'ellipsis',
    });
    // The name and the visibility icon stay on one row, so the name shrinks instead of wrapping.
    if (!nameBox.parentElement) throw new Error('No name row');
    expect(getComputedStyle(nameBox.parentElement).flexWrap).toEqual('nowrap');
  });
});
