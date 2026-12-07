/* eslint-disable no-unused-vars */
/* eslint-disable prefer-destructuring */
import React, { forwardRef } from 'react';
import { isEqual } from 'lodash-es';
import { Matrix4 } from 'math.gl';
import {
  deck, viv, getSelectionLayer, ScaledExpressionExtension, AnnotationLayer, SpotLayer,
  ScaleBarLayer,
} from '@vitessce/gl';
import { filterSelection } from '@vitessce/spatial-utils';
import { PALETTE, getDefaultColor } from '@vitessce/utils';
import {
  setObsSelection as setObsSelectionHelper,
  treeToCellSetColorIndicesBySetNames,
  mergeObsSets,
  getCellColors,
} from '@vitessce/sets-utils';
import { AbstractSpatialOrScatterplot, createQuadTree } from '@vitessce/scatterplot';
import { CoordinationType, ViewType } from '@vitessce/constants-internal';
import { log } from '@vitessce/globals';
import { getLayerLoaderTuple, isLayerVisible, renderSubBitmaskLayers } from './utils.js';

const POINT_LAYER_PREFIX = 'point-layer-';
const SPOT_LAYER_PREFIX = 'spot-layer-';
const SEGMENTATION_LAYER_PREFIX = 'segmentation-layer-';
const IMAGE_LAYER_PREFIX = 'image-layer-';
const VOLUME_LAYER_PREFIX = 'volume-layer-';

const AUTO_HIGHLIGHT = false;

// A camera snapshot in 3D rendering mode indicates that
// the view is synced with a Neuroglancer view.
const isNeuroglancerSynced = (spatialRenderingMode, spatialCameraSnapshot) => (
  spatialRenderingMode === '3D' && Boolean(spatialCameraSnapshot)
);

const VIV_RENDERING_MODES = {
  maximumIntensityProjection: 'Maximum Intensity Projection',
  minimumIntensityProjection: 'Minimum Intensity Projection',
  additive: 'Additive',
};

// Default getter function props.
const makeDefaultGetCellColors = (cellColors, obsIndex, theme) => (object, { index }) => {
  const [r, g, b, a] = (
    cellColors && obsIndex && cellColors.get(obsIndex[index])
  ) || getDefaultColor(theme);
  return [r, g, b, 255 * (a || 1)];
};
const makeDefaultGetCellColorsFromIndices = (
  setColorObj, obsIndex, theme,
) => (object, { index }) => {
  // setColorIndices is a JS Map() from cell ID to color index.
  // setColors is an array of { path, color: [r, g, b] }.
  const { setColorIndices, setColors } = setColorObj || {};
  const [r, g, b, a] = (
    setColorIndices && obsIndex && setColors?.[setColorIndices?.get(obsIndex[index])]?.color
  ) || getDefaultColor(theme);
  return [r, g, b, 255 * (a || 1)];
};
const makeDefaultGetCellIsSelected = (cellSelection) => {
  if (cellSelection) {
    // For performance, convert the Array to a Set instance.
    // Set.has() is faster than Array.includes().
    const cellSelectionSet = new Set(cellSelection);
    return cellEntry => (cellSelectionSet.has(cellEntry[0]) ? 1.0 : 0.0);
  }
  return () => 0.0;
};
const makeDefaultGetObsCoords = obsLocations => i => ([
  obsLocations.data[0][i],
  obsLocations.data[1][i],
  0,
]);

function getVivLayerExtensions(use3d, colormap, renderingMode) {
  if (use3d) {
    // Is 3d
    if (colormap) {
      // Colormap: use AdditiveColormap extensions
      if (renderingMode === 'minimumIntensityProjection') {
        return [new viv.AdditiveColormap3DExtensions.MinimumIntensityProjectionExtension()];
      }
      if (renderingMode === 'maximumIntensityProjection') {
        return [new viv.AdditiveColormap3DExtensions.MaximumIntensityProjectionExtension()];
      }
      return [new viv.AdditiveColormap3DExtensions.AdditiveBlendExtension()];
    }
    // No colormap: use ColorPalette extensions
    if (renderingMode === 'minimumIntensityProjection') {
      return [new viv.ColorPalette3DExtensions.MinimumIntensityProjectionExtension()];
    }
    if (renderingMode === 'maximumIntensityProjection') {
      return [new viv.ColorPalette3DExtensions.MaximumIntensityProjectionExtension()];
    }
    return [new viv.ColorPalette3DExtensions.AdditiveBlendExtension()];
  }
  // Not 3d
  if (colormap) {
    return [new viv.AdditiveColormapExtension()];
  }
  return [new viv.ColorPaletteExtension()];
}


/**
 * React component which expresses the spatial relationships between cells and molecules.
 * @param {object} props
 * @param {string} props.uuid A unique identifier for this component,
 * used to determine when to show tooltips vs. crosshairs.
 * @param {number} props.height Height of the DeckGL canvas, used when
 * rendering the scale bar layer.
 * @param {number} props.width Width of the DeckGL canvas, used when
 * rendering the scale bar layer.
 * @param {object} props.viewState The DeckGL viewState object.
 * @param {function} props.setViewState A handler for updating the DeckGL
 * viewState object.
 * @param {object} props.molecules Molecules data.
 * @param {object} props.cells Cells data.
 * @param {object} props.neighborhoods Neighborhoods data.
 * @param {number} props.lineWidthScale Width of cell border in view space (deck.gl).
 * @param {number} props.lineWidthMaxPixels Max width of the cell border in pixels (deck.gl).
 * @param {object} props.cellColors Map from cell IDs to colors [r, g, b].
 * @param {function} props.getCellCoords Getter function for cell coordinates
 * (used by the selection layer).
 * @param {function} props.getCellColor Getter function for cell color as [r, g, b] array.
 * @param {function} props.getCellPolygon Getter function for cell polygons.
 * @param {function} props.getCellIsSelected Getter function for cell layer isSelected.
 * @param {function} props.getMoleculeColor
 * @param {function} props.getMoleculePosition
 * @param {function} props.getNeighborhoodPolygon
 * @param {function} props.updateViewInfo Handler for DeckGL viewport updates,
 * used when rendering tooltips and crosshairs.
 * @param {function} props.onCellClick Getter function for cell layer onClick.
 * @param {string} props.theme "light" or "dark" for the vitessce theme
 */
class Spatial extends AbstractSpatialOrScatterplot {
  constructor(props) {
    super(props);

    // To avoid storing large arrays/objects
    // in React state, this component
    // uses instance variables.
    // All instance variables used in this class:
    this.obsSegmentationsData = {}; // Keys: segmentationLayer scopes
    this.obsSegmentationsQuadTree = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.obsSpotsData = {}; // Keys: spotLayer scopes
    this.obsSpotsQuadTree = {}; // Keys: spotLayer scopes
    this.obsPointsData = {}; // Keys: pointLayer scopes
    this.obsPointsQuadTree = {}; // Keys: pointLayer scopes
    this.obsPointsLoadingStatus = {}; // Keys: tile indices

    this.imageLayers = [];
    this.obsSegmentationsLayers = [];
    this.obsSpotsLayers = [];
    this.obsPointsLayers = [];
    this.annotationLayer = null;

    this.obsPointsLabelsData = {}; // Keys: pointLayer scopes.

    this.spotToMatrixIndexMap = {}; // Keys: spotLayer scopes
    this.spotColors = {}; // Keys: spotLayer scopes
    this.spotExpressionGetters = {}; // Keys: spotLayer scopes
    this.prevSpotSetColor = {}; // Keys: spotLayer scopes. Used for diffing.
    this.prevSpotSetSelection = {}; // Keys: spotLayer scopes. Used for diffing.

    this.segmentationToMatrixIndexMap = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.segmentationToMatrixIndexArr = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.segmentationColors = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.segmentationExpressionGetters = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.prevSegmentationSetColor = {}; // Keys: segmentationLayer.segmentationChannel scopes
    this.prevSegmentationSetSelection = {}; // Keys: segmentationLayer.segmentationChannel scopes

    this.imageLayerLoaderSelections = {};
    this.segmentationLayerLoaderSelections = {};

    // TODO: are these color arrays/textures used?
    // Better for the bitmask layer when there is no color data to use this.
    // 2048 is best for performance and for stability (4096 texture size is not always supported).
    this.randomColorData = {
      data: new Uint8Array(2048 * 2048 * 3)
        .map((_, j) => (j < 4 ? 0 : Math.round(255 * Math.random()))),
      // This buffer should be able to hold colors for 2048 x 2048 ~ 4 million cells.
      height: 2048,
      width: 2048,
    };
    this.color = { ...this.randomColorData };
    this.expression = {
      data: new Uint8Array(2048 * 2048),
      // This buffer should be able to hold colors for 2048 x 2048 ~ 4 million cells.
      height: 2048,
      width: 2048,
    };

    // Initialize data and layers.
    this.onUpdateAllSegmentationsData();
    this.onUpdateAllSegmentationsLocationsData();
    this.onUpdateAllSegmentationsSetsData();
    this.onUpdateAllSegmentationsIndexData();
    this.onUpdateAllSegmentationsExpressionData();
    this.onUpdateSegmentationsLayer();
    this.onUpdateAllPointsData();
    this.onUpdatePointsLayer();
    this.onUpdateAllSpotsData();
    this.onUpdateAllSpotsSetsData();
    this.onUpdateAllSpotsIndexData();
    this.onUpdateAllSpotsExpressionData();
    this.onUpdateSpotsLayer();
    this.onUpdateImages();
    this.onUpdateAnnotationLayer();
  }

  createPolygonSegmentationLayer(
    layerScope, layerCoordination, channelScopes, channelCoordinations,
    layerObsSegmentations, layerFeatureValues,
  ) {
    const { theme, delegateHover } = this.props;
    const layerVisible = layerCoordination[CoordinationType.SPATIAL_LAYER_VISIBLE];
    const layerOpacity = layerCoordination[CoordinationType.SPATIAL_LAYER_OPACITY];

    // Assume there is a single channel for polygon-based segmentations.
    if (!channelScopes.length === 1) {
      return null;
    }
    const channelScope = channelScopes[0];
    const channelCoordination = channelCoordinations[channelScope];
    if (!channelCoordination) {
      return null;
    }

    const {
      obsColorEncoding,
      spatialChannelColor,
      spatialChannelOpacity,
      spatialChannelVisible,
      spatialSegmentationFilled,
      spatialSegmentationStrokeWidth,
      featureValueColormap,
      featureValueColormapRange,
    } = channelCoordination;

    const { obsIndex } = layerObsSegmentations;
    const layerData = this.obsSegmentationsData?.[layerScope];

    const layerColors = this.segmentationColors?.[layerScope]?.[channelScope];
    const getExpressionValue = this.segmentationExpressionGetters?.[layerScope]?.[channelScope];

    const visible = layerVisible && spatialChannelVisible;
    const opacity = layerOpacity * spatialChannelOpacity;

    const isStaticColor = obsColorEncoding === 'spatialChannelColor';
    const staticColor = Array.isArray(spatialChannelColor) && spatialChannelColor.length >= 3
      ? spatialChannelColor
      : getDefaultColor(theme);

    const getCellColor = makeDefaultGetCellColorsFromIndices(layerColors, obsIndex, theme);
    const getPolygon = (object, { index, data }) => data.src.obsSegmentations.data[index];

    return new deck.PolygonLayer({
      // We do not include channelScope in the ID so that it matches the ID
      // of the equivalent bitmask-based segmentation layer. We also assume
      // only one polygon-based segmentation channel per layer.
      id: `${SEGMENTATION_LAYER_PREFIX}${layerScope}`,
      data: layerData,
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      pickable: true,
      autoHighlight: AUTO_HIGHLIGHT,
      filled: true,
      stroked: !spatialSegmentationFilled,
      backgroundColor: [0, 0, 0],
      // isSelected: getCellIsSelected,
      getPolygon,
      getFillColor: (object, { index }) => {
        const color = isStaticColor ? staticColor : getCellColor(object, { index });
        color[3] = spatialSegmentationFilled ? opacity * 255 : 0;
        return color;
      },
      getLineColor: (object, { index }) => {
        const color = isStaticColor ? staticColor : getCellColor(object, { index });
        color[3] = spatialSegmentationFilled ? 0 : opacity * 255;
        return color;
      },
      onClick: (info) => {
        /* if (onCellClick) {
          onCellClick(info);
        } */
      },
      onHover: info => delegateHover(info, 'segmentation-polygon', layerScope),
      visible,
      opacity,
      getLineWidth: !spatialSegmentationFilled ? spatialSegmentationStrokeWidth : 0,
      // lineWidthScale,
      // lineWidthMaxPixels,
      getExpressionValue,
      extensions: [new ScaledExpressionExtension()],
      colorScaleLo: featureValueColormapRange[0],
      colorScaleHi: featureValueColormapRange[1],
      isExpressionMode: obsColorEncoding === 'geneSelection',
      colormap: featureValueColormap,
      updateTriggers: {
        getFillColor: [
          opacity,
          spatialSegmentationFilled,
          obsColorEncoding,
          staticColor,
          layerColors,
        ],
        getLineColor: [
          opacity,
          spatialSegmentationFilled,
          obsColorEncoding,
          staticColor,
          layerColors,
        ],
        getExpressionValue: [getExpressionValue],
        /*
        getLineWidth: [stroked],
        isSelected: cellSelection,
        getFillColor: [opacity, cellColorEncoding, cellSelection, cellColors],
        getLineColor: [cellColorEncoding, cellSelection, cellColors],
        getPolygon: [radius],
        */
      },
    });
  }

  createSpotLayer(layerScope, layerCoordination, layerObsSpots, layerFeatureData) {
    const {
      theme,
      delegateHover,
    } = this.props;

    const cellColors = this.spotColors[layerScope];
    const getExpressionValue = this.spotExpressionGetters[layerScope];
    const obsIndex = layerObsSpots?.obsIndex;

    const getSpotColor = makeDefaultGetCellColors(cellColors, obsIndex, theme);
    const {
      spatialLayerVisible,
      spatialLayerOpacity,
      spatialSpotRadius,
      spatialSpotShape,
      spatialSpotFilled,
      spatialSpotStrokeWidth,
      obsColorEncoding,
      featureValueColormap,
      featureValueColormapRange,
      spatialLayerColor,
    } = layerCoordination;

    const isStaticColor = obsColorEncoding === 'spatialLayerColor';
    const staticColor = Array.isArray(spatialLayerColor) && spatialLayerColor.length === 3
      ? spatialLayerColor
      : getDefaultColor(theme);

    return new SpotLayer({
      id: `${SPOT_LAYER_PREFIX}${layerScope}`,
      data: this.obsSpotsData[layerScope],
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      pickable: true,
      autoHighlight: AUTO_HIGHLIGHT,
      opacity: spatialLayerOpacity,
      filled: spatialSpotFilled,
      stroked: !spatialSpotFilled,
      getLineWidth: !spatialSpotFilled ? spatialSpotStrokeWidth : 0,
      visible: spatialLayerVisible,
      getRadius: spatialSpotRadius,
      spotShape: spatialSpotShape,
      getPosition: (object, { data, index, target }) => {
        // eslint-disable-next-line no-param-reassign
        target[0] = data.src.obsSpots.data[0][index];
        // eslint-disable-next-line no-param-reassign
        target[1] = data.src.obsSpots.data[1][index];
        // eslint-disable-next-line no-param-reassign
        target[2] = 0;
        return target;
      },
      getLineColor: isStaticColor ? staticColor : getSpotColor,
      getFillColor: isStaticColor ? staticColor : getSpotColor,
      onHover: info => delegateHover(info, 'spot', layerScope),
      // Expression color mapping extension props
      extensions: [new ScaledExpressionExtension()],
      getExpressionValue,
      colorScaleLo: featureValueColormapRange[0],
      colorScaleHi: featureValueColormapRange[1],
      isExpressionMode: obsColorEncoding === 'geneSelection',
      colormap: featureValueColormap,

      updateTriggers: {
        getRadius: [spatialSpotRadius],
        getExpressionValue,
        getFillColor: [obsColorEncoding, cellColors, staticColor],
        getLineColor: [obsColorEncoding, cellColors, staticColor],
      },
    });
  }

  createPointLayer(layerScope, layerCoordination, layerObsPoints) {
    const {
      theme,
      delegateHover,
      targetZ,
      pointMatrixIndices,
      setTiledPointsLoadingProgress,
    } = this.props;

    const {
      spatialLayerVisible,
      spatialLayerOpacity,
      obsColorEncoding,
      spatialLayerColor,
      featureSelection,
      featureFilterMode,
      featureColor,
      spatialLayerOpacityUnselected,
      spatialPointRadius,
      spatialPointStrokeWidth,
    } = layerCoordination;

    const pointRadius = spatialPointRadius ?? 2.5;
    const pointRadiusMaxPixels = pointRadius * 0.6;
    const pointLineWidth = spatialPointStrokeWidth ?? 0.0;
    const pointLineColor = [0, 0, 0];
    const arePointsStroked = pointLineWidth > 0.0;

    // Obtain the numeric indices of the selected features, to use for filtering.
    // Note: this assumes that the feature names have been mapped to indices,
    // relative to the corresponding sdata.tables[table].var.index
    // (of the table that annotates the points).
    const pointFeatureIndex = pointMatrixIndices?.[layerScope]?.featureIndex;

    let featureIndices = [];
    if (Array.isArray(featureSelection) && featureSelection.length >= 1) {
      if (pointFeatureIndex) {
        featureIndices = featureSelection
          .map(geneName => pointFeatureIndex.indexOf(geneName))
          .filter(i => i >= 0);
      }
    }

    const staticColor = (
      Array.isArray(spatialLayerColor) && spatialLayerColor.length === 3
        ? spatialLayerColor
        : getDefaultColor(theme)
    );
    const defaultColor = getDefaultColor(theme);

    // Coloring cases:
    // - spatialLayerColor: one color for all points.
    //   consider all as selected when featureSelection is null.
    // - spatialLayerColor with featureSelection: one color for
    //   all selected points, default color for unselected points
    // - spatialLayerColor with featureSelection and
    //   featureFilterMode 'featureSelection': one color for selected points,
    //   do not show unselected points

    // - geneSelection: use colors from "featureColor".
    //   consider all as selected when featureSelection is null.
    // - geneSelection with featureSelection: use colors from
    //   "featureColor" (array of { name, color: [r, g, b] }) for
    //   selected features, default color for unselected points
    // - geneSelection with featureFilterMode 'featureSelection': use colors
    //   from "featureColor" for selected features,
    //   do not show unselected points

    // - randomByFeature: random color for each feature
    //   (deterministic based on feature index).
    //   consider all as selected when featureSelection is null.
    // - randomByFeature with preferFeatureColor: use colors from
    //   "featureColor" (array of { name, color: [r, g, b] }) where
    //   available, and random colors otherwise.
    // - randomByFeature with featureSelection: random color for
    //   selected features, default color for unselected points
    // - randomByFeature with featureSelection and
    //   featureFilterMode 'featureSelection': random color for
    //   selected features, do not show unselected points

    // - random: random color for each point
    //   (deterministic based on point index).
    //   consider all as selected when featureSelection is null.
    // - random with preferFeatureColor: use colors from "featureColor"
    //   (array of { name, color: [r, g, b] }) where available,
    //   and random colors otherwise.
    // - random with featureSelection: random color for selected points,
    //   default color for unselected points
    // - random with featureSelection and
    //   featureFilterMode 'featureSelection': random color for selected
    //   points, do not show unselected points

    let getFillColor = null;
    const hasFeatureSelection = (
      Array.isArray(featureSelection) && featureSelection.length > 0
    );
    const showUnselected = featureFilterMode !== 'featureSelection';

    const layerOpacity = spatialLayerOpacity ?? 1.0;

    // If multiple features are selected, we cannot depend on the filterExtension
    // until we have a deck.gl version that supports filtering by multiple categories.
    // So we handle the filtering logic in getFillColor by providing an alpha value.
    const hasMultipleFeaturesSelected = (
      Array.isArray(featureIndices) && featureIndices.length > 1
    );

    if (obsColorEncoding === 'spatialLayerColor') {
      // Case 1: spatialLayerColor.
      getFillColor = (object, { index, data, target }) => {
        // TODO: is the index still correct when using the filter extension? or are they shifted?
        if (
          !hasFeatureSelection
          || featureIndices.includes(data.src.featureIndices[index])
        ) {
          // eslint-disable-next-line no-param-reassign
          target[0] = staticColor[0];
          // eslint-disable-next-line no-param-reassign
          target[1] = staticColor[1];
          // eslint-disable-next-line no-param-reassign
          target[2] = staticColor[2];

          const featureName = pointFeatureIndex?.[data.src.featureIndices[index]];
          const featureColorAndOpacityMatch = Array.isArray(featureColor)
            ? featureColor.find(fc => fc.name === featureName)
            : null;
          const featureOpacity = featureColorAndOpacityMatch?.opacity ?? 1.0;
          // eslint-disable-next-line no-param-reassign
          target[3] = Math.round(layerOpacity * featureOpacity * 255);
          return target;
        }
        if (!showUnselected) {
          if (hasMultipleFeaturesSelected) {
            // eslint-disable-next-line no-param-reassign
            target[3] = 0; // Hide the point by setting alpha to 0.
          }
          // Bail out early.
          return target;
        }
        // This is not the selected feature,
        // but we are showing unselected points.
        // eslint-disable-next-line no-param-reassign
        target[0] = defaultColor[0];
        // eslint-disable-next-line no-param-reassign
        target[1] = defaultColor[1];
        // eslint-disable-next-line no-param-reassign
        target[2] = defaultColor[2];
        // eslint-disable-next-line no-param-reassign
        target[3] = layerOpacity * spatialLayerOpacityUnselected * 255;
        return target;
      };
    } else if (obsColorEncoding === 'geneSelection') {
      // Case 2: geneSelection.
      getFillColor = (object, { index, data, target }) => {
        if (!hasFeatureSelection) {
          // No feature selection: use static color for all points.
          // eslint-disable-next-line no-param-reassign
          target[0] = staticColor[0];
          // eslint-disable-next-line no-param-reassign
          target[1] = staticColor[1];
          // eslint-disable-next-line no-param-reassign
          target[2] = staticColor[2];
          // eslint-disable-next-line no-param-reassign
          target[3] = layerOpacity * 255;
          return target;
        }
        // There is a featureSelection.
        const isSelected = featureIndices.includes(data.src.featureIndices[index]);
        if (isSelected) {
          // Find the color for this feature.
          const featureName = pointFeatureIndex?.[data.src.featureIndices[index]];
          const featureColorAndOpacityMatch = Array.isArray(featureColor)
            ? featureColor.find(fc => fc.name === featureName)
            : null;
          const featureColorMatch = featureColorAndOpacityMatch?.color;
          const featureOpacity = featureColorAndOpacityMatch?.opacity ?? 1.0;
          if (featureColorMatch) {
            // eslint-disable-next-line no-param-reassign
            target[0] = featureColorMatch[0];
            // eslint-disable-next-line no-param-reassign
            target[1] = featureColorMatch[1];
            // eslint-disable-next-line no-param-reassign
            target[2] = featureColorMatch[2];
            // eslint-disable-next-line no-param-reassign
            target[3] = Math.round(layerOpacity * featureOpacity * 255);
            return target;
          }
          // No color found for this feature: use static color.
          // eslint-disable-next-line no-param-reassign
          target[0] = staticColor[0];
          // eslint-disable-next-line no-param-reassign
          target[1] = staticColor[1];
          // eslint-disable-next-line no-param-reassign
          target[2] = staticColor[2];
          // eslint-disable-next-line no-param-reassign
          target[3] = layerOpacity * 255;
          return target;
        }
        if (!showUnselected) {
          if (hasMultipleFeaturesSelected) {
            // eslint-disable-next-line no-param-reassign
            target[3] = 0; // Hide the point by setting alpha to 0.
          }
          // Bail out early.
          return target;
        }
        // This is not the selected feature,
        // but we are showing unselected points.
        // eslint-disable-next-line no-param-reassign
        target[0] = defaultColor[0];
        // eslint-disable-next-line no-param-reassign
        target[1] = defaultColor[1];
        // eslint-disable-next-line no-param-reassign
        target[2] = defaultColor[2];
        // eslint-disable-next-line no-param-reassign
        target[3] = layerOpacity * spatialLayerOpacityUnselected * 255;
        return target;
      };
    } else if (obsColorEncoding === 'randomByFeature') {
      // Case 3: randomByFeature.
      const preferFeatureColor = false;
      if (preferFeatureColor) {
        // TODO: implement this case
      } else {
        getFillColor = (object, { index, data, target }) => {
          if (
            !hasFeatureSelection
            || featureIndices.includes(data.src.featureIndices[index])
          ) {
            // No feature selection: use random color by feature for all points.

            // The index of the gene corresponding to the transcript,
            // relative to the var dataframe index values.
            const varIndex = data.src.featureIndices[index];
            const color = PALETTE[varIndex % PALETTE.length];
            // eslint-disable-next-line no-param-reassign
            target[0] = color[0];
            // eslint-disable-next-line no-param-reassign
            target[1] = color[1];
            // eslint-disable-next-line no-param-reassign
            target[2] = color[2];

            const featureName = pointFeatureIndex?.[data.src.featureIndices[index]];
            const featureColorMatch = Array.isArray(featureColor)
              ? featureColor.find(fc => fc.name === featureName)
              : null;
            const featureOpacity = featureColorMatch?.opacity ?? 1.0;
            // eslint-disable-next-line no-param-reassign
            target[3] = Math.round(layerOpacity * featureOpacity * 255);
            return target;
          }
          if (!showUnselected) {
            if (hasMultipleFeaturesSelected) {
              // eslint-disable-next-line no-param-reassign
              target[3] = 0; // Hide the point by setting alpha to 0.
            }
            // Bail out early.
            return target;
          }
          // This is not the selected feature,
          // but we are showing unselected points.
          // eslint-disable-next-line no-param-reassign
          target[0] = defaultColor[0];
          // eslint-disable-next-line no-param-reassign
          target[1] = defaultColor[1];
          // eslint-disable-next-line no-param-reassign
          target[2] = defaultColor[2];
          // eslint-disable-next-line no-param-reassign
          target[3] = layerOpacity * spatialLayerOpacityUnselected * 255;
          return target;
        };
      }
    } else if (obsColorEncoding === 'random') {
      // Case 4: random (for each point).
      const preferFeatureColor = false;
      if (preferFeatureColor) {
        // TODO: implement this case
      } else {
        getFillColor = (object, { index, data, target }) => {
          if (
            !hasFeatureSelection
            || featureIndices.includes(data.src.featureIndices[index])
          ) {
            // No feature selection: use random color by feature for all points.

            // The index of transcript.
            const color = PALETTE[index % PALETTE.length];
            // eslint-disable-next-line no-param-reassign
            target[0] = color[0];
            // eslint-disable-next-line no-param-reassign
            target[1] = color[1];
            // eslint-disable-next-line no-param-reassign
            target[2] = color[2];
            // eslint-disable-next-line no-param-reassign
            target[3] = layerOpacity * 255;
            return target;
          }
          if (!showUnselected) {
            if (hasMultipleFeaturesSelected) {
              // eslint-disable-next-line no-param-reassign
              target[3] = 0; // Hide the point by setting alpha to 0.
            }
            // Bail out early.
            return target;
          }
          // This is not the selected feature,
          // but we are showing unselected points.
          // eslint-disable-next-line no-param-reassign
          target[0] = defaultColor[0];
          // eslint-disable-next-line no-param-reassign
          target[1] = defaultColor[1];
          // eslint-disable-next-line no-param-reassign
          target[2] = defaultColor[2];
          // eslint-disable-next-line no-param-reassign
          target[3] = layerOpacity * spatialLayerOpacityUnselected * 255;
          return target;
        };
      }
    }

    const getLineColor = (object, { index, data, target }) => {
      // Here, we call getFillColor so that we can reuse its opacity logic,
      // which also effectively filters out the un-selected points.
      getFillColor(object, { index, data, target });
      // Below, we give every point the same line color,
      // to match the behavior of points in the Neuroglancer view.
      // eslint-disable-next-line no-param-reassign
      target[0] = pointLineColor[0];
      // eslint-disable-next-line no-param-reassign
      target[1] = pointLineColor[1];
      // eslint-disable-next-line no-param-reassign
      target[2] = pointLineColor[2];
      return target;
    };

    const {
      obsPointsModelMatrix,
      obsPoints,
      // featureIndices: obsPointsFeatureIndices,
      obsPointsTilingType,
      loadPointsInRect,
    } = this.obsPointsData?.[layerScope]?.src ?? {};
    const hasZ = obsPoints?.shape?.[0] === 3;
    const modelMatrix = obsPointsModelMatrix?.clone();

    // TODO: also consider a heuristic based on
    // the number of unique Z values.
    // (e.g., if many unique values, then not 2.5D,
    // so filtering by a single Z value does not make sense.)

    const considerZ = false; // TEMPORARY, for development. Figure out better long-term solution.

    if (hasZ && typeof targetZ !== 'number' && considerZ) {
      log.warn('Spatial: targetZ is not a number, so the point layer will not be filtered by Z.');
    }

    const hasFeatureIndicesMinMax = (
      !showUnselected
      && Array.isArray(featureIndices)
      && featureIndices.length === 1
    );

    const FILTER_PLACEHOLDER = 0;

    // TODO: can be improved using newer deckgl/extensions version
    // that supports filterCategories.
    const featureIndicesMinMax = (
      hasFeatureIndicesMinMax
        ? [featureIndices[0], featureIndices[0]]
        : [FILTER_PLACEHOLDER, FILTER_PLACEHOLDER]
    );

    if (obsPointsTilingType === 'tiled') {
      // Tiled; use TileLayer.
      return new deck.TileLayer({
        id: `Tiled-${POINT_LAYER_PREFIX}${layerScope}`,
        coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
        // NOTE: picking is not working due to https://github.com/vitessce/vitessce/issues/2039
        modelMatrix,
        pickable: true,
        autoHighlight: true,
        onHover: info => delegateHover(info, 'point', layerScope),
        opacity: 1.0,
        // deck.gl's TileLayer ignores changes to `renderSubLayers` itself (it's marked
        // `compare: false` internally, since it's usually just a fresh inline function
        // every render), so simply updating pointRadius/pointLineWidth inside this
        // closure won't make the tiles re-render on their own. This key is a dummy
        // value that changes whenever the point size or stroke width changes, just so
        // TileLayer re-renders the tiles.
        // It's separate from getTileData's updateTriggers on purpose, so we don't
        // re-fetch tile data -- we only want the existing data to be redrawn.
        pointStyleKey: `${pointRadius}_${pointRadiusMaxPixels}_${pointLineWidth}`,
        visible: spatialLayerVisible,
        // Since points are tiled but not multi-resolution,
        // it provides no benefit to request tiles at different zoom levels.
        // TODO: Should this value be the same for
        // every dataset, or do we need to
        // adjust based on the extent/density of the
        // point data (and/or account for modelMatrix, etc)?
        maxZoom: -1,
        minZoom: -1,
        tileSize: 512,
        // refinementStrategy: 'no-overlap',
        getTileData: async (tileInfo) => {
          const { index, signal, bbox, zoom } = tileInfo;
          const { z, x, y } = index;
          // const { left, top, right, bottom } = bbox;

          this.obsPointsLoadingStatus = {
            ...this.obsPointsLoadingStatus,
            [`${layerScope}-${z}-${x}-${y}`]: 'loading',
          };
          setTiledPointsLoadingProgress(this.obsPointsLoadingStatus);

          // Listen for abort signal.
          signal.addEventListener('abort', () => {
            this.obsPointsLoadingStatus = {
              ...this.obsPointsLoadingStatus,
              [`${layerScope}-${z}-${x}-${y}`]: 'aborted',
            };
            setTiledPointsLoadingProgress(this.obsPointsLoadingStatus);
          });

          const pointsInTile = await loadPointsInRect(bbox, signal);

          this.obsPointsLoadingStatus = {
            ...this.obsPointsLoadingStatus,
            [`${layerScope}-${z}-${x}-${y}`]: 'success',
          };
          setTiledPointsLoadingProgress(this.obsPointsLoadingStatus);

          return {
            src: pointsInTile.data,
            length: pointsInTile.shape?.[1] || 0,
          };
        },
        renderSubLayers: (subLayerProps) => {
          const { bbox, content: tileData } = subLayerProps.tile;
          const { left, top, right, bottom } = bbox;
          // Render scatterplot layer as sublayer of the TileLayer.
          return new deck.ScatterplotLayer(subLayerProps, {
            bounds: [left, top, right, bottom],
            data: tileData,
            getRadius: pointRadius,
            radiusMaxPixels: pointRadiusMaxPixels,
            stroked: arePointsStroked,
            getLineWidth: pointLineWidth,
            getLineColor,
            // getPosition: d => d,
            // getFillColor: [255, 0, 0],
            getPosition: (object, { data, index, target }) => {
              // eslint-disable-next-line no-param-reassign
              target[0] = data.src.x[index];
              // eslint-disable-next-line no-param-reassign
              target[1] = data.src.y[index];
              // eslint-disable-next-line no-param-reassign
              target[2] = 0; // TODO
              return target;
            },
            getFillColor,
            // TODO: Is the picking stuff needed here in the Sublayer, or in the parent TileLayer?
            pickable: true,
            autoHighlight: true,
            onHover: info => delegateHover(info, 'point', layerScope),
            // Use GPU filtering to filter to only the points in the tile bounding box,
            // since the row groups may contain points from other tiles.
            // Note: this can be improved using filterCategories,
            // but it is not available until post-v9 deck.gl/extensions.
            filterRange: [[left, right], [top, bottom], featureIndicesMinMax],
            getFilterValue: hasFeatureIndicesMinMax
              ? (object, { data, index }) => ([
                data.src.x[index],
                data.src.y[index],
                data.src.featureIndices[index],
              ])
              : (object, { data, index }) => ([
                data.src.x[index],
                data.src.y[index],
                FILTER_PLACEHOLDER,
              ]),
            extensions: [
              new deck.DataFilterExtension({ filterSize: 3 }),
            ],
            updateTriggers: {
              getFillColor: [
                showUnselected, featureColor, obsColorEncoding, spatialLayerColor,
                featureSelection, hasMultipleFeaturesSelected, spatialLayerOpacity,
                spatialLayerOpacityUnselected,
              ],
              getFilterValue: [hasFeatureIndicesMinMax, showUnselected, featureSelection],
              filterRange: [hasFeatureIndicesMinMax, showUnselected, featureSelection],
            },
          });
        },
        updateTriggers: {
          getTileData: [
            showUnselected, featureColor, obsColorEncoding, spatialLayerColor,
            featureSelection, hasMultipleFeaturesSelected, spatialLayerOpacity,
            spatialLayerOpacityUnselected,
          ],
        },
        /*
        onTileError: (error) => {

        },
        onViewportLoad: (loadedTiles) => {
          // Called when all tiles in the current viewport are loaded.
          // An array of loaded Tile instances are passed as argument to this function.
        },
        */
      });
    }

    // Not tiled; Use ScatterplotLayer directly.
    return new deck.ScatterplotLayer({
      id: `${POINT_LAYER_PREFIX}${layerScope}`,
      data: this.obsPointsData[layerScope],
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      pickable: true,
      autoHighlight: AUTO_HIGHLIGHT,
      opacity: spatialLayerOpacity,
      visible: spatialLayerVisible,
      modelMatrix,
      getRadius: pointRadius,
      radiusMaxPixels: pointRadiusMaxPixels,
      stroked: arePointsStroked,
      getLineWidth: pointLineWidth,
      getLineColor,
      getPosition: (object, { data, index, target }) => {
        // eslint-disable-next-line no-param-reassign
        target[0] = data.src.obsPoints.data[0][index];
        // eslint-disable-next-line no-param-reassign
        target[1] = data.src.obsPoints.data[1][index];
        // eslint-disable-next-line no-param-reassign
        target[2] = 0; // TODO
        return target;
      },
      getFillColor,
      onHover: info => delegateHover(info, 'point', layerScope),
      // Use GPU filtering to filter to only the points in the tile bounding box,
      // since the row groups may contain points from other tiles.
      // Note: this can be improved using filterCategories,
      // but it is not available until post-v9 deck.gl/extensions.
      filterRange: [featureIndicesMinMax],
      getFilterValue: hasFeatureIndicesMinMax
        ? (object, { data, index }) => ([
          data.src.featureIndices[index],
        ])
        : (object, { data, index }) => ([
          FILTER_PLACEHOLDER,
        ]),
      extensions: [
        new deck.DataFilterExtension({ filterSize: 1 }),
      ],
      updateTriggers: {
        getFillColor: [
          showUnselected, featureColor, obsColorEncoding, spatialLayerColor,
          featureSelection, hasMultipleFeaturesSelected,
        ],
        getFilterValue: [hasFeatureIndicesMinMax, showUnselected, featureSelection],
        filterRange: [hasFeatureIndicesMinMax, showUnselected, featureSelection],
      },

    });
  }

  createSelectionLayer() {
    const {
      // Spots
      spotLayerScopes,
      obsSpots,
      spotLayerCoordination,
      // Points
      pointLayerScopes,
      obsPoints,
      pointLayerCoordination,
      // Segmentations
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
      obsSegmentationsLocations,
      segmentationLayerCoordination,
      segmentationChannelCoordination,
    } = this.props;
    const {
      viewState,
    } = this.props;
    const { tool } = this.state;
    // Needs to support multiple types of layers, with per-layer obsType.
    // We will try to select entities in all visible layers.

    // TODO: Would it be better to force the user
    //  to decide which layers or `obsType`s to be selected?
    // (before or after selection?)
    return getSelectionLayer(
      tool,
      viewState.zoom,
      'nothing',
      [
        ...pointLayerScopes
          .filter(layerScope => (
            pointLayerCoordination?.[0]
              ?.[layerScope]?.[CoordinationType.SPATIAL_LAYER_VISIBLE]
          ))
          .map(layerScope => ({
            getObsCoords: makeDefaultGetObsCoords(obsPoints?.[layerScope]?.obsPoints),
            obsIndex: obsPoints?.[layerScope]?.obsIndex,
            obsQuadTree: {
              visit: callback => this.getObsPointsQuadTree(layerScope)?.visit(callback),
            },
            // eslint-disable-next-line no-unused-vars
            onSelect: (obsIds) => {
              // TODO: should points be selectable?
              // console.log('point', layerScope, obsIds)
            },
          })),
        ...spotLayerScopes
          .filter(layerScope => (
            spotLayerCoordination?.[0]
              ?.[layerScope]?.[CoordinationType.SPATIAL_LAYER_VISIBLE]
          ))
          .map(layerScope => ({
            getObsCoords: makeDefaultGetObsCoords(obsSpots?.[layerScope]?.obsSpots),
            obsIndex: obsSpots?.[layerScope]?.obsIndex,
            obsQuadTree: {
              visit: callback => this.getObsSpotsQuadTree(layerScope)?.visit(callback),
            },
            onSelect: (obsIds) => {
              const {
                obsSetColor,
                additionalObsSets,
              } = spotLayerCoordination?.[0]?.[layerScope] || {};
              const {
                setObsSetSelection,
                setObsColorEncoding,
                setObsSetColor,
                setAdditionalObsSets,
              } = spotLayerCoordination?.[1]?.[layerScope] || {};

              setObsSelectionHelper(
                obsIds, additionalObsSets, obsSetColor,
                setObsSetSelection, setAdditionalObsSets, setObsSetColor,
                setObsColorEncoding,
              );
            },
          })),
        ...segmentationLayerScopes
          .filter(layerScope => (
            segmentationLayerCoordination?.[0]
              ?.[layerScope]?.[CoordinationType.SPATIAL_LAYER_VISIBLE]
          ))
          .flatMap(layerScope => segmentationChannelScopesByLayer[layerScope]
            .filter(channelScope => (
              segmentationChannelCoordination?.[0]
                ?.[layerScope]?.[channelScope]?.[CoordinationType.SPATIAL_CHANNEL_VISIBLE]
              && obsSegmentationsLocations?.[layerScope]?.[channelScope]
            ))
            .map(channelScope => ({
              getObsCoords: makeDefaultGetObsCoords(
                obsSegmentationsLocations?.[layerScope]?.[channelScope]?.obsLocations,
              ),
              obsIndex: obsSegmentationsLocations?.[layerScope]?.[channelScope]?.obsIndex,
              obsQuadTree: {
                visit: callback => this
                  .getObsSegmentationsQuadTree(layerScope, channelScope)?.visit(callback),
              },
              onSelect: (obsIds) => {
                const {
                  obsSetColor,
                  additionalObsSets,
                } = segmentationChannelCoordination?.[0]?.[layerScope]?.[channelScope] || {};
                const {
                  setObsSetSelection,
                  setObsColorEncoding,
                  setObsSetColor,
                  setAdditionalObsSets,
                } = segmentationChannelCoordination?.[1]?.[layerScope]?.[channelScope] || {};

                setObsSelectionHelper(
                  obsIds, additionalObsSets, obsSetColor,
                  setObsSetSelection, setAdditionalObsSets, setObsSetColor,
                  setObsColorEncoding,
                );
              },
            }))),
      ],
      false,
      this.props.onSelectionBusy,
    );
  }

  createScaleBarLayer() {
    const {
      viewState,
      width,
      height,
    } = this.props;
    const use3d = this.use3d();
    // Just get the first layer/loader since they should all be spatially
    // resolved and therefore have the same unit size scale.
    if (!viewState || !width || !height || use3d) return null;
    return new ScaleBarLayer({
      id: 'scalebar-layer',
      unit: 'um',
      size: 1,
      snap: true,
      // Drawn in screen pixels: see ScaleBarLayer in @vitessce/gl.
      imageViewState: { ...viewState, width, height },
      width,
      height,
    });
  }

  use3d() {
    const {
      spatialRenderingMode,
    } = this.props;
    return spatialRenderingMode === '3D';
  }

  // New createImageLayer function.
  createBitmaskSegmentationLayer(
    layerScope, layerCoordination, channelScopes, channelCoordination,
    image, layerFeatureValues, layerMatrixObsIndices, bitmaskValueIsIndex,
  ) {
    const {
      delegateHover,
      targetT,
      targetZ,
    } = this.props;

    const data = image?.obsSegmentations?.instance?.getData();
    if (!data) {
      return null;
    }

    const visible = layerCoordination[CoordinationType.SPATIAL_LAYER_VISIBLE];

    // TODO(CoordinationType): per-layer modelMatrix
    const layerDefModelMatrix = image?.obsSegmentations?.instance?.getModelMatrix();

    // We need to keep the same selections array reference,
    // otherwise the Viv layer will not be re-used as we want it to,
    // since selections is one of its `updateTriggers`.
    // Reference: https://github.com/hms-dbmi/viv/blob/ad86d0f/src/layers/MultiscaleImageLayer/MultiscaleImageLayer.js#L127
    let selections;

    const hasChannelDimension = image?.obsSegmentations?.instance?.hasDimC();
    const zIndex = image?.obsSegmentations?.instance?.getClampedZIndex(targetZ) ?? 0;
    const nextLoaderSelection = channelScopes
      .map(cScope => filterSelection(data, {
        z: zIndex,
        t: targetT,
        c: (hasChannelDimension
          ? image?.obsSegmentations?.instance?.getChannelIndex(
            channelCoordination[cScope][CoordinationType.SPATIAL_TARGET_C],
          )
          : undefined),
      }));
    const prevLoaderSelection = this.segmentationLayerLoaderSelections[layerScope];
    if (isEqual(prevLoaderSelection, nextLoaderSelection)) {
      selections = prevLoaderSelection;
    } else {
      selections = nextLoaderSelection;
      this.segmentationLayerLoaderSelections[layerScope] = nextLoaderSelection;
    }


    return new viv.MultiscaleImageLayer({
      // `bitmask` is used by the AbstractSpatialOrScatterplot
      // https://github.com/vitessce/vitessce/pull/927/files#diff-9cab35a2ca0c5b6d9754b177810d25079a30ca91efa062d5795181360bc3ff2cR111
      id: `${SEGMENTATION_LAYER_PREFIX}${layerScope}`,
      channelsVisible: channelScopes
        .map(cScope => (
          // Layer visible AND channel visible
          visible && channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_VISIBLE]
        )),
      channelOpacities: channelScopes
        .map(cScope => channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_OPACITY]),
      channelsFilled: channelScopes
        .map(cScope => channelCoordination[cScope][CoordinationType.SPATIAL_SEGMENTATION_FILLED]),
      opacity: layerCoordination[CoordinationType.SPATIAL_LAYER_OPACITY],
      channelColors: channelScopes
        .map(cScope => channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_COLOR]),
      channelStrokeWidths: channelScopes
        .map(cScope => (
          channelCoordination[cScope][CoordinationType.SPATIAL_SEGMENTATION_STROKE_WIDTH]
        )),
      channelFeatureValueColormaps: channelScopes
        .map(cScope => channelCoordination[cScope][CoordinationType.FEATURE_VALUE_COLORMAP]),
      channelFeatureValueColormapRanges: channelScopes
        .map(cScope => channelCoordination[cScope][CoordinationType.FEATURE_VALUE_COLORMAP_RANGE]),
      channelIsStaticColorMode: channelScopes
        .map(cScope => (
          channelCoordination[cScope][CoordinationType.OBS_COLOR_ENCODING] === 'spatialChannelColor'
        )),
      channelIsSetColorMode: channelScopes
        .map(cScope => (
          channelCoordination[cScope][CoordinationType.OBS_COLOR_ENCODING] === 'cellSetSelection'
        )),
      modelMatrix: layerDefModelMatrix,
      // hoveredCell: Number(this.props.cellHighlight),
      multiFeatureValues: channelScopes
        .map(cScope => (layerFeatureValues?.[cScope]?.[0])),
      // Pass in the matrixObsIndex to account for the fact that
      // the obsIndex of the obsFeatureMatrix
      // may not be ["1", "2", "3", "4", ... "N"] and
      // instead may be ["3", "20", "4", "6"].
      multiMatrixObsIndex: channelScopes
        .map(cScope => (bitmaskValueIsIndex
          ? null
          : (layerMatrixObsIndices?.[cScope] || null)
        )),
      setColorValues: channelScopes
        .map(cScope => (
          this.segmentationColors?.[layerScope]?.[cScope]
        )),
      renderSubLayers: renderSubBitmaskLayers,
      loader: data,
      selections,
      // For some reason, deck.gl doesn't recognize the prop diffing
      // unless these are separated out.  I don't think it's a bug, just
      // has to do with the fact that we don't have it in the `defaultProps`,
      // could be wrong though.
      cellColorData: this.color.data,
      cellTexHeight: this.color.height,
      cellTexWidth: this.color.width,
      excludeBackground: true,
      onViewportLoad: () => { }, // layerProps.callback, // TODO: figure out callback implementation
      colorScaleLo: 0, // TODO: check if these can be removed?
      colorScaleHi: 1, // TODO: check if these can be removed?
      isExpressionMode: false, // TODO: check if these can be removed?
      colormap: null, // TODO: check if these can be removed?
      expressionData: this.expression.data,
      // There is no onHover here,
      // see the onHover method of AbstractSpatialOrScatterplot.
      pickable: true,
      onHover: info => delegateHover(info, 'segmentation-bitmask', layerScope),
    });
  }

  // New createImageLayer function.
  createImageLayer(
    layerScope, layerCoordination, channelScopes, channelCoordination, image,
  ) {
    const {
      delegateHover,
      targetT,
      targetZ,
      spatialRenderingMode,
      spatialCameraSnapshot,
    } = this.props;
    // TODO: always using 0th loader here, create joint file type to split existing multi-image
    // raster.json when necessary.
    const data = image?.image?.instance?.getData();
    if (!data) {
      return null;
    }

    const imageWrapperInstance = image.image.instance;

    const is3dMode = spatialRenderingMode === '3D';
    const isRgb = layerCoordination[CoordinationType.PHOTOMETRIC_INTERPRETATION] === 'RGB';

    const [Layer, nextLayerLoader] = getLayerLoaderTuple(data, is3dMode);
    // getLayerLoaderTuple wraps `loader` in a fresh array on every call for
    // the 3D/VolumeLayer case (`Array.isArray(loader) ? loader : [loader]`),
    // even when the underlying loader is unchanged -- viv treats `loader`
    // as an identity-checked trigger (same as `selections`, below), so a
    // new wrapper array every render was causing a full volume reprocess
    // on every camera-driven re-render, not just real data changes.
    const prevLayerLoader = this.imageLayerLoaders?.[layerScope];
    const layerLoader = isEqual(prevLayerLoader, nextLayerLoader)
      ? prevLayerLoader
      : nextLayerLoader;
    if (!this.imageLayerLoaders) this.imageLayerLoaders = {};
    this.imageLayerLoaders[layerScope] = layerLoader;

    const colormap = isRgb ? null : layerCoordination[CoordinationType.SPATIAL_LAYER_COLORMAP];
    const renderingMode = layerCoordination[CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM];
    const visible = layerCoordination[CoordinationType.SPATIAL_LAYER_VISIBLE];
    const transparentColor = layerCoordination[CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR];
    const useTransparentColor = Array.isArray(transparentColor) && transparentColor.length === 3;

    // Skip hidden layers entirely in 3D. viv's VolumeLayer downloads a whole volume per channel
    // from updateState, and DeckGL does not gate layer updates on `visible` -- so a hidden layer
    // still pays full price. With one layer per image, a config holding several co-located
    // acquisitions would fetch hundreds of megabytes the moment 3D is switched on, even though
    // only one of them is on screen. The legacy `spatial` view never hit this because it filtered
    // imageLayerDefs down to the single layer flagged `use3d`. Compared against `false` rather
    // than falsy so that an unset value still counts as visible, matching ImageLayerController.
    if (is3dMode && !isLayerVisible(visible)) {
      return null;
    }

    const extensions = getVivLayerExtensions(
      is3dMode, colormap, renderingMode,
    );

    // Safer to only use this prop when we have an interleaved image i.e not multiple channels.
    const rgbInterleavedProps = {};
    if (imageWrapperInstance.isInterleaved()) {
      rgbInterleavedProps.visible = visible;
    }

    const rawModelMatrix = image?.image?.instance?.getModelMatrix() || new Matrix4().identity();
    let layerDefModelMatrix = rawModelMatrix;
    if (isNeuroglancerSynced(spatialRenderingMode, spatialCameraSnapshot)) {
      // Mirror along Y: negate Y, then translate back by the volume's full Y
      // extent so the mirrored volume lands back in the same bounding region
      // instead of reflecting to the opposite side of the origin. NG's own
      // rendering and Viv's image-loader model matrix disagree on this axis;
      // this compensates for that. Only applied when synced with Neuroglancer,
      // since otherwise the image would be misaligned with the other layers
      // (e.g., bitmask segmentations), which are not mirrored.
      const yLabelIndex = data?.['0']?.labels?.indexOf('y') ?? -1;
      const yExtent = yLabelIndex >= 0 ? (data['0'].shape[yLabelIndex] ?? 0) : 0;
      const yMirror = new Matrix4()
        .translate([0, yExtent, 0])
        .scale([1, -1, 1]);
      layerDefModelMatrix = new Matrix4(rawModelMatrix).multiplyRight(yMirror);
    }

    const zIndex = image?.image?.instance?.getClampedZIndex(targetZ) ?? 0;
    // We need to keep the same selections array reference,
    // otherwise the Viv layer will not be re-used as we want it to,
    // since selections is one of its `updateTriggers`.
    // Reference: https://github.com/hms-dbmi/viv/blob/ad86d0f/src/layers/MultiscaleImageLayer/MultiscaleImageLayer.js#L127
    let selections;
    // If RGB, we ignore the channelScopes and use RGB channels (R=0, G=1, B=2).
    const nextLoaderSelection = isRgb ? ([0, 1, 2])
      .map(targetC => filterSelection(data, {
        z: zIndex,
        t: targetT,
        c: targetC,
      })) : channelScopes
      .map(cScope => filterSelection(data, {
        z: zIndex,
        t: targetT,
        c: image?.image?.instance?.getChannelIndex(
          channelCoordination[cScope][CoordinationType.SPATIAL_TARGET_C],
        ),
      }));
    const prevLoaderSelection = this.imageLayerLoaderSelections[layerScope];
    if (isEqual(prevLoaderSelection, nextLoaderSelection)) {
      selections = prevLoaderSelection;
    } else {
      selections = nextLoaderSelection;
      this.imageLayerLoaderSelections[layerScope] = nextLoaderSelection;
    }

    const colors = isRgb ? ([
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
    ]) : channelScopes.map(cScope => (
      channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_COLOR]
    ));
    // TODO: is [0, 255] the right fallback?
    const contrastLimits = isRgb ? ([
      [0, 255],
      [0, 255],
      [0, 255],
    ]) : channelScopes.map(cScope => (
      channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_WINDOW]
      || ([0, 255])
    ));

    const channelsVisible = isRgb ? ([
      // Layer visible AND channel visible
      visible && true,
      visible && true,
      visible && true,
    ]) : channelScopes.map(cScope => (
      // Layer visible AND channel visible
      visible && channelCoordination[cScope][CoordinationType.SPATIAL_CHANNEL_VISIBLE]
    ));

    // The clipping planes are in physical units (see ImageWrapper.getBoundingCube),
    // but viv's VolumeLayer clips in voxels, because getData() strips the physical sizes.
    const [xSlice, ySlice, zSlice] = [
      CoordinationType.SPATIAL_SLICE_X,
      CoordinationType.SPATIAL_SLICE_Y,
      CoordinationType.SPATIAL_SLICE_Z,
    ].map((sliceType, axis) => layerCoordination[sliceType]
      ?.map(value => value / rawModelMatrix[axis * 5]));

    const autoTargetResolution = imageWrapperInstance.getAutoTargetResolution();
    const targetResolution = layerCoordination[CoordinationType.SPATIAL_TARGET_RESOLUTION];

    return new Layer({
      loader: layerLoader,
      id: `${is3dMode ? VOLUME_LAYER_PREFIX : IMAGE_LAYER_PREFIX}${layerScope}`,
      colors,
      contrastLimits,
      selections,
      channelsVisible,
      visible,
      opacity: layerCoordination[CoordinationType.SPATIAL_LAYER_OPACITY],
      colormap,
      modelMatrix: layerDefModelMatrix,
      transparentColor,
      useTransparentColor,
      resolution: targetResolution === null ? autoTargetResolution : targetResolution,
      renderingMode: VIV_RENDERING_MODES[renderingMode],
      xSlice,
      ySlice,
      zSlice,
      onViewportLoad: () => { }, // layerProps.callback, // TODO: figure out callback implementation
      excludeBackground: useTransparentColor,
      extensions,
      // Picking / onHover on the root DeckGL component
      //  does not seem to work when there is a
      // bitmask segmentation layer "above"
      // the image layer.
      // This is likely due to the fact that the
      // bitmask layer is overlapping despite
      // having transparent / zero-valued pixels.
      // Instead, we can get the hover info from the layer:
      pickable: true,
      onHover: info => delegateHover(info, 'image', layerScope),
      ...rgbInterleavedProps,
    });
  }

  createImageLayers() {
    const {
      imageLayerCallbacks = [],

      images = {},
      imageLayerScopes,
      imageLayerCoordination,

      imageChannelScopesByLayer,
      imageChannelCoordination,
    } = this.props;
    return imageLayerScopes.map(layerScope => this.createImageLayer(
      layerScope,
      imageLayerCoordination[0][layerScope],
      imageChannelScopesByLayer[layerScope],
      imageChannelCoordination[0][layerScope],
      images[layerScope],
    ));
  }

  createSpotLayers() {
    const {
      obsSpots = {},
      spotLayerScopes,
      spotLayerCoordination,

      spotMultiExpressionData,
    } = this.props;
    return spotLayerScopes.map((layerScope) => {
      if (obsSpots[layerScope]) {
        return this.createSpotLayer(
          layerScope,
          spotLayerCoordination[0][layerScope],
          obsSpots[layerScope],
          spotMultiExpressionData?.[layerScope],
        );
      }
      return null;
    });
  }

  createPointLayers() {
    const {
      obsPoints = {},
      pointLayerScopes,
      pointLayerCoordination,
    } = this.props;
    return pointLayerScopes.map((layerScope) => {
      if (obsPoints[layerScope]) {
        return this.createPointLayer(
          layerScope,
          pointLayerCoordination[0][layerScope],
          obsPoints[layerScope],
        );
      }
      return null;
    });
  }

  createSegmentationLayers() {
    const {
      obsSegmentations = {},
      segmentationLayerScopes,
      segmentationLayerCoordination,

      segmentationChannelScopesByLayer,
      segmentationChannelCoordination,

      segmentationLayerCallbacks = [],

      segmentationMultiExpressionData,
      bitmaskValueIsIndex,
    } = this.props;
    return segmentationLayerScopes.map((layerScope) => {
      if (obsSegmentations[layerScope]) {
        const { obsSegmentationsType } = obsSegmentations[layerScope];
        if (obsSegmentationsType === 'bitmask') {
          return this.createBitmaskSegmentationLayer(
            layerScope,
            segmentationLayerCoordination[0][layerScope],
            segmentationChannelScopesByLayer[layerScope],
            segmentationChannelCoordination[0][layerScope],
            obsSegmentations[layerScope],
            segmentationMultiExpressionData?.[layerScope],
            this.segmentationToMatrixIndexArr?.[layerScope],
            // TODO: get this from the layer coordination.
            bitmaskValueIsIndex,
          );
        }
        if (obsSegmentationsType === 'polygon') {
          return this.createPolygonSegmentationLayer(
            layerScope,
            segmentationLayerCoordination[0][layerScope],
            segmentationChannelScopesByLayer[layerScope],
            segmentationChannelCoordination[0][layerScope],
            obsSegmentations[layerScope],
            segmentationMultiExpressionData?.[layerScope],
          );
        }
      }
      return null;
    });
  }

  getLayers() {
    const {
      imageLayers,
      obsSpotsLayers,
      obsPointsLayers,
      obsSegmentationsLayers,
      annotationLayer,
      // neighborhoodsLayer,
      // obsLocationsLayer,
    } = this;
    return [
      ...imageLayers,
      ...obsSegmentationsLayers,
      ...obsSpotsLayers,
      ...obsPointsLayers,
      // neighborhoodsLayer,
      // obsLocationsLayer,
      this.createScaleBarLayer(),
      this.createSelectionLayer(),
      // While drawing, the preview of the in-progress shape follows the mouse,
      // so the annotation layer is re-created upon each render.
      this.props.annotationInProgressShape ? this.createAnnotationLayer() : annotationLayer,
    ];
  }

  // onUpdate functions:

  // - Spots data onUpdate functions:
  onUpdateSpotsSetsData(layerScope) {
    const {
      obsSpots,
      obsSpotsSets,
      spotLayerCoordination,
      theme,
    } = this.props;
    const { obsSets: layerSets, obsIndex: layerIndex } = obsSpotsSets?.[layerScope] || {};
    if (layerSets && layerIndex) {
      const {
        obsSetColor,
        obsColorEncoding,
        obsSetSelection,
        additionalObsSets,
      } = spotLayerCoordination[0][layerScope];
      const mergedLayerSets = mergeObsSets(layerSets, additionalObsSets); // TODO: cacheing
      const prevSetColor = this.prevSpotSetColor[layerScope];
      const prevSetSelection = this.prevSpotSetSelection[layerScope];
      if (obsSetColor !== prevSetColor || obsSetSelection !== prevSetSelection) {
        // The set array reference changed, so update the color data.
        const obsColors = getCellColors({
          cellColorEncoding: obsColorEncoding,
          cellSets: mergedLayerSets,
          cellSetColor: obsSetColor,
          cellSetSelection: obsSetSelection,
          theme,
          obsIndex: layerIndex,
        });
        this.spotColors[layerScope] = obsColors;
        this.prevSpotSetColor[layerScope] = obsSetColor;
        this.prevSpotSetColor[layerScope] = obsSetSelection;
      }
    }
  }

  onUpdateAllSpotsSetsData() {
    const {
      spotLayerScopes,
    } = this.props;
    spotLayerScopes.forEach((layerScope) => {
      this.onUpdateSpotsSetsData(layerScope);
    });
  }

  // Dependencies: `obsSpots`, `spotMatrixIndices`
  onUpdateSpotsIndexData(layerScope) {
    const {
      obsSpots,
      spotMatrixIndices,
    } = this.props;
    const { obsIndex: instanceObsIndex } = obsSpots?.[layerScope] || {};
    const { obsIndex: matrixObsIndex } = spotMatrixIndices?.[layerScope] || {};

    // Get a mapping from cell ID to row index in the gene expression matrix.
    // Since the two obsIndices (instanceObsIndex = the obsIndex from obsEmbedding)
    // may be ordered differently (matrixObsIndex = the obsIndex from obsFeatureMatrix),
    // we need a way to look up an obsFeatureMatrix obsIndex index
    // given an obsEmbedding obsIndex index.

    if (instanceObsIndex && matrixObsIndex) {
      const matrixIndexMap = new Map(matrixObsIndex.map((key, i) => ([key, i])));
      this.spotToMatrixIndexMap[layerScope] = instanceObsIndex.map(key => matrixIndexMap.get(key));
    }
  }

  onUpdateAllSpotsIndexData() {
    const {
      spotLayerScopes,
    } = this.props;

    spotLayerScopes?.forEach((layerScope) => {
      this.onUpdateSpotsIndexData(layerScope);
    });
  }

  // Dependencies: same as `this.onUpdateSpotsIndexData()` plus `spotMultiExpressionData`
  onUpdateSpotsExpressionData(layerScope) {
    const {
      spotMultiExpressionData,
    } = this.props;
    const expressionData = spotMultiExpressionData?.[layerScope];
    const toMatrixIndexMap = this.spotToMatrixIndexMap[layerScope];

    // Set up a getter function for gene expression values, to be used
    // by the DeckGL layer to obtain values for instanced attributes.
    const getExpressionValue = (entry, { index: instanceIndex }) => {
      if (toMatrixIndexMap && expressionData && expressionData[0]) {
        const rowIndex = toMatrixIndexMap[instanceIndex];
        const val = expressionData[0][rowIndex];
        return val;
      }
      return 0;
    };
    this.spotExpressionGetters[layerScope] = getExpressionValue;
  }

  onUpdateAllSpotsExpressionData() {
    const {
      spotLayerScopes,
    } = this.props;

    spotLayerScopes?.forEach((layerScope) => {
      this.onUpdateSpotsExpressionData(layerScope);
    });
  }

  /**
   * The quadtree over a spot layer's coordinates, for lasso/rectangle selection.
   * Built lazily on first use and invalidated when the layer's data changes.
   * @param {string} layerScope
   * @returns {object|undefined} The d3-quadtree, or undefined without data.
   */
  getObsSpotsQuadTree(layerScope) {
    if (!this.obsSpotsQuadTree[layerScope]) {
      const { obsSpots } = this.props;
      const { obsSpots: layerObsSpots } = obsSpots?.[layerScope] || {};
      if (layerObsSpots) {
        this.obsSpotsQuadTree[layerScope] = createQuadTree(
          layerObsSpots, makeDefaultGetObsCoords(layerObsSpots),
        );
      }
    }
    return this.obsSpotsQuadTree[layerScope];
  }

  /**
   * The quadtree over a (non-tiled) point layer's coordinates.
   * @param {string} layerScope
   * @returns {object|undefined} The d3-quadtree, or undefined without data.
   */
  getObsPointsQuadTree(layerScope) {
    if (!this.obsPointsQuadTree[layerScope]) {
      const { obsPoints } = this.props;
      const {
        obsPoints: layerObsPoints,
        obsPointsTilingType,
      } = obsPoints?.[layerScope] || {};
      if (layerObsPoints && obsPointsTilingType !== 'tiled') {
        this.obsPointsQuadTree[layerScope] = createQuadTree(
          layerObsPoints, makeDefaultGetObsCoords(layerObsPoints),
        );
      }
    }
    return this.obsPointsQuadTree[layerScope];
  }

  /**
   * The quadtree over a polygon segmentation channel's per-observation locations.
   * @param {string} layerScope
   * @param {string} channelScope
   * @returns {object|undefined} The d3-quadtree, or undefined without locations.
   */
  getObsSegmentationsQuadTree(layerScope, channelScope) {
    if (!this.obsSegmentationsQuadTree[layerScope]?.[channelScope]) {
      const { obsSegmentations, obsSegmentationsLocations } = this.props;
      const {
        obsSegmentations: layerObsSegmentations,
        obsSegmentationsType,
      } = obsSegmentations?.[layerScope] || {};
      const { obsLocations: layerObsLocations } = obsSegmentationsLocations
        ?.[layerScope]?.[channelScope] || {};
      if (layerObsSegmentations && obsSegmentationsType === 'polygon'
        && layerObsLocations
        && layerObsLocations.shape[1] === layerObsSegmentations.shape[0]
      ) {
        if (!this.obsSegmentationsQuadTree[layerScope]) {
          this.obsSegmentationsQuadTree[layerScope] = {};
        }
        this.obsSegmentationsQuadTree[layerScope][channelScope] = createQuadTree(
          layerObsLocations, makeDefaultGetObsCoords(layerObsLocations),
        );
      }
    }
    return this.obsSegmentationsQuadTree[layerScope]?.[channelScope];
  }

  onUpdateSpotsData(layerScope) {
    const {
      obsSpots,
    } = this.props;
    const { obsSpots: layerObsSpots } = obsSpots?.[layerScope] || {};
    if (layerObsSpots) {
      // The quadtree is built lazily on first selection; see getObsSpotsQuadTree.
      delete this.obsSpotsQuadTree[layerScope];
      this.obsSpotsData[layerScope] = {
        src: {
          obsSpots: layerObsSpots,
        },
        length: layerObsSpots.shape[1],
      };
    }
  }

  onUpdateAllSpotsData() {
    const {
      spotLayerScopes,
    } = this.props;
    spotLayerScopes?.forEach((layerScope) => {
      this.onUpdateSpotsData(layerScope);
    });
  }

  // - Segmentations data onUpdate functions:

  onUpdateSegmentationsSetsData(layerScope, channelScope) {
    const {
      obsSegmentations,
      obsSegmentationsSets,
      segmentationLayerCoordination,
      segmentationChannelCoordination,
      theme,
    } = this.props;
    const { obsSets: layerSets, obsIndex: layerIndex } = obsSegmentationsSets
      ?.[layerScope]?.[channelScope] || {};
    if (layerSets && layerIndex) {
      const {
        obsSetColor,
        obsColorEncoding,
        obsSetSelection,
        additionalObsSets,
      } = segmentationChannelCoordination[0][layerScope][channelScope];
      const mergedLayerSets = mergeObsSets(layerSets, additionalObsSets); // TODO: cacheing
      const prevSetColor = this.prevSegmentationSetColor?.[layerScope]?.[channelScope];
      const prevSetSelection = this.prevSegmentationSetSelection?.[layerScope]?.[channelScope];
      if (obsSetColor !== prevSetColor || obsSetSelection !== prevSetSelection) {
        // The set array reference changed, so update the color data.
        // To make the values optimized and able to be passed to the WebGL shader,
        // we use the color indices array.
        const obsColorIndices = treeToCellSetColorIndicesBySetNames(
          mergedLayerSets,
          obsSetSelection,
          obsSetColor,
        );
        // Initialize layer-level objects if necessary.
        if (!this.segmentationColors[layerScope]) {
          this.segmentationColors[layerScope] = {};
        }
        if (!this.prevSegmentationSetColor[layerScope]) {
          this.prevSegmentationSetColor[layerScope] = {};
        }
        if (!this.prevSegmentationSetSelection[layerScope]) {
          this.prevSegmentationSetSelection[layerScope] = {};
        }
        this.segmentationColors[layerScope][channelScope] = {
          setColorIndices: obsColorIndices, // The Map from cell ID to color index.
          setColors: obsSetColor, // The array with [{ path, color: [r, g, b] }, ...].
          obsIndex: layerIndex, // TODO: how to ensure obsIndex.length matches the number of cells
        };
        this.prevSegmentationSetColor[layerScope][channelScope] = obsSetColor;
        this.prevSegmentationSetSelection[layerScope][channelScope] = obsSetSelection;
      }
    }
  }

  onUpdateAllSegmentationsSetsData() {
    const {
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
    } = this.props;
    segmentationLayerScopes?.forEach((layerScope) => {
      segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        this.onUpdateSegmentationsSetsData(layerScope, channelScope);
      });
    });
  }

  // Dependencies: `obsSegmentations`, `segmentationMatrixIndices`
  onUpdateSegmentationsIndexData(layerScope, channelScope) {
    const {
      obsSegmentations,
      segmentationMatrixIndices,
    } = this.props;
    const { obsIndex: instanceObsIndex } = obsSegmentations?.[layerScope] || {};
    const { obsIndex: matrixObsIndex } = segmentationMatrixIndices
      ?.[layerScope]?.[channelScope] || {};
    // Get a mapping from cell ID to row index in the gene expression matrix.
    // Since the two obsIndices (instanceObsIndex = the obsIndex from obsEmbedding)
    // may be ordered differently (matrixObsIndex = the obsIndex from obsFeatureMatrix),
    // we need a way to look up an obsFeatureMatrix obsIndex index
    // given an obsEmbedding obsIndex index.

    if (instanceObsIndex && matrixObsIndex) {
      const matrixIndexMap = new Map(matrixObsIndex.map((key, i) => ([key, i])));
      // Initialize layer-level objects if necessary.
      if (!this.segmentationToMatrixIndexMap[layerScope]) {
        this.segmentationToMatrixIndexMap[layerScope] = {};
      }
      this.segmentationToMatrixIndexMap[layerScope][channelScope] = instanceObsIndex
        .map(key => matrixIndexMap.get(key));
    }

    if (matrixObsIndex) {
      if (!this.segmentationToMatrixIndexArr[layerScope]) {
        this.segmentationToMatrixIndexArr[layerScope] = {};
      }
      this.segmentationToMatrixIndexArr[layerScope][channelScope] = matrixObsIndex;
    }
  }

  onUpdateAllSegmentationsIndexData() {
    const {
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
    } = this.props;
    segmentationLayerScopes?.forEach((layerScope) => {
      segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        this.onUpdateSegmentationsIndexData(layerScope, channelScope);
      });
    });
  }

  // Dependencies: same as `this.onUpdateSpotsIndexData()` plus `spotMultiExpressionData`
  onUpdateSegmentationsExpressionData(layerScope, channelScope) {
    const {
      segmentationMultiExpressionData,
    } = this.props;
    const expressionData = segmentationMultiExpressionData?.[layerScope]?.[channelScope];
    const toMatrixIndexMap = this.segmentationToMatrixIndexMap?.[layerScope]?.[channelScope];

    // Set up a getter function for gene expression values, to be used
    // by the DeckGL layer to obtain values for instanced attributes.
    const getExpressionValue = (entry, { index: instanceIndex }) => {
      if (expressionData && expressionData[0]) {
        const rowIndex = toMatrixIndexMap[instanceIndex];
        const val = expressionData[0][rowIndex];
        return val;
      }
      return 0;
    };
    // Initialize layer-level objects if necessary.
    if (!this.segmentationExpressionGetters[layerScope]) {
      this.segmentationExpressionGetters[layerScope] = {};
    }
    this.segmentationExpressionGetters[layerScope][channelScope] = getExpressionValue;
  }

  onUpdateAllSegmentationsExpressionData() {
    const {
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
    } = this.props;
    segmentationLayerScopes?.forEach((layerScope) => {
      segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        this.onUpdateSegmentationsExpressionData(layerScope, channelScope);
      });
    });
  }

  onUpdateSegmentationsLocationsData(layerScope, channelScope) {
    const {
      obsSegmentations,
      obsSegmentationsLocations,
    } = this.props;
    const { obsSegmentations: layerObsSegmentations, obsSegmentationsType } = obsSegmentations
      ?.[layerScope] || {};
    const { obsLocations: layerObsLocations } = obsSegmentationsLocations
      ?.[layerScope]?.[channelScope] || {};
    if (layerObsSegmentations && obsSegmentationsType === 'polygon') {
      if (layerObsLocations && layerObsLocations.shape[1] === layerObsSegmentations.shape[0]) {
        // Per-observation locations (e.g., centroids of each cell) support
        // picking/lasso/etc. The quadtree over them is built lazily on first
        // selection; see getObsSegmentationsQuadTree.
        if (this.obsSegmentationsQuadTree[layerScope]) {
          delete this.obsSegmentationsQuadTree[layerScope][channelScope];
        }
      }
    }
  }

  onUpdateAllSegmentationsLocationsData() {
    const {
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
    } = this.props;
    segmentationLayerScopes?.forEach((layerScope) => {
      segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
        this.onUpdateSegmentationsLocationsData(layerScope, channelScope);
      });
    });
  }

  onUpdateSegmentationsData(layerScope) {
    const {
      obsSegmentations,
    } = this.props;
    const { obsSegmentations: layerObsSegmentations, obsSegmentationsType } = obsSegmentations
      ?.[layerScope] || {};
    if (layerObsSegmentations && obsSegmentationsType === 'polygon') {
      this.obsSegmentationsData[layerScope] = {
        src: {
          obsSegmentations: layerObsSegmentations,
        },
        length: layerObsSegmentations.shape[0],
      };
    }
  }

  onUpdateAllSegmentationsData() {
    const {
      segmentationLayerScopes,
    } = this.props;
    segmentationLayerScopes?.forEach((layerScope) => {
      this.onUpdateSegmentationsData(layerScope);
    });
  }

  onUpdateSpotsLayer() {
    this.obsSpotsLayers = this.createSpotLayers();
  }

  onUpdateSegmentationsLayer() {
    this.obsSegmentationsLayers = this.createSegmentationLayers();
  }

  onUpdatePointsData(layerScope) {
    const {
      obsPoints,
      pointMultiObsLabels,
      pointMatrixIndices,
    } = this.props;
    const {
      obsIndex,
      obsPoints: layerObsPoints,
      featureIds: layerObsPointsFeatureIds,
      obsPointsModelMatrix,
      loadPointsInRect,
      obsPointsTilingType,
    } = obsPoints?.[layerScope] || {};
    const { obsIndex: obsLabelsIndex, obsLabels } = pointMultiObsLabels?.[layerScope] || {};
    if (obsPointsTilingType === 'tiled') {
      // Tiled.
      this.obsPointsData[layerScope] = {
        src: {
          obsPointsTilingType,
          obsIndex: null,
          obsPoints: null,
          featureIndices: null,
          obsPointsModelMatrix,
          obsLabelsMap: null,
          uniqueObsLabels: null,
          PALETTE: null,
          loadPointsInRect,
        },
        length: null,
      };
    } else {
      // Not tiled.
      // eslint-disable-next-line no-lonely-if
      if (layerObsPoints) {
        // The quadtree is built lazily on first selection; see getObsPointsQuadTree.
        delete this.obsPointsQuadTree[layerScope];

        let pointFeatureIndex = pointMatrixIndices?.[layerScope]?.featureIndex;
        if (!pointFeatureIndex) {
          // If no featureIndex is available, compute our own based on unique values
          // in layerObsPointsFeatureIds.
          pointFeatureIndex = Array.from(new Set(layerObsPointsFeatureIds));
        }
        // Map feature IDs to integer indices.
        const featureIndices = layerObsPointsFeatureIds
          .map(featureId => pointFeatureIndex?.indexOf(featureId));

        this.obsPointsData[layerScope] = {
          src: {
            obsPointsTilingType,
            obsIndex,
            obsPoints: layerObsPoints,
            featureIndices,
            obsPointsModelMatrix,
            obsLabelsMap: null,
            uniqueObsLabels: null,
            PALETTE: null,
          },
          length: layerObsPoints.shape[1],
        };

        if (obsLabels) {
          const obsLabelsMap = new Map(obsLabelsIndex.map((key, i) => ([key, obsLabels[i]])));
          const uniqueObsLabels = Array.from(new Set(obsLabels));
          this.obsPointsData[layerScope].src.obsLabelsMap = obsLabelsMap;
          this.obsPointsData[layerScope].src.uniqueObsLabels = uniqueObsLabels;
          this.obsPointsData[layerScope].src.PALETTE = PALETTE;
        }
      }
    }
  }

  onUpdateAllPointsData() {
    const {
      pointLayerScopes,
    } = this.props;
    pointLayerScopes?.forEach((layerScope) => {
      this.onUpdatePointsData(layerScope);
    });
  }

  onUpdatePointsLayer() {
    this.obsPointsLayers = this.createPointLayers();
  }

  /*
  onUpdateNeighborhoodsData() {
    const { neighborhoods = {} } = this.props;
    const neighborhoodsEntries = Object.entries(neighborhoods);
    this.neighborhoodsEntries = neighborhoodsEntries;
  }

  onUpdateNeighborhoodsLayer() {
    const { neighborhoodLayerDefs: neighborhoodLayerDef } = this.props;
    if (neighborhoodLayerDef) {
      this.neighborhoodsLayer = this.createNeighborhoodsLayer(neighborhoodLayerDef);
    } else {
      this.neighborhoodsLayer = null;
    }
  }
  */

  onUpdateImages() {
    this.imageLayers = this.createImageLayers();
  }

  createAnnotationLayer() {
    const {
      annotationShapes,
      annotationOverlayVisible,
      annotationSemanticZoom,
      annotationInProgressShape,
    } = this.props;
    return new AnnotationLayer({
      id: 'annotation-layer',
      data: annotationShapes,
      // Always show the preview of a shape that is being drawn.
      visible: annotationInProgressShape ? true : annotationOverlayVisible,
      semanticZoom: annotationSemanticZoom,
      ...this.getAnnotationEditingLayerProps(),
      viewType: ViewType.SPATIAL_BETA,
    });
  }

  onUpdateAnnotationLayer() {
    const { annotationShapes, annotationInProgressShape } = this.props;
    if (annotationShapes || annotationInProgressShape) {
      this.annotationLayer = this.createAnnotationLayer();
    } else {
      this.annotationLayer = null;
    }
  }

  viewInfoDidUpdate() {
    // TODO: remove extra parameters from parent once no longer used by Spatial/Scatterplot.
    super.viewInfoDidUpdate(
      null,
      null,
      makeDefaultGetObsCoords,
    );
  }

  recenter() {
    const { originalViewState, setViewState, onRequestCameraReset } = this.props;
    if (onRequestCameraReset) {
      onRequestCameraReset();
      return;
    }
    if (Array.isArray(originalViewState?.target) && typeof originalViewState?.zoom === 'number') {
      setViewState(originalViewState);
    }
  }

  /**
   * Here, asynchronously check whether props have
   * updated which require re-computing memoized variables,
   * followed by a re-render.
   * This function does not follow React conventions or paradigms,
   * it is only implemented this way to try to squeeze out
   * performance.
   * @param {object} prevProps The previous props to diff against.
   */
  componentDidUpdate(prevProps) {
    this.viewInfoDidUpdate();

    const shallowDiff = propName => prevProps[propName] !== this.props[propName];
    const shallowDiffByLayer = (propName, scopeName) => (
      prevProps?.[propName]?.[scopeName] !== this.props?.[propName]?.[scopeName]
    );
    const shallowDiffByChannel = (propName, firstName, secondName) => (
      prevProps?.[propName]?.[firstName]?.[secondName]
      !== this.props?.[propName]?.[firstName]?.[secondName]
    );
    const shallowDiffByLayerCoordination = (propName, layerScope) => (
      prevProps?.[propName]?.[0]?.[layerScope]
      !== this.props?.[propName]?.[0]?.[layerScope]
    );
    const shallowDiffByChannelCoordination = (propName, layerScope, channelScope) => (
      prevProps?.[propName]?.[0]?.[layerScope]?.[channelScope]
      !== this.props?.[propName]?.[0]?.[layerScope]?.[channelScope]
    );
    let forceUpdate = false;

    // Segmentations.
    // Segmentations data.
    if (shallowDiff('segmentationLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSegmentationsData();
      forceUpdate = true;
    } else {
      this.props.segmentationLayerScopes?.forEach((layerScope) => {
        if (
          shallowDiffByLayer('obsSegmentations', layerScope)
        ) {
          this.onUpdateSegmentationsData(layerScope);
          forceUpdate = true;
        }
      });
    }

    // Segmentations locations data.
    if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(shallowDiff)) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSegmentationsLocationsData();
      forceUpdate = true;
    } else {
      this.props.segmentationLayerScopes?.forEach((layerScope) => {
        this.props.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
          if (
            shallowDiffByChannel('obsSegmentationsLocations', layerScope, channelScope)
          ) {
            this.onUpdateSegmentationsLocationsData(layerScope, channelScope);
            forceUpdate = true;
          }
        });
      });
    }

    // Segmentation sets data.
    if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(shallowDiff)) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSegmentationsSetsData();
      forceUpdate = true;
    } else {
      this.props.segmentationLayerScopes?.forEach((layerScope) => {
        this.props.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
          if (
            shallowDiffByChannel('obsSegmentationsSets', layerScope, channelScope)
            || shallowDiffByChannelCoordination('segmentationChannelCoordination', layerScope, channelScope)
          ) {
            this.onUpdateSegmentationsSetsData(layerScope, channelScope);
            forceUpdate = true;
          }
        });
      });
    }

    // Segmentation index data (pre-requisite for below Segmentation expression data).
    if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(shallowDiff)) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSegmentationsIndexData();
      forceUpdate = true;
    } else {
      this.props.segmentationLayerScopes?.forEach((layerScope) => {
        this.props.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
          if (
            shallowDiffByChannel('segmentationMatrixIndices', layerScope, channelScope)
          ) {
            this.onUpdateSegmentationsIndexData(layerScope, channelScope);
            forceUpdate = true;
          }
        });
      });
    }

    // Segmentation expression data.
    if (['segmentationLayerScopes', 'segmentationChannelScopesByLayer'].some(shallowDiff)) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSegmentationsExpressionData();
      forceUpdate = true;
    } else {
      this.props.segmentationLayerScopes.forEach((layerScope) => {
        this.props.segmentationChannelScopesByLayer?.[layerScope]?.forEach((channelScope) => {
          if (
            shallowDiffByChannel('segmentationMatrixIndices', layerScope, channelScope)
            || shallowDiffByChannel('segmentationMultiExpressionData', layerScope, channelScope)
          ) {
            this.onUpdateSegmentationsExpressionData(layerScope, channelScope);
            forceUpdate = true;
          }
        });
      });
    }


    if (
      [
        // Data props.
        'obsSegmentations',
        'obsSegmentationsSets',
        'obsSegmentationsLocations',
        'segmentationMatrixIndices',
        'segmentationMultiExpressionData',
        // Coordination props.
        'segmentationLayerScopes',
        'segmentationLayerCoordination',
        'segmentationChannelScopesByLayer',
        'segmentationChannelCoordination',
      ].some(shallowDiff)
    ) {
      // Cells layer props changed.
      this.onUpdateSegmentationsLayer();
      forceUpdate = true;
    }

    // Spots.
    // Spots data.
    if (shallowDiff('spotLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSpotsData();
      forceUpdate = true;
    } else {
      this.props.spotLayerScopes.forEach((layerScope) => {
        if (
          shallowDiffByLayer('obsSpots', layerScope)
        ) {
          this.onUpdateSpotsData(layerScope);
          forceUpdate = true;
        }
      });
    }

    // Spot sets data.
    if (shallowDiff('spotLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSpotsSetsData();
      forceUpdate = true;
    } else {
      this.props.spotLayerScopes.forEach((layerScope) => {
        if (
          shallowDiffByLayer('obsSpotsSets', layerScope)
          || shallowDiffByLayer('obsSpots', layerScope)
          || shallowDiffByLayerCoordination('spotLayerCoordination', layerScope)
        ) {
          this.onUpdateSpotsSetsData(layerScope);
          forceUpdate = true;
        }
      });
    }

    // Spot index data (pre-requisite for below Spot expression data).
    if (shallowDiff('spotLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSpotsIndexData();
      forceUpdate = true;
    } else {
      this.props.spotLayerScopes.forEach((layerScope) => {
        if (
          shallowDiffByLayer('spotMatrixIndices', layerScope)
          || shallowDiffByLayer('obsSpots', layerScope)
        ) {
          this.onUpdateSpotsIndexData(layerScope);
          forceUpdate = true;
        }
      });
    }

    // Spot expression data.
    if (shallowDiff('spotLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllSpotsExpressionData();
      forceUpdate = true;
    } else {
      this.props.spotLayerScopes.forEach((layerScope) => {
        if (
          shallowDiffByLayer('spotMatrixIndices', layerScope)
          || shallowDiffByLayer('obsSpots', layerScope)
          || shallowDiffByLayer('spotMultiExpressionData', layerScope)
        ) {
          this.onUpdateSpotsExpressionData(layerScope);
          forceUpdate = true;
        }
      });
    }

    if (
      [
        // Data props.
        'obsSpots',
        'obsSpotsSets',
        'spotMatrixIndices',
        'spotMultiExpressionData',
        // Coordination props.
        'spotLayerScopes',
        'spotLayerCoordination',
      ].some(shallowDiff)
    ) {
      // Expression data prop changed.
      // Must come before onUpdateSegmentationsLayer
      // since the new layer may use the new processed expression data.
      this.onUpdateSpotsLayer();
      forceUpdate = true;
    }

    // Points.
    if (shallowDiff('pointLayerScopes')) {
      // Force update for all layers since the layerScopes array changed.
      this.onUpdateAllPointsData();
      forceUpdate = true;
    } else {
      this.props.pointLayerScopes.forEach((layerScope) => {
        if (
          shallowDiffByLayer('obsPoints', layerScope)
          || shallowDiffByLayer('pointMultiObsLabels', layerScope)
          || shallowDiffByLayer('pointMatrixIndices', layerScope)
        ) {
          this.onUpdatePointsData(layerScope);
          forceUpdate = true;
        }
      });
    }

    if (
      [
        // Data props.
        'obsPoints',
        'pointMultiObsLabels',
        'pointMatrixIndices',
        // Coordination props.
        'pointLayerScopes',
        'pointLayerCoordination',
      ].some(shallowDiff)
    ) {
      this.onUpdatePointsLayer();
      forceUpdate = true;
    }

    if (
      [
        // Data props.
        'images',
        // Coordination props.
        'imageLayerScopes',
        'imageLayerCoordination',
        'imageChannelScopesByLayer',
        'imageChannelCoordination',
      ].some(shallowDiff)
      // Compare the boolean rather than the snapshot itself,
      // to avoid re-creating image layers upon every camera change.
      || isNeuroglancerSynced(prevProps.spatialRenderingMode, prevProps.spatialCameraSnapshot)
        !== isNeuroglancerSynced(this.props.spatialRenderingMode, this.props.spatialCameraSnapshot)
    ) {
      // Image layers changed.
      this.onUpdateImages();
      forceUpdate = true;
    }

    if ([
      'annotationShapes', 'annotationOverlayVisible',
      'annotationSemanticZoom', 'annotationSelectedShapeUid',
      'annotationInProgressShape',
    ].some(shallowDiff)) {
      // Annotation info changed.
      this.onUpdateAnnotationLayer();
      forceUpdate = true;
    }

    if (forceUpdate) {
      this.forceUpdate();
    }
  }

  // render() is implemented in the abstract parent class.
}

/**
 * Need this wrapper function here,
 * since we want to pass a forwardRef
 * so that outer components can
 * access the grandchild DeckGL ref,
 * but we are using a class component.
 */
const SpatialWrapper = forwardRef((props, deckRef) => (
  <Spatial {...props} deckRef={deckRef} />
));
export default SpatialWrapper;
