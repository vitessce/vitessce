/* eslint-disable no-unused-vars */
/* eslint-disable max-len */
import {
  shallowDiff,
  shallowDiffByLayer,
  shallowDiffByLayerWithKeys,
  shallowDiffByChannel,
  shallowDiffByChannelWithKeys,
  shallowDiffByLayerCoordination,
  shallowDiffByLayerCoordinationWithKeys,
  shallowDiffByChannelCoordination,
  shallowDiffByChannelCoordinationWithKeys,
} from '@vitessce/vit-s';

type LayerOpacityValues = {
  spatialLayerOpacity?: number | null;
  spatialLayerOpacityUnselected?: number | null;
  [key: string]: unknown;
};

/**
 * The subset of the memo dependencies that these functions read directly.
 * Other dependencies are only compared by reference, so they can have any shape.
 */
export type CustomEqualsDeps = {
  segmentationLayerScopes?: string[] | null;
  segmentationChannelScopesByLayer?: Record<string, string[]> | null;
  obsSegmentationsLocationsData?: Record<
    string,
    Record<string, { obsLocationsTilingType?: string; [key: string]: unknown } | null | undefined>
    | undefined
  > | null;
  segmentationLayerCoordination?: readonly [Record<string, LayerOpacityValues>, ...unknown[]];
  segmentationChannelCoordination?: readonly [
    Record<string, Record<string, { spatialChannelOpacity?: number | null; [key: string]: unknown }>>,
    ...unknown[],
  ];
  pointLayerScopes?: string[] | null;
  pointLayerCoordination?: readonly [Record<string, LayerOpacityValues>, ...unknown[]];
  imageLayerScopes?: string[] | null;
  imageChannelScopesByLayer?: Record<string, string[]> | null;
};

// We need a custom equality function, to handle the nested nature of the dependencies.
// We only want to trigger a re-render if the list of layers/channels themselves changed,
// or if the nested properties (but only those that the colors rely on) for any of them changed.
// Note: if additional properties become relevant for determining cell colors,
// this function will need to be updated to stay in sync with that logic.
export function customIsEqualForCellColors(prevDeps: CustomEqualsDeps, nextDeps: CustomEqualsDeps) {
  let forceUpdate = false;

  // We create curried variants so we don't have to constantly pass prevDeps and nextDeps.
  const curriedShallowDiff = (depName: string) => shallowDiff(prevDeps, nextDeps, depName);
  const curriedShallowDiffByLayer = (depName: string, scopeName: string) => shallowDiffByLayer(prevDeps, nextDeps, depName, scopeName);
  const curriedShallowDiffByChannel = (depName: string, firstName: string, secondName: string) => shallowDiffByChannel(prevDeps, nextDeps, depName, firstName, secondName);
  const curriedShallowDiffByChannelWithKeys = (depName: string, firstName: string, secondName: string, keys: string[]) => shallowDiffByChannelWithKeys(prevDeps, nextDeps, depName, firstName, secondName, keys);
  const curriedShallowDiffByLayerCoordination = (depName: string, layerScope: string) => shallowDiffByLayerCoordination(prevDeps, nextDeps, depName, layerScope);
  const curriedShallowDiffByLayerCoordinationWithKeys = (depName: string, layerScope: string, keys: string[]) => shallowDiffByLayerCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, keys);
  const curriedShallowDiffByChannelCoordination = (depName: string, layerScope: string, channelScope: string) => shallowDiffByChannelCoordination(prevDeps, nextDeps, depName, layerScope, channelScope);
  const curriedShallowDiffByChannelCoordinationWithKeys = (depName: string, layerScope: string, channelScope: string, keys: string[]) => shallowDiffByChannelCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, channelScope, keys);

  // Check if the theme changed, which could change the cell colors even if the underlying data didn't change.
  if (curriedShallowDiff('theme')) {
    forceUpdate = true;
  }
  if (curriedShallowDiff('csvLoaded')) {
    forceUpdate = true;
  }
  // A layer gained or lost its meshes (see meshLayerScopesKey).
  if (curriedShallowDiff('meshLayerScopesKey')) {
    forceUpdate = true;
  }

  // Segmentation sets data.
  if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(curriedShallowDiff)) {
    // Force update for all layers since the layerScopes array changed.
    forceUpdate = true;
  } else {
    // Iterate over layers and channels.
    nextDeps.segmentationLayerScopes?.forEach((layerScope) => {
      nextDeps.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        if (
          curriedShallowDiffByChannelWithKeys('obsSegmentationsSetsData', layerScope, channelScope, [
            'obsSets', 'obsIndex',
          ])
            || curriedShallowDiffByChannelWithKeys('obsSegmentationsColorsData', layerScope, channelScope, [
              'obsColorMap',
            ])
            || curriedShallowDiffByLayer('obsSegmentationsData', layerScope)
            || curriedShallowDiffByChannelCoordinationWithKeys('segmentationChannelCoordination', layerScope, channelScope, [
              'obsSetColor',
              'obsColorEncoding',
              'obsSetSelection',
              'additionalObsSets',
              'spatialChannelColor',
              'spatialChannelOpacity',
              'featureValueColormap',
              'featureValueColormapRange',
              'featureSelection',
              'featureAggregationStrategy',
              'spatialLayerOpacityUnselected',
            ])
            || curriedShallowDiffByChannel('segmentationMultiIndicesData', layerScope, channelScope)
            || curriedShallowDiffByChannel('segmentationMultiExpressionNormData', layerScope, channelScope)
        ) {
          forceUpdate = true;
        }
      });
    });
  }

  // Return "isEqual" value.
  // (If forceUpdate is true, then isEqual should be false to trigger a re-render.)
  return !forceUpdate;
}

export function customIsEqualForInitialViewerState(prevDeps: CustomEqualsDeps, nextDeps: CustomEqualsDeps) {
  let forceUpdate = false;

  // We create curried variants so we don't have to constantly pass prevDeps and nextDeps.
  const curriedShallowDiff = (depName: string) => shallowDiff(prevDeps, nextDeps, depName);
  const curriedShallowDiffByLayer = (depName: string, scopeName: string) => shallowDiffByLayer(prevDeps, nextDeps, depName, scopeName);
  const curriedShallowDiffByLayerWithKeys = (depName: string, scopeName: string, keys: string[]) => shallowDiffByLayerWithKeys(prevDeps, nextDeps, depName, scopeName, keys);
  const curriedShallowDiffByChannel = (depName: string, firstName: string, secondName: string) => shallowDiffByChannel(prevDeps, nextDeps, depName, firstName, secondName);
  const curriedShallowDiffByChannelWithKeys = (depName: string, firstName: string, secondName: string, keys: string[]) => shallowDiffByChannelWithKeys(prevDeps, nextDeps, depName, firstName, secondName, keys);
  const curriedShallowDiffByLayerCoordination = (depName: string, layerScope: string) => shallowDiffByLayerCoordination(prevDeps, nextDeps, depName, layerScope);
  const curriedShallowDiffByLayerCoordinationWithKeys = (depName: string, layerScope: string, keys: string[]) => shallowDiffByLayerCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, keys);
  const curriedShallowDiffByChannelCoordination = (depName: string, layerScope: string, channelScope: string) => shallowDiffByChannelCoordination(prevDeps, nextDeps, depName, layerScope, channelScope);
  const curriedShallowDiffByChannelCoordinationWithKeys = (depName: string, layerScope: string, channelScope: string, keys: string[]) => shallowDiffByChannelCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, channelScope, keys);

  if (['theme', 'showAxisLines', 'viewerDimensionsOverride', 'obsSetColumnsByName'].some(curriedShallowDiff)) {
    forceUpdate = true;
  }

  // Segmentation layers/channels.
  if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(curriedShallowDiff)) {
    // Force update for all layers since the layerScopes array changed.
    forceUpdate = true;
  } else {
    // Iterate over layers and channels.
    nextDeps.segmentationLayerScopes?.forEach((layerScope) => {
      if (
        curriedShallowDiffByLayer('obsSegmentationsData', layerScope)
          || curriedShallowDiffByLayerCoordinationWithKeys('segmentationLayerCoordination', layerScope, [
            'spatialLayerVisible',
          ])
      ) {
        forceUpdate = true;
      }
      nextDeps.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        if (
          curriedShallowDiffByChannelCoordinationWithKeys('segmentationChannelCoordination', layerScope, channelScope, [
            'spatialChannelVisible',
          ])
          || curriedShallowDiffByChannel('obsSegmentationsLocationsData', layerScope, channelScope)
        ) {
          forceUpdate = true;
        }
        // The implicit centroids layer (if any) derives its shader from the
        // segmentation layer/channel coordination values.
        const hasCentroids = nextDeps.obsSegmentationsLocationsData
          ?.[layerScope]?.[channelScope]?.obsLocationsTilingType === 'neuroglancer';
        if (hasCentroids) {
          const getOpacity = (deps: CustomEqualsDeps) => (
            (deps?.segmentationLayerCoordination?.[0]?.[layerScope]?.spatialLayerOpacity ?? 1.0)
            * (deps?.segmentationChannelCoordination?.[0]?.[layerScope]?.[channelScope]
              ?.spatialChannelOpacity ?? 1.0)
          );
          const keysChanged = curriedShallowDiffByChannelCoordinationWithKeys('segmentationChannelCoordination', layerScope, channelScope, [
            'spatialChannelColor',
            'obsColorEncoding',
            'featureValueColormap',
            'featureValueColormapRange',
            'obsSetColor',
            'obsSetSelection',
            'additionalObsSets',
            'spatialSegmentationStrokeWidth',
            'spatialPointProjectionSpacing',
            'spatialPointStrokeWidth',
            'spatialPointRadius',
            'spatialCentroidsVisible',
            'spatialLayerOpacityUnselected',
          ]);
          const opacityChanged = Math.abs(getOpacity(prevDeps) - getOpacity(nextDeps)) >= 0.05;
          // The obsSets tree is needed to map selected sets onto annotation properties.
          const setsChanged = curriedShallowDiffByChannel('obsSegmentationsSetsData', layerScope, channelScope);
          if (keysChanged || opacityChanged || setsChanged) {
            forceUpdate = true;
          }
        }
      });
    });
  }

  // Point layers.
  if (curriedShallowDiff('pointLayerScopes')) {
    // Force update for all layers since the layerScopes array changed.
    forceUpdate = true;
  } else {
    // Iterate over layers and channels.
    nextDeps.pointLayerScopes?.forEach((layerScope) => {
      const prevLayer = prevDeps?.pointLayerCoordination?.[0]?.[layerScope];
      const nextLayer = nextDeps?.pointLayerCoordination?.[0]?.[layerScope];

      const dataChanged = curriedShallowDiffByLayer('obsPointsData', layerScope)
        || curriedShallowDiffByLayer('pointMultiIndicesData', layerScope);
      const keysChanged = curriedShallowDiffByLayerCoordinationWithKeys('pointLayerCoordination', layerScope, [
        'spatialLayerVisible',
        'obsColorEncoding',
        'spatialLayerColor',
        'featureSelection',
        'featureFilterMode',
        'featureColor',
        'spatialPointStrokeWidth',
        'featureValueColormap',
        'featureValueColormapRange',
        'obsSetColor',
        'obsSetSelection',
        'additionalObsSets',
        'spatialPointProjectionSpacing',
        'spatialPointRadius',
      ]);
      const opacityChanged = Math.abs(
        (prevLayer?.spatialLayerOpacity ?? 1.0) - (nextLayer?.spatialLayerOpacity ?? 1.0),
      ) >= 0.05;
      const unselectedChanged = Math.abs(
        (prevLayer?.spatialLayerOpacityUnselected ?? 0.25)
        - (nextLayer?.spatialLayerOpacityUnselected ?? 0.25),
      ) >= 0.05;

      if (dataChanged || keysChanged || opacityChanged || unselectedChanged) {
        forceUpdate = true;
      }
    });
  }
  // Image layers/channels.
  if (['imageLayerScopes', 'imageChannelScopesByLayer'].some(curriedShallowDiff)) {
    forceUpdate = true;
  } else {
    nextDeps.imageLayerScopes?.forEach((layerScope) => {
      if (
        curriedShallowDiffByLayer('imageData', layerScope)
        || curriedShallowDiffByLayer('imageUrls', layerScope)
        || curriedShallowDiffByLayerCoordinationWithKeys('imageLayerCoordination', layerScope, [
          'spatialLayerVisible',
          'spatialLayerOpacity',
          'spatialLayerTransparentColor',
          'volumetricRenderingAlgorithm',
        ])
      ) {
        forceUpdate = true;
      }
      nextDeps.imageChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        if (curriedShallowDiffByChannelCoordinationWithKeys('imageChannelCoordination', layerScope, channelScope, [
          'spatialTargetC',
          'spatialChannelVisible',
          'spatialChannelColor',
          'spatialChannelWindow',
          'spatialChannelOpacity',
        ])) {
          forceUpdate = true;
        }
      });
    });
  }
  // Return "isEqual" value.
  // (If forceUpdate is true, then isEqual should be false to trigger a re-render.)
  return !forceUpdate;
}
