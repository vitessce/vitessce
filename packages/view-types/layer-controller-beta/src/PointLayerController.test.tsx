import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import PointLayerController from './PointLayerController.js';
import type { PointLayerSetters, PointLayerValues } from './coordination-parameters.js';

const layerCoordination: PointLayerValues = {
  obsType: 'molecule',
  spatialLayerVisible: true,
  spatialLayerLabel: null,
  spatialLayerOpacity: 1,
  spatialLayerOpacityUnselected: 0.25,
  spatialSpotRadius: null,
  obsColorEncoding: 'spatialLayerColor',
  featureColor: null,
  featureFilterMode: null,
  featureSelection: null,
  featureValueColormap: 'plasma',
  featureValueColormapRange: [0, 1],
  spatialLayerColor: [255, 255, 255],
  tooltipsVisible: true,
  tooltipCrosshairsVisible: true,
  legendVisible: true,
  spatialPointStrokeWidth: 0,
  spatialPointRadius: 2.5,
};

const setLayerCoordination: PointLayerSetters = {
  setObsType: vi.fn(),
  setSpatialLayerVisible: vi.fn(),
  setSpatialLayerLabel: vi.fn(),
  setSpatialLayerOpacity: vi.fn(),
  setSpatialLayerOpacityUnselected: vi.fn(),
  setSpatialSpotRadius: vi.fn(),
  setObsColorEncoding: vi.fn(),
  setFeatureColor: vi.fn(),
  setFeatureFilterMode: vi.fn(),
  setFeatureSelection: vi.fn(),
  setFeatureValueColormap: vi.fn(),
  setFeatureValueColormapRange: vi.fn(),
  setSpatialLayerColor: vi.fn(),
  setTooltipsVisible: vi.fn(),
  setTooltipCrosshairsVisible: vi.fn(),
  setLegendVisible: vi.fn(),
  setSpatialPointStrokeWidth: vi.fn(),
  setSpatialPointRadius: vi.fn(),
};

describe('PointLayerController.tsx', () => {
  describe('<PointLayerController />', () => {
    it('labels the button of the layer options menu', () => {
      render(
        <PointLayerController
          theme="light"
          layerCoordination={layerCoordination}
          setLayerCoordination={setLayerCoordination}
          pointMatrixIndicesData={undefined}
          tiledPointsLoadingProgress={undefined}
          layerPerFeatureForPoints={false}
        />,
      );
      expect(screen.getByRole('button', { name: 'Open point layer options menu' })).toBeDefined();
    });
  });
});
