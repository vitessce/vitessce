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

// We need a custom equality function, to handle the nested nature of the dependencies.
// We only want to trigger a re-render if the list of layers/channels themselves changed,
// or if the nested properties (but only those that the colors rely on) for any of them changed.
// Note: if additional properties become relevant for determining cell colors,
// this function will need to be updated to stay in sync with that logic.
export function customIsEqualForCellColors(prevDeps, nextDeps) {
  let forceUpdate = false;

  // We create curried variants so we don't have to constantly pass prevDeps and nextDeps.
  const curriedShallowDiff = depName => shallowDiff(prevDeps, nextDeps, depName);
  const curriedShallowDiffByLayer = (depName, scopeName) => shallowDiffByLayer(prevDeps, nextDeps, depName, scopeName);
  const curriedShallowDiffByChannel = (depName, firstName, secondName) => shallowDiffByChannel(prevDeps, nextDeps, depName, firstName, secondName);
  const curriedShallowDiffByChannelWithKeys = (depName, firstName, secondName, keys) => shallowDiffByChannelWithKeys(prevDeps, nextDeps, depName, firstName, secondName, keys);
  const curriedShallowDiffByLayerCoordination = (depName, layerScope) => shallowDiffByLayerCoordination(prevDeps, nextDeps, depName, layerScope);
  const curriedShallowDiffByLayerCoordinationWithKeys = (depName, layerScope, keys) => shallowDiffByLayerCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, keys);
  const curriedShallowDiffByChannelCoordination = (depName, layerScope, channelScope) => shallowDiffByChannelCoordination(prevDeps, nextDeps, depName, layerScope, channelScope);
  const curriedShallowDiffByChannelCoordinationWithKeys = (depName, layerScope, channelScope, keys) => shallowDiffByChannelCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, channelScope, keys);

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

export function customIsEqualForInitialViewerState(prevDeps, nextDeps) {
  let forceUpdate = false;

  // We create curried variants so we don't have to constantly pass prevDeps and nextDeps.
  const curriedShallowDiff = depName => shallowDiff(prevDeps, nextDeps, depName);
  const curriedShallowDiffByLayer = (depName, scopeName) => shallowDiffByLayer(prevDeps, nextDeps, depName, scopeName);
  const curriedShallowDiffByLayerWithKeys = (depName, scopeName, keys) => shallowDiffByLayerWithKeys(prevDeps, nextDeps, depName, scopeName, keys);
  const curriedShallowDiffByChannel = (depName, firstName, secondName) => shallowDiffByChannel(prevDeps, nextDeps, depName, firstName, secondName);
  const curriedShallowDiffByChannelWithKeys = (depName, firstName, secondName, keys) => shallowDiffByChannelWithKeys(prevDeps, nextDeps, depName, firstName, secondName, keys);
  const curriedShallowDiffByLayerCoordination = (depName, layerScope) => shallowDiffByLayerCoordination(prevDeps, nextDeps, depName, layerScope);
  const curriedShallowDiffByLayerCoordinationWithKeys = (depName, layerScope, keys) => shallowDiffByLayerCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, keys);
  const curriedShallowDiffByChannelCoordination = (depName, layerScope, channelScope) => shallowDiffByChannelCoordination(prevDeps, nextDeps, depName, layerScope, channelScope);
  const curriedShallowDiffByChannelCoordinationWithKeys = (depName, layerScope, channelScope, keys) => shallowDiffByChannelCoordinationWithKeys(prevDeps, nextDeps, depName, layerScope, channelScope, keys);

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
          const getOpacity = deps => (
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
