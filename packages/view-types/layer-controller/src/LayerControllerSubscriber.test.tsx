import React from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { LayerControllerSubscriber } from './LayerControllerSubscriber.js';
import LayerController from './LayerController.js';

const setSegmentationLayerCallbacks = vi.fn();
const imageLayerCallbacks = [vi.fn(), vi.fn()];
const bitmaskLayer = { index: 0, colormap: null, opacity: 1, channels: [] };
const loader = { data: [{ labels: ['c', 'y', 'x'], shape: [1, 8, 8] }], channels: ['A'] };

vi.mock('@vitessce/vit-s', () => ({
  TitleInfo: ({ children }: { children: ReactNode }) => children,
  useReady: () => true,
  useClosestVitessceContainerSize: () => [100, 100],
  useWindowDimensions: () => ({ width: 100, height: 100 }),
  useImageData: () => [{ image: null }, 'success', [], null],
  useObsLocationsData: () => [{}, 'success', [], null],
  useObsSegmentationsData: () => [{
    obsSegmentations: { loaders: [loader], meta: [{ name: 'Cells' }] },
    obsSegmentationsType: 'bitmask',
  }, 'success', [], null],
  useCoordination: () => [{
    dataset: 'A',
    obsType: 'cell',
    spatialImageLayer: null,
    spatialSegmentationLayer: [bitmaskLayer],
    spatialPointLayer: null,
    spatialChannelsSortOrder: 'original',
  }, {}],
  useLoaders: () => ({}),
  useAuxiliaryCoordination: () => [
    { imageLayerCallbacks, segmentationLayerCallbacks: [] },
    { setSegmentationLayerCallbacks },
  ],
  useComponentLayout: () => [],
}));
vi.mock('./LayerController.js', () => ({ default: vi.fn(() => null) }));

const viewProps: ComponentProps<typeof LayerControllerSubscriber> = {
  uuid: 'layer-controller',
  coordinationScopes: {},
  coordinationScopesBy: {},
  theme: 'light',
  removeGridComponent: null,
  viewTypes: undefined,
  fileTypes: undefined,
  coordinationTypes: undefined,
  stores: undefined,
  areAnnotationsEditable: undefined,
  helpViewTypes: undefined,
};

describe('LayerControllerSubscriber', () => {
  it('sets the callbacks of bitmask layers among the segmentation layer callbacks', () => {
    render(<LayerControllerSubscriber {...viewProps} />);
    const props = vi.mocked(LayerController).mock.lastCall?.[0];
    if (!props) throw new Error('LayerController was not rendered');
    const callback = vi.fn();
    props.setImageLayerCallback(callback);
    expect(setSegmentationLayerCallbacks).toHaveBeenLastCalledWith([callback]);
  });
});
