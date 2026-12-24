import { describe, it, expect } from 'vitest';
import type { AccessorContext } from '@deck.gl/core';
import { deck } from '@vitessce/gl';
import { Spatial } from './Spatial.js';
import type { SpatialProps } from './Spatial.js';
import type {
  PointLayerValues, SegmentationChannelValues, SegmentationLayerValues, SpotLayerValues,
} from './types.js';

const props: SpatialProps = {
  uuid: 'spatial',
  theme: 'dark',
  viewState: { zoom: 0, target: [0, 0, 0] },
  setViewState: () => undefined,
  delegateHover: () => false,
  setTiledPointsLoadingProgress: () => undefined,
  imageLayerScopes: [],
  imageLayerCoordination: [{}, {}],
  imageChannelScopesByLayer: {},
  imageChannelCoordination: [{}, {}],
  segmentationLayerScopes: [],
  segmentationLayerCoordination: [{}, {}],
  segmentationChannelScopesByLayer: {},
  segmentationChannelCoordination: [{}, {}],
  spotLayerScopes: [],
  spotLayerCoordination: [{}, {}],
  pointLayerScopes: [],
  pointLayerCoordination: [{}, {}],
};

/** A Spatial instance with the given props, which is not mounted. */
function makeSpatial(nextProps: SpatialProps) {
  const spatial = new Spatial(nextProps);
  Object.assign(spatial, { props: nextProps });
  return spatial;
}

/** The accessor context of the first object of the binary data of a layer. */
function accessorContext(data: { length: number } | undefined): AccessorContext<unknown> {
  if (!data) {
    throw new Error('Expected the binary data of the layer.');
  }
  return { index: 0, data, target: [0, 0, 0, 0] };
}

describe('Spatial', () => {
  it('does not change the static color of polygon segmentations', () => {
    const spatialChannelColor = [10, 20, 30];
    const layerValues: SegmentationLayerValues = {
      fileUid: null,
      segmentationChannel: 'C',
      spatialLayerVisible: true,
      spatialLayerOpacity: 1,
    };
    const channelValues: SegmentationChannelValues = {
      obsType: 'cell',
      spatialTargetC: null,
      spatialChannelVisible: true,
      spatialChannelOpacity: 1,
      spatialChannelColor,
      spatialSegmentationFilled: true,
      spatialSegmentationStrokeWidth: 1,
      obsColorEncoding: 'spatialChannelColor',
      featureSelection: null,
      featureAggregationStrategy: null,
      featureValueColormap: 'plasma',
      featureValueColormapRange: [0, 1],
      obsSetColor: null,
      obsSetSelection: null,
      additionalObsSets: null,
      obsHighlight: null,
      tooltipsVisible: true,
      tooltipCrosshairsVisible: true,
      tooltipObsSetsMode: 'selected',
      legendVisible: true,
    };
    const layerData = {
      obsIndex: ['a'],
      obsSegmentations: { data: [[[0, 0], [1, 0], [1, 1]]], shape: [1, 3, 2] },
      obsSegmentationsType: 'polygon' as const,
    };
    const spatial = makeSpatial({ ...props, obsSegmentations: { L: layerData } });
    spatial.onUpdateSegmentationsData('L');
    const layer = spatial.createPolygonSegmentationLayer(
      'L', layerValues, ['C'], { C: channelValues }, layerData,
    );
    const { getFillColor, getLineColor } = layer?.props ?? {};
    if (typeof getFillColor !== 'function' || typeof getLineColor !== 'function') {
      throw new Error('Expected color accessor functions.');
    }
    const context = accessorContext(spatial.obsSegmentationsBinaryData.L);
    expect(getFillColor(null, context)).toEqual([10, 20, 30, 255]);
    expect(getLineColor(null, context)).toEqual([10, 20, 30, 0]);
    // The coordination value must stay an RGB color, as its schema requires.
    expect(spatialChannelColor).toEqual([10, 20, 30]);
  });

  it('does not recompute the spot colors when the set selection is unchanged', () => {
    const spotValues: SpotLayerValues = {
      obsType: 'spot',
      spatialLayerVisible: true,
      spatialLayerOpacity: 1,
      spatialSpotRadius: 1,
      spatialSpotShape: 'circle',
      spatialSpotFilled: true,
      spatialSpotStrokeWidth: 1,
      obsColorEncoding: 'cellSetSelection',
      featureSelection: null,
      featureAggregationStrategy: null,
      featureValueColormap: 'plasma',
      featureValueColormapRange: [0, 1],
      obsSetColor: [{ path: ['Clusters', 'A'], color: [255, 0, 0] }],
      obsSetSelection: [['Clusters', 'A']],
      additionalObsSets: null,
      spatialLayerColor: null,
      obsHighlight: null,
      tooltipsVisible: true,
      tooltipCrosshairsVisible: true,
      legendVisible: true,
    };
    const spatial = makeSpatial({
      ...props,
      spotLayerScopes: ['S'],
      spotLayerCoordination: [{ S: spotValues }, {}],
      obsSpotsSets: {
        S: {
          obsIndex: ['a', 'b'],
          obsSets: {
            version: '0.1.3',
            tree: [{ name: 'Clusters', children: [{ name: 'A', set: [['a', null]] }] }],
          },
          obsSetsMembership: new Map([['a', [['Clusters', 'A']]]]),
        },
      },
    });
    spatial.onUpdateSpotsSetsData('S');
    const spotColors = spatial.spotColors.S;
    expect(spotColors).toBeDefined();
    spatial.onUpdateSpotsSetsData('S');
    expect(spatial.spotColors.S).toBe(spotColors);
  });

  it('gets the fill and line colors of points colored by set selection', () => {
    const pointValues: PointLayerValues = {
      obsType: 'molecule',
      spatialLayerVisible: true,
      spatialLayerOpacity: 1,
      spatialLayerOpacityUnselected: 0.5,
      obsColorEncoding: 'cellSetSelection',
      featureColor: null,
      featureFilterMode: null,
      featureSelection: null,
      featureValueColormap: 'plasma',
      featureValueColormapRange: [0, 1],
      spatialLayerColor: null,
      obsHighlight: null,
      tooltipsVisible: true,
      tooltipCrosshairsVisible: true,
      legendVisible: true,
      spatialPointRadius: 2.5,
      spatialPointStrokeWidth: 1,
    };
    const spatial = makeSpatial({
      ...props,
      pointLayerScopes: ['P'],
      pointLayerCoordination: [{ P: pointValues }, {}],
      obsPoints: {
        P: {
          obsIndex: ['a', 'b'],
          obsPoints: { data: [new Float32Array([0, 1]), new Float32Array([0, 1])], shape: [2, 2] },
          featureIds: ['g1', 'g2'],
        },
      },
    });
    spatial.onUpdatePointsData('P');
    const layer = spatial.createPointLayer('P', pointValues);
    if (!(layer instanceof deck.ScatterplotLayer)) {
      throw new Error('Expected a (non-tiled) points layer.');
    }
    const { getFillColor, getLineColor } = layer.props;
    if (typeof getLineColor !== 'function') {
      throw new Error('Expected a line color accessor function.');
    }
    // The points are not colored by the set selection,
    // so the fill color is the default and only the line color is set.
    expect(getFillColor).toEqual([0, 0, 0, 255]);
    expect(getLineColor(null, accessorContext(spatial.obsPointsData.P))).toEqual([0, 0, 0, 0]);
  });

  it('gives points without feature IDs the default color when colored by feature', () => {
    const pointValues: PointLayerValues = {
      obsType: 'molecule',
      spatialLayerVisible: true,
      spatialLayerOpacity: 1,
      spatialLayerOpacityUnselected: 0.5,
      obsColorEncoding: 'randomByFeature',
      featureColor: null,
      featureFilterMode: null,
      featureSelection: null,
      featureValueColormap: 'plasma',
      featureValueColormapRange: [0, 1],
      spatialLayerColor: null,
      obsHighlight: null,
      tooltipsVisible: true,
      tooltipCrosshairsVisible: true,
      legendVisible: true,
      spatialPointRadius: 2.5,
      spatialPointStrokeWidth: 1,
    };
    const spatial = makeSpatial({
      ...props,
      pointLayerScopes: ['P'],
      pointLayerCoordination: [{ P: pointValues }, {}],
      obsPoints: {
        P: {
          obsIndex: ['a', 'b'],
          obsPoints: { data: [new Float32Array([0, 1]), new Float32Array([0, 1])], shape: [2, 2] },
        },
      },
    });
    spatial.onUpdatePointsData('P');
    const layer = spatial.createPointLayer('P', pointValues);
    if (!(layer instanceof deck.ScatterplotLayer)) {
      throw new Error('Expected a (non-tiled) points layer.');
    }
    const { getFillColor } = layer.props;
    if (typeof getFillColor !== 'function') {
      throw new Error('Expected a fill color accessor function.');
    }
    // The default color of the dark theme, at full opacity.
    expect(getFillColor(null, accessorContext(spatial.obsPointsData.P))).toEqual([50, 50, 50, 255]);
  });
});
