/* eslint-disable no-param-reassign */
import React, { forwardRef } from 'react';
import { forceSimulation } from 'd3-force';
import { isEqual } from 'lodash-es';
import {
  deck, getSelectionLayer, ScaledExpressionExtension, SelectionExtension,
  ContourLayerWithText, AnnotationLayer,
} from '@vitessce/gl';
import { getDefaultColor } from '@vitessce/utils';
import { ViewType } from '@vitessce/constants-internal';
import {
  AbstractSpatialOrScatterplot, createQuadTree, forceCollideRects, getOnHoverCallback,
} from './shared-spatial-scatterplot/index.js';

const CELLS_LAYER_ID = 'scatterplot';
const LABEL_FONT_FAMILY = "-apple-system, 'Helvetica Neue', Arial, sans-serif";
const NUM_FORCE_SIMULATION_TICKS = 100;
const LABEL_UPDATE_ZOOM_DELTA = 0.25;

// The TextLayer does not support passing a z-index or a getPolygonOffset,
// so it is implicitly rendered at z-index 0.
// We want the remaining layers to render below the text layers.
// eslint-disable-next-line no-unused-vars
const TEXT_LAYER_Z_INDEX = 0;
// For some reason, setting this to -10, while it solves the issue for
// text+contour+points, it also results in the points not appearing at
// certain zoom levels.
const POINT_LAYER_Z_INDEX = 0;

// The gray that set colors are mixed toward as confidence drops. Must match the
// mixing color used by treeToCellColorsBySetNames in @vitessce/sets-utils.
const UNCERTAINTY_MIXING_COLOR = 128;

// Default getter function props.
const makeDefaultGetCellColors = (cellColors, obsIndex, theme) => (object, { index }) => {
  const [r, g, b, a] = (cellColors && obsIndex && cellColors.get(obsIndex[index]))
    || getDefaultColor(theme);
  return [r, g, b, 255 * (a || 1)];
};
// Positional equivalent of makeDefaultGetCellColors, for callers that supply
// obsColorIndices. Reads a typed array by index rather than hashing an
// observation ID string on every point.
const makeColorIndicesGetCellColors = (obsColorIndices, theme) => {
  const { colorIndices, colorProbs, colors } = obsColorIndices;
  const defaultColor = getDefaultColor(theme);
  return (object, { index }) => {
    const colorIndex = colorIndices[index];
    if (colorIndex === 0) {
      return [defaultColor[0], defaultColor[1], defaultColor[2], 255];
    }
    const color = colors[colorIndex - 1] || defaultColor;
    if (colorProbs) {
      const p = colorProbs[index];
      return [
        ((color[0] - UNCERTAINTY_MIXING_COLOR) * p) + UNCERTAINTY_MIXING_COLOR,
        ((color[1] - UNCERTAINTY_MIXING_COLOR) * p) + UNCERTAINTY_MIXING_COLOR,
        ((color[2] - UNCERTAINTY_MIXING_COLOR) * p) + UNCERTAINTY_MIXING_COLOR,
        255,
      ];
    }
    return [color[0], color[1], color[2], 255];
  };
};
const makeDefaultGetObsCoords = obsEmbedding => i => ([
  obsEmbedding.data[0][i],
  obsEmbedding.data[1][i],
  0,
]);
const makeFlippedGetObsCoords = obsEmbedding => i => ([
  obsEmbedding.data[0][i],
  -obsEmbedding.data[1][i],
  0,
]);
const getPosition = (object, { index, data, target }) => {
  target[0] = data.src.obsEmbedding.data[0][index];
  target[1] = -data.src.obsEmbedding.data[1][index];
  target[2] = POINT_LAYER_Z_INDEX;
  return target;
};

const contourGetWeight = (object, { index, data }) => data.src.featureValues?.[index];

const contourGetPosition = (object, { index, data, target }) => {
  target[0] = data.src.embeddingX[index];
  target[1] = -data.src.embeddingY[index];
  target[2] = 0;
  return target;
};

/**
 * React component which renders a scatterplot from cell data.
 * @param props.uuid A unique identifier for this component.
 * @param props.theme The current vitessce theme.
 * @param props.viewState The deck.gl view state.
 * @param props.setViewState Function to call to update the deck.gl view state.
 * @param props.mapping The name of the coordinate mapping field,
 * for each cell, for example "PCA" or "t-SNE".
 * @param props.cellColors Mapping of cell IDs to colors. Its keys are also
 * the set of selected cell IDs. Ignored when props.obsColorIndices is provided.
 * @param props.obsColorIndices Positional set-color encoding aligned to
 * props.obsEmbeddingIndex, as returned by treeToColorIndicesArray. Preferred over
 * props.cellColors, which costs a string hash lookup per point.
 * @param props.cellFilter Array of filtered cell IDs. By default, null.
 * @param props.cellRadius The value for `radiusScale` to pass
 * to the deck.gl cells ScatterplotLayer.
 * @param props.cellOpacity The value for `opacity` to pass
 * to the deck.gl cells ScatterplotLayer.
 * @param props.getCellCoords Getter function for cell coordinates
 * (used by the selection layer).
 * @param props.getCellPosition Getter function for cell [x, y, z] position.
 * @param props.getCellColor Getter function for cell color as [r, g, b] array.
 * @param props.getExpressionValue Getter function for cell expression value.
 * @param props.getCellIsSelected Getter function for cell layer isSelected.
 * @param props.onToolChange Callback for tool changes
 * (lasso/pan selection tools).
 * @param props.onCellClick Getter function for cell layer onClick.
 * @param props.originalViewState A viewState object to pass to
 * setViewState upon clicking the recenter button.
 */
class Scatterplot extends AbstractSpatialOrScatterplot {
  annotationLayer: null;

  contourLayers: never[];

  cellSetsLayers: never[];

  cellSetsLabelPrevZoom: null;

  cellSetsForceSimulation: { (): void; initialize(v: any): void; iterations(...v: any[]): number | /* elided */ any; strength(...v: any[]): number | /* elided */ any; size(...v: any[]): () => any; };

  stratifiedData: null;

  cellsData: null;

  cellsLayer: null;

  cellsQuadTree: null;

  constructor(props) {
    super(props);

    // To avoid storing large arrays/objects
    // in React state, this component
    // uses instance variables.
    // All instance variables used in this class:
    this.cellsQuadTree = null;
    this.cellsLayer = null;
    this.cellsData = null;
    this.stratifiedData = null;
    this.cellSetsForceSimulation = forceCollideRects();
    this.cellSetsLabelPrevZoom = null;
    this.cellSetsLayers = [];
    this.contourLayers = [];
    this.annotationLayer = null;

    // Initialize data and layers.
    this.onUpdateCellsData();
    this.onUpdateCellsLayer();
    this.onUpdateCellSetsLayers();
    this.onUpdateStratifiedData();
    this.onUpdateContourLayers();
    this.onUpdateAnnotationLayer();
  }

  // Want to support multiple types of contour layers
  // - One layer for all data points (no filtering)
  // - Array of per-selected-obsSet layers (filter to obsSet members)
  // - Array of per-selected-sampleSet layers (filter to sampleSet members)
  // - Array of per-sampleSet, per-obsSet layers (filter to sampleSet and obsSet members)
  createContourLayers() {
    const {
      theme,
      obsSetColor,
      sampleSetColor,
      contourColorEncoding,
      contourThresholds,
      contoursFilled,
      contourColor: contourColorProp,
      circleInfo,
      cellSetLabelsVisible,
      cellSetLabelSize,
      featureSelection,
    } = this.props;

    const circlePointSet = new Set();
    const [getWeight, aggregation] = Array.isArray(featureSelection) && featureSelection.length > 0
      ? ([contourGetWeight, 'MEAN'])
      : ([1, 'COUNT']);

    const layers = Array.from(this.stratifiedData.entries())
      .flatMap(([obsSetKey, sampleSetMap]) => Array.from(sampleSetMap.entries())
        .map(([sampleSetKey, arrs]) => {
          const deckData = arrs.get('deckData');

          // The thresholds are computed based on the entire dataset,
          // as opposed to just the subsets for each layer.
          // This way, the contours will be comparable among different layers.

          // TODO: Also support a user-defined static color.
          // Fall back to default color based on the current theme.
          let contourColor = contourColorProp || getDefaultColor(theme);
          if (contourColorEncoding === 'cellSetSelection') {
            contourColor = (
              obsSetColor?.find(d => isEqual(obsSetKey, d.path))?.color
              || contourColor
            );
          } else if (contourColorEncoding === 'sampleSetSelection') {
            contourColor = (
              sampleSetColor?.find(d => isEqual(sampleSetKey, d.path))?.color
              || contourColor
            );
          }
          const contours = contourThresholds.map((threshold, i) => ({
            i,
            threshold: (contoursFilled ? [threshold, threshold[i + 1] || Infinity] : threshold),
            // TODO: should the opacity steps be uniform? Should align with human perception.
            // TODO: support usage of static colors.
            color: [
              // r, g, b
              ...contourColor,
              // a
              (contoursFilled
                ? ((i + 0.5) / contourThresholds.length * 255)
                : ((i + 1) / (contourThresholds.length)) * 255),
            ],
            strokeWidth: 2,
            // We need to specify a greater z-index so that the contour layers
            // will render on top of the point layer.
            zIndex: POINT_LAYER_Z_INDEX + 1 + i,
          }));

          return new ContourLayerWithText({
            id: `contour-${JSON.stringify(obsSetKey)}-${JSON.stringify(sampleSetKey)}`,
            coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
            data: deckData,
            getWeight,
            getPosition: contourGetPosition,
            obsSetPath: obsSetKey,
            sampleSetPath: sampleSetKey,
            contours,
            aggregation,
            // deck.gl v9.4 GPU aggregation fails to link its shader on some
            // WebGL implementations (e.g., Firefox with desktop OpenGL drivers),
            // in which case no contours are rendered.
            gpuAggregation: false,
            visible: true,
            pickable: false,
            autoHighlight: false,
            filled: contoursFilled,
            cellSize: 0.25,
            zOffset: 0.005,
            // Info for text/line rendering
            circleInfo,
            circlePointSet,
            obsSetLabelsVisible: cellSetLabelsVisible,
            obsSetLabelSize: cellSetLabelSize,
            updateTriggers: {
              getWeight: [getWeight],
            },
          });
        }));
    return layers;
  }

  createAnnotationLayer() {
    const {
      annotationShapes,
      annotationOverlayVisible,
      annotationSemanticZoom,
      annotationInProgressShape,
    } = this.props;
    return new AnnotationLayer({
      data: annotationShapes,
      // Always show the preview of a shape that is being drawn.
      visible: annotationInProgressShape ? true : annotationOverlayVisible,
      semanticZoom: annotationSemanticZoom,
      ...this.getAnnotationEditingLayerProps(),
      viewType: ViewType.SCATTERPLOT, // TODO: is this needed?

      // TODO: these are view-level properties, rather than layer-level.
      // annotationTransitionDuration,
      // annotationEditable,
      // Other coordination types related to editing...
    });
  }

  createCellsLayer() {
    const {
      obsEmbeddingIndex: obsIndex,
      theme,
      cellRadius = 1.0,
      cellOpacity = 1.0,
      // cellFilter,
      setCellHighlight,
      setComponentHover,
      getCellIsSelected,
      cellColors,
      obsColorIndices,
      getCellColor = (obsColorIndices
        ? makeColorIndicesGetCellColors(obsColorIndices, theme)
        : makeDefaultGetCellColors(cellColors, obsIndex, theme)),
      getExpressionValue,
      onCellClick,
      geneExpressionColormap,
      geneExpressionColormapRange = [0.0, 1.0],
      cellColorEncoding,
    } = this.props;
    return new deck.ScatterplotLayer({
      id: CELLS_LAYER_ID,
      // Note that the reference for the object passed to the data prop should not change,
      // otherwise DeckGL will need to do a full re-render every time .createCellsLayer is called,
      // which can be very often to handle cellOpacity and cellRadius updates for dynamic opacity.
      data: this.cellsData,
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      visible: true,
      pickable: true,
      autoHighlight: true,
      filled: true,
      stroked: true,
      backgroundColor: (theme === 'dark' ? [0, 0, 0] : [241, 241, 241]),
      getCellIsSelected,
      opacity: cellOpacity,
      radiusScale: cellRadius,
      radiusMinPixels: 1,
      radiusMaxPixels: 30,
      // Our radius pixel setters measure in pixels.
      radiusUnits: 'pixels',
      lineWidthUnits: 'pixels',
      getPosition,
      getFillColor: getCellColor,
      getLineColor: getCellColor,
      getRadius: 1,
      getExpressionValue,
      getLineWidth: 0,
      extensions: [
        new ScaledExpressionExtension(),
        new SelectionExtension(),
      ],
      colorScaleLo: geneExpressionColormapRange[0],
      colorScaleHi: geneExpressionColormapRange[1],
      isExpressionMode: (cellColorEncoding === 'geneSelection'),
      colormap: geneExpressionColormap,
      onClick: (info) => {
        if (onCellClick) {
          onCellClick(info);
        }
      },
      onHover: getOnHoverCallback(obsIndex, setCellHighlight, setComponentHover),
      updateTriggers: {
        getExpressionValue,
        getFillColor: [cellColorEncoding, cellColors, obsColorIndices],
        getLineColor: [cellColorEncoding, cellColors, obsColorIndices],
        getCellIsSelected,
      },
    });
  }

  createCellSetsLayers() {
    const {
      theme,
      cellSetPolygons,
      viewState,
      cellSetPolygonsVisible,
      cellSetLabelsVisible,
      cellSetLabelSize,
    } = this.props;

    const result = [];

    if (cellSetPolygonsVisible) {
      result.push(new deck.PolygonLayer({
        id: 'cell-sets-polygon-layer',
        data: cellSetPolygons,
        stroked: true,
        filled: false,
        wireframe: true,
        lineWidthMaxPixels: 1,
        getPolygon: d => d.hull,
        getLineColor: d => d.color,
        getLineWidth: 1,
      }));
    }

    if (cellSetLabelsVisible) {
      const { zoom } = viewState;
      const nodes = cellSetPolygons.map(p => ({
        x: p.centroid[0],
        y: p.centroid[1],
        label: p.name,
      }));

      const collisionForce = this.cellSetsForceSimulation
        .size(d => ([
          cellSetLabelSize * 1 / (2 ** zoom) * 4 * d?.label?.length,
          cellSetLabelSize * 1 / (2 ** zoom) * 1.5,
        ]));

      forceSimulation()
        .nodes(nodes)
        .force('collision', collisionForce)
        .tick(NUM_FORCE_SIMULATION_TICKS);

      result.push(new deck.TextLayer({
        id: 'cell-sets-text-layer',
        data: nodes,
        getPosition: d => ([d.x, d.y]),
        getText: d => d.label,
        getColor: (theme === 'dark' ? [255, 255, 255] : [0, 0, 0]),
        getSize: cellSetLabelSize,
        getAngle: 0,
        getTextAnchor: 'middle',
        getAlignmentBaseline: 'center',
        fontFamily: LABEL_FONT_FAMILY,
        fontWeight: 'normal',
      }));
    }

    return result;
  }

  createSelectionLayer() {
    const {
      obsEmbeddingIndex: obsIndex,
      obsEmbedding,
      viewState,
      setCellSelection,
    } = this.props;
    const { tool } = this.state;
    const flipYTooltip = true;
    const getCellCoords = makeDefaultGetObsCoords(obsEmbedding);
    return getSelectionLayer(
      tool,
      viewState.zoom,
      CELLS_LAYER_ID,
      [
        {
          getObsCoords: getCellCoords,
          obsIndex,
          // The selection layer only visits the quadtree once a selection is
          // drawn, so it is built on first use rather than per embedding change.
          obsQuadTree: {
            visit: callback => this.getCellsQuadTree()?.visit(callback),
          },
          onSelect: (obsIds) => {
            setCellSelection(obsIds);
          },
        },
      ],
      flipYTooltip,
      this.props.onSelectionBusy,
    );
  }

  getLayers() {
    const {
      cellsLayer,
      cellSetsLayers,
      contourLayers,
      annotationLayer,
    } = this;
    return [
      cellsLayer,
      ...contourLayers,
      ...cellSetsLayers,
      this.createSelectionLayer(),
      // While drawing, the preview of the in-progress shape follows the mouse,
      // so the annotation layer is re-created upon each render.
      this.props.annotationInProgressShape ? this.createAnnotationLayer() : annotationLayer,
    ];
  }

  /**
   * The quadtree over the embedding coordinates, used for lasso and rectangle
   * selection. Built lazily: at millions of points it costs about a second, and
   * most renders never select.
   * @returns The d3-quadtree, or null without embedding data.
   */
  getCellsQuadTree(): Record<string, unknown> | null {
    const { obsEmbedding } = this.props;
    if (!this.cellsQuadTree && obsEmbedding) {
      const getCellCoords = makeDefaultGetObsCoords(obsEmbedding);
      this.cellsQuadTree = createQuadTree(obsEmbedding, getCellCoords);
    }
    return this.cellsQuadTree;
  }

  onUpdateCellsData() {
    const { obsEmbedding } = this.props;
    if (obsEmbedding) {
      // Invalidate the lazily built quadtree for the previous embedding.
      this.cellsQuadTree = null;
      this.cellsData = {
        src: {
          obsEmbedding,
        },
        length: obsEmbedding.shape[1],
      };
    }
  }

  onUpdateCellsLayer() {
    const { obsEmbeddingIndex, obsEmbedding, embeddingPointsVisible } = this.props;
    if (embeddingPointsVisible && obsEmbeddingIndex && obsEmbedding) {
      this.cellsLayer = this.createCellsLayer();
    } else {
      this.cellsLayer = null;
    }
  }

  onUpdateAnnotationLayer() {
    const {
      annotationShapes, annotationInProgressShape,
    } = this.props;
    if (annotationShapes || annotationInProgressShape) {
      this.annotationLayer = this.createAnnotationLayer();
    } else {
      this.annotationLayer = null;
    }
  }

  onUpdateStratifiedData() {
    const { stratifiedData } = this.props;
    if (stratifiedData) {
      // Set up the data object { src, length } for each ContourLayer.
      Array.from(stratifiedData.values())
        .forEach(sampleSetMap => Array.from(sampleSetMap.values())
          .forEach((arrs) => {
            // Not ideal, but here we are mutating the nested Map (arrs)
            // to add the 'deckData' object.
            const embeddingX = arrs.get('obsEmbeddingX');
            const embeddingY = arrs.get('obsEmbeddingY');
            const featureValues = arrs.get('featureValue');
            const obsIndex = arrs.get('obsIndex');

            // We want to memoize / stabilize the object reference
            // that we pass to ContourLayer.data to prevent extra re-renders.
            arrs.set('deckData', {
              src: {
                embeddingX,
                embeddingY,
                featureValues,
                obsIndex,
              },
              length: obsIndex.length,
            });
          }));
      this.stratifiedData = stratifiedData;
    }
  }

  onUpdateContourLayers() {
    const { stratifiedData, contourThresholds, embeddingContoursVisible } = this.props;
    if (embeddingContoursVisible && stratifiedData && contourThresholds) {
      this.contourLayers = this.createContourLayers();
    } else {
      this.contourLayers = [];
    }
  }

  onUpdateCellSetsLayers(onlyViewStateChange) {
    const { viewState, cellSetLabelsVisible, embeddingContoursVisible } = this.props;
    if (embeddingContoursVisible) {
      // If rendering contours, we do not want to render text labels using this method,
      // as the ContourLayerWithText implements its own text labeling internally.
      this.cellSetsLayers = [];
    } else if (onlyViewStateChange) {
      // Because the label sizes for the force simulation depend on the zoom level,
      // we _could_ run the simulation every time the zoom level changes.
      // However, this has a performance impact in firefox.
      const { zoom } = viewState;
      const { cellSetsLabelPrevZoom } = this;
      // Instead, we can just check if the zoom level has changed
      // by some relatively large delta, to be more conservative
      // about re-running the force simulation.
      if (cellSetLabelsVisible
      && (
        cellSetsLabelPrevZoom === null
        || Math.abs(cellSetsLabelPrevZoom - zoom) > LABEL_UPDATE_ZOOM_DELTA
      )
      ) {
        this.cellSetsLayers = this.createCellSetsLayers();
        this.cellSetsLabelPrevZoom = zoom;
      }
    } else {
    // Otherwise, something more substantial than just
    // the viewState has changed, such as the label array
    // itself, so we always want to update the layer
    // in this case.
      this.cellSetsLayers = this.createCellSetsLayers();
    }
  }

  viewInfoDidUpdate() {
    const {
      obsEmbeddingIndex,
      obsEmbedding,
    } = this.props;
    super.viewInfoDidUpdate(
      obsEmbeddingIndex,
      obsEmbedding,
      makeFlippedGetObsCoords,
    );
  }

  /**
   * Here, asynchronously check whether props have
   * updated which require re-computing memoized variables,
   * followed by a re-render.
   * This function does not follow React conventions or paradigms,
   * it is only implemented this way to try to squeeze out
   * performance.
   * TODO: can this be replaced by React.memo with custom arePropsEqual?
   * @param prevProps The previous props to diff against.
   */
  componentDidUpdate(prevProps: Record<string, unknown>) {
    this.viewInfoDidUpdate();

    const shallowDiff = propName => (prevProps[propName] !== this.props[propName]);
    let forceUpdate = false;
    if (['obsEmbedding', 'obsEmbeddingIndex'].some(shallowDiff)) {
      // Cells data changed.
      this.onUpdateCellsData();
      forceUpdate = true;
    }

    if (['stratifiedData'].some(shallowDiff)) {
      // Cells data changed.
      this.onUpdateStratifiedData();
      forceUpdate = true;
    }

    if ([
      'obsEmbeddingIndex', 'obsEmbedding', 'cellFilter', 'cellColors', 'obsColorIndices',
      'cellRadius', 'cellOpacity', 'cellRadiusMode', 'geneExpressionColormap',
      'geneExpressionColormapRange', 'geneSelection', 'cellColorEncoding',
      'getExpressionValue', 'embeddingPointsVisible',
    ].some(shallowDiff)) {
      // Cells layer props changed.
      this.onUpdateCellsLayer();
      forceUpdate = true;
    }

    if ([
      'stratifiedData', 'contourColorEncoding', 'contoursFilled',
      'contourThresholds', 'embeddingContoursVisible',
      'cellSetLabelsVisible', 'cellSetLabelSize',
    ].some(shallowDiff)) {
      // Cells data changed.
      this.onUpdateContourLayers();
      forceUpdate = true;
    }

    if ([
      'cellSetPolygons', 'cellSetPolygonsVisible',
      'cellSetLabelsVisible', 'cellSetLabelSize',
      'embeddingContoursVisible',
    ].some(shallowDiff)) {
      // Cell sets layer props changed.
      this.onUpdateCellSetsLayers(false);
      forceUpdate = true;
    }
    if (shallowDiff('viewState')) {
      // The viewState prop has changed (due to zoom or pan).
      this.onUpdateCellSetsLayers(true);
      forceUpdate = true;
    }

    if ([
      'annotationShapes', 'annotationOverlayVisible',
      'annotationSemanticZoom', 'annotationTransitionDuration',
      'annotationEditable', 'annotationSelectedShapeUid',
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

  recenter() {
    const { originalViewState, setViewState } = this.props;
    if (Array.isArray(originalViewState?.target) && typeof originalViewState?.zoom === 'number') {
      setViewState(originalViewState);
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
const ScatterplotWrapper = forwardRef((props, deckRef) => (
  <Scatterplot
    {...props}
    deckRef={deckRef}
  />
));
ScatterplotWrapper.displayName = 'ScatterplotWrapper';
export default ScatterplotWrapper;
