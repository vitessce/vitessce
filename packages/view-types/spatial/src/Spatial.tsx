import React from 'react';
import type { RefObject } from 'react';
import { isEqual } from 'lodash-es';
import type {
  Accessor, AccessorContext, AccessorFunction, Color, Layer, LayersList, PickingInfo,
} from '@deck.gl/core';
import {
  deck, viv, getSelectionLayer, ScaledExpressionExtension, AnnotationLayer, ScaleBarLayer,
} from '@vitessce/gl';
import type { ScaledExpressionExtensionProps } from '@vitessce/gl';
import { ViewType } from '@vitessce/constants-internal';
import { getSourceFromLoader, isInterleaved } from '@vitessce/spatial-utils';
import { Matrix4 } from 'math.gl';
import { PALETTE, getDefaultColor } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';
import type { CoordinationValueOf } from '@vitessce/schemas';
import { AbstractSpatialOrScatterplot, createQuadTree, getOnHoverCallback } from '@vitessce/scatterplot';
import type { AbstractSpatialOrScatterplotProps, DeckRef } from '@vitessce/scatterplot';
import { HOVER_MODE, renderSubBitmaskLayers } from './utils.js';
import type { HoverMode } from './utils.js';
import type {
  ImageLayerDef, LayerCallback, MatrixResult, Neighborhoods, PolygonSegmentations,
  SegmentationLayerDef, SpatialImageLoader, SpatialSegmentationsData,
} from './types.js';

const CELLS_LAYER_ID = 'cells-layer';
const MOLECULES_LAYER_ID = 'molecules-layer';
const NEIGHBORHOODS_LAYER_ID = 'neighborhoods-layer';

/** The binary data of the cells layer. */
type CellsData = {
  src: {
    obsSegmentations: SpatialSegmentationsData['obsSegmentations'];
    obsCentroids: MatrixResult | null | undefined;
  };
  length: number;
};

/** The binary data of the molecules layer. */
type MoleculesData = {
  src: {
    obsLabels: string[];
    obsLocations: MatrixResult;
    obsLabelsTypes: string[];
    PALETTE: Color[];
  };
  length: number;
};

type NeighborhoodsEntry = [string, Neighborhoods[string]];

type CellsLayerDef = Extract<SegmentationLayerDef, { stroked: boolean }>;
type Channel = ImageLayerDef['channels'][number];
type PointLayerDef = NonNullable<CoordinationValueOf<'spatialPointLayer'>>;
type NeighborhoodLayerDef = NonNullable<CoordinationValueOf<'spatialNeighborhoodLayer'>>;

/** A raster layer definition, with the viewport load callback of its layer. */
type RasterLayerDef = ImageLayerDef & { callback?: LayerCallback };

type RGBA = [number, number, number, number];

/** A texture of RGB colors, or of expression values, indexed by bitmask cell ID. */
type CellTexture = { data: Uint8Array; height: number; width: number };

type CellsLayerExtraProps = ScaledExpressionExtensionProps & {
  // The accessor of the SelectionExtension.
  isSelected?: Accessor<unknown, number>;
};

export type SpatialProps = AbstractSpatialOrScatterplotProps & {
  theme: Theme;
  width?: number;
  height?: number;
  onSelectionBusy?: ((isBusy: boolean) => void) | null;
  originalViewState?: { target: (number | null)[]; zoom: number | null } | null;
  imageLayerDefs?: ImageLayerDef[] | null;
  obsSegmentationsLayerDefs?: SegmentationLayerDef | null;
  obsLocationsLayerDefs?: PointLayerDef | null;
  neighborhoodLayerDefs?: NeighborhoodLayerDef | null;
  obsLocationsIndex?: string[] | null;
  obsSegmentationsIndex?: string[] | null;
  obsLocations?: MatrixResult | null;
  obsLocationsLabels?: string[] | null;
  obsLocationsFeatureIndex?: string[] | null;
  hasSegmentations?: boolean;
  obsSegmentations?: SpatialSegmentationsData['obsSegmentations'];
  obsSegmentationsType?: string | null;
  obsCentroids?: MatrixResult | null;
  obsCentroidsIndex?: string[] | null;
  cellFilter?: string[] | null;
  cellSelection: string[];
  cellColors: Map<string, number[]>;
  neighborhoods?: Neighborhoods | null;
  imageLayerLoaders?: SpatialImageLoader[];
  setCellFilter?: (obsIds: string[] | null) => void;
  setCellSelection: (obsIds: string[]) => void;
  setHoverInfo: (
    hoverData: (string | number)[] | null,
    coordinate: number[] | null,
    hoverMode?: HoverMode,
  ) => void;
  setMoleculeHighlight?: (obsId: string | null) => void;
  imageLayerCallbacks?: LayerCallback[];
  segmentationLayerCallbacks?: LayerCallback[];
  geneExpressionColormap?: string | null;
  geneExpressionColormapRange?: number[];
  expressionData?: Uint8Array[];
  cellColorEncoding?: CoordinationValueOf<'obsColorEncoding'>;
  getExpressionValue?: Accessor<unknown, number>;
  useFullResolutionImage?: string[];
  photometricInterpretation?: string | null;
  annotationShapes?: CoordinationValueOf<'annotationShapes'>;
  annotationOverlayVisible?: boolean;
  annotationSemanticZoom?: boolean;
  // Optional overrides of the default accessors.
  getCellColor?: AccessorFunction<unknown, RGBA>;
  getCellIsSelected?: Accessor<unknown, number>;
  getNeighborhoodPolygon?: (neighborhoodsEntry: NeighborhoodsEntry) => number[][];
  onCellClick?: (info: PickingInfo) => void;
  lineWidthScale?: number;
  lineWidthMaxPixels?: number;
};

// Default getter function props.
const makeDefaultGetCellColors = (
  cellColors: Map<string, number[]> | null | undefined,
  obsIndex: string[] | null | undefined,
  theme: Theme,
): AccessorFunction<unknown, RGBA> => (object, { index }) => {
  const [r, g, b, a] = (
    cellColors && obsIndex && cellColors.get(obsIndex[index])
  ) || getDefaultColor(theme);
  return [r, g, b, 255 * (a || 1)];
};
const makeDefaultGetCellIsSelected = (
  cellSelection: string[] | null,
): Accessor<unknown, number> => {
  if (cellSelection) {
    // For performance, convert the Array to a Set instance.
    // Set.has() is faster than Array.includes().
    const cellSelectionSet = new Set(cellSelection);
    return (cellEntry: unknown) => (
      Array.isArray(cellEntry) && cellSelectionSet.has(cellEntry[0]) ? 1.0 : 0.0
    );
  }
  return () => 0.0;
};
const makeDefaultGetObsCoords = (obsLocations: MatrixResult) => (i: number) => ([
  obsLocations.data[0][i],
  obsLocations.data[1][i],
  0,
]);

function getVivLayerExtensions(
  use3d: boolean | undefined, colormap: string | null, renderingMode: string | undefined,
) {
  if (use3d) {
    // Is 3d
    if (colormap) {
      // Colormap: use AdditiveColormap extensions
      if (renderingMode === 'Minimum Intensity Projection') {
        // Viv types the options of its extensions as a required argument.
        return [
          new viv.AdditiveColormap3DExtensions.MinimumIntensityProjectionExtension(undefined),
        ];
      }
      if (renderingMode === 'Maximum Intensity Projection') {
        return [
          new viv.AdditiveColormap3DExtensions.MaximumIntensityProjectionExtension(undefined),
        ];
      }
      return [new viv.AdditiveColormap3DExtensions.AdditiveBlendExtension(undefined)];
    }
    // No colormap: use ColorPalette extensions
    if (renderingMode === 'Minimum Intensity Projection') {
      return [new viv.ColorPalette3DExtensions.MinimumIntensityProjectionExtension(undefined)];
    }
    if (renderingMode === 'Maximum Intensity Projection') {
      return [new viv.ColorPalette3DExtensions.MaximumIntensityProjectionExtension(undefined)];
    }
    return [new viv.ColorPalette3DExtensions.AdditiveBlendExtension(undefined)];
  }
  // Not 3d
  if (colormap) {
    return [new viv.AdditiveColormapExtension()];
  }
  return [new viv.ColorPaletteExtension()];
}

/**
 * React component which expresses the spatial relationships between cells and molecules.
 * @param props.uuid A unique identifier for this component,
 * used to determine when to show tooltips vs. crosshairs.
 * @param props.height Height of the DeckGL canvas, used when
 * rendering the scale bar layer.
 * @param props.width Width of the DeckGL canvas, used when
 * rendering the scale bar layer.
 * @param props.viewState The DeckGL viewState object.
 * @param props.setViewState A handler for updating the DeckGL
 * viewState object.
 * @param props.molecules Molecules data.
 * @param props.cells Cells data.
 * @param props.neighborhoods Neighborhoods data.
 * @param props.lineWidthScale Width of cell border in view space (deck.gl).
 * @param props.lineWidthMaxPixels Max width of the cell border in pixels (deck.gl).
 * @param props.imageLayerLoaders An object mapping raster layer index to Viv loader
 * instances.
 * @param props.cellColors Map from cell IDs to colors [r, g, b].
 * @param props.getCellCoords Getter function for cell coordinates
 * (used by the selection layer).
 * @param props.getCellColor Getter function for cell color as [r, g, b] array.
 * @param props.getCellPolygon Getter function for cell polygons.
 * @param props.getCellIsSelected Getter function for cell layer isSelected.
 * @param props.updateViewInfo Handler for DeckGL viewport updates,
 * used when rendering tooltips and crosshairs.
 * @param props.onCellClick Getter function for cell layer onClick.
 * @param props.theme "light" or "dark" for the vitessce theme
 */
// Exported for tests; the wrapper below is the component to render.
// eslint-disable-next-line react-refresh/only-export-components
export class Spatial extends AbstractSpatialOrScatterplot<SpatialProps> {
  declare obsSegmentationsData: CellsData | null;

  declare obsLocationsData: MoleculesData | null;

  neighborhoodsEntries: NeighborhoodsEntry[] = [];

  expression: CellTexture;

  color: CellTexture;

  randomColorData: CellTexture;

  // The channel selections of each image layer, by layer index.
  layerLoaderSelections: Record<number, Record<string, number>[]>;

  annotationLayer: Layer | null;

  neighborhoodsLayer: Layer | null;

  obsLocationsLayer: Layer | null;

  obsSegmentationsPolygonLayer: Layer | null;

  obsSegmentationsBitmaskLayers: (Layer | null)[];

  imageLayers: (Layer | null)[];

  obsSegmentationsQuadTree: ReturnType<typeof createQuadTree>;

  constructor(props: SpatialProps) {
    super(props);

    // To avoid storing large arrays/objects
    // in React state, this component
    // uses instance variables.
    // All instance variables used in this class:
    this.obsSegmentationsQuadTree = null;
    this.obsSegmentationsData = null;
    this.obsLocationsData = null;

    this.imageLayers = [];
    this.obsSegmentationsBitmaskLayers = [];
    this.obsSegmentationsPolygonLayer = null;
    this.obsLocationsLayer = null;
    this.neighborhoodsLayer = null;
    this.annotationLayer = null;

    this.layerLoaderSelections = {};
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
    this.onUpdateCellsData();
    this.onUpdateCellsLayer();
    this.onUpdateMoleculesData();
    this.onUpdateMoleculesLayer();
    this.onUpdateNeighborhoodsData();
    this.onUpdateNeighborhoodsLayer();
    this.onUpdateImages();
    this.onUpdateAnnotationLayer();
  }

  createPolygonSegmentationsLayer(layerDef: CellsLayerDef, hasExplicitPolygons: boolean) {
    const {
      stroked, visible, opacity, radius,
    } = layerDef;
    const {
      obsCentroidsIndex,
      obsSegmentationsIndex,
    } = this.props;
    const obsIndex = (hasExplicitPolygons ? obsSegmentationsIndex : obsCentroidsIndex);
    const {
      theme,
      // cellFilter,
      cellSelection,
      setCellHighlight,
      setComponentHover,
      setHoverInfo,
      getCellIsSelected = makeDefaultGetCellIsSelected(
        obsIndex?.length === cellSelection.length ? null : cellSelection,
      ),
      cellColors,
      getCellColor = makeDefaultGetCellColors(cellColors, obsIndex, theme),
      onCellClick,
      lineWidthScale = 10,
      lineWidthMaxPixels = 2,
      geneExpressionColormapRange = [0.0, 1.0],
      cellColorEncoding,
      getExpressionValue,
      geneExpressionColormap,
    } = this.props;
    const getPolygon = hasExplicitPolygons
      ? (object: unknown, { index, data }: AccessorContext<unknown>) => (
        ((data as CellsData).src.obsSegmentations as PolygonSegmentations).data[index]
      )
      : (object: unknown, { index, data }: AccessorContext<unknown>) => {
        const { obsCentroids } = (data as CellsData).src;
        const x = obsCentroids?.data[0][index] ?? 0;
        const y = obsCentroids?.data[1][index] ?? 0;
        const r = radius;
        return [[x, y + r], [x + r, y], [x, y - r], [x - r, y]];
      };

    return new deck.PolygonLayer<unknown, CellsLayerExtraProps>({
      id: CELLS_LAYER_ID,
      data: this.obsSegmentationsData,
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      pickable: true,
      autoHighlight: true,
      filled: true,
      stroked: true,
      isSelected: getCellIsSelected,
      getPolygon,
      updateTriggers: {
        getLineWidth: [stroked],
        isSelected: cellSelection,
        getExpressionValue,
        getFillColor: [opacity, cellColorEncoding, cellSelection, cellColors],
        getLineColor: [cellColorEncoding, cellSelection, cellColors],
        getPolygon: [radius],
      },
      getFillColor: (object, info) => {
        const color = getCellColor(object, info);
        color[3] = opacity * 255;
        return color;
      },
      getLineColor: (object, info) => {
        const color = getCellColor(object, info);
        color[3] = 255;
        return color;
      },
      onClick: (info) => {
        if (onCellClick) {
          onCellClick(info);
        }
      },
      onHover: (info) => {
        const standardOnHoverCallback = getOnHoverCallback(
          obsIndex,
          setCellHighlight,
          setComponentHover,
        );
        const obsId = obsIndex?.[info.index];
        setHoverInfo(obsId ? [obsId] : null, [info.x, info.y], HOVER_MODE.CELL_LAYER);
        standardOnHoverCallback(info);
      },
      visible,
      getLineWidth: stroked ? 1 : 0,
      lineWidthScale,
      lineWidthMaxPixels,
      getExpressionValue,
      extensions: [new ScaledExpressionExtension()],
      colorScaleLo: geneExpressionColormapRange[0],
      colorScaleHi: geneExpressionColormapRange[1],
      isExpressionMode: cellColorEncoding === 'geneSelection',
      colormap: geneExpressionColormap ?? undefined,
    });
  }

  createMoleculesLayer(layerDef: PointLayerDef) {
    const {
      obsLocations,
      obsLocationsFeatureIndex: obsLabelsTypes,
      setMoleculeHighlight,
      setHoverInfo,
      setComponentHover,
      obsLocationsIndex,
    } = this.props;
    const getMoleculeColor = (object: unknown, { data, index }: AccessorContext<unknown>) => {
      const { src } = data as MoleculesData;
      const i = src.obsLabelsTypes.indexOf(src.obsLabels[index]);
      return src.PALETTE[i % src.PALETTE.length];
    };
    return new deck.ScatterplotLayer({
      id: MOLECULES_LAYER_ID,
      data: this.obsLocationsData,
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      pickable: true,
      autoHighlight: true,
      radiusMaxPixels: 3,
      opacity: layerDef.opacity,
      visible: layerDef.visible,
      getRadius: layerDef.radius,
      getPosition: (object, { data, index, target }) => {
        const { obsLocations: locations } = (data as MoleculesData).src;
        // eslint-disable-next-line no-param-reassign
        target[0] = locations.data[0][index];
        // eslint-disable-next-line no-param-reassign
        target[1] = locations.data[1][index];
        // eslint-disable-next-line no-param-reassign
        target[2] = 0;
        return target as [number, number, number];
      },
      getLineColor: getMoleculeColor,
      getFillColor: getMoleculeColor,
      onHover: (info) => {
        const standardOnHoverCallback = getOnHoverCallback(
          obsLocationsIndex,
          setMoleculeHighlight,
          setComponentHover,
        );
        const obsId = obsLocationsIndex?.[info.index];
        setHoverInfo(obsId ? [obsId] : null, [info.x, info.y], HOVER_MODE.MOLECULE_LAYER);
        standardOnHoverCallback(info);
      },
      updateTriggers: {
        getRadius: [layerDef],
        getPosition: [obsLocations],
        getLineColor: [obsLabelsTypes],
        getFillColor: [obsLabelsTypes],
      },
    });
  }

  createNeighborhoodsLayer(layerDef: NeighborhoodLayerDef) {
    const {
      getNeighborhoodPolygon = (neighborhoodsEntry: NeighborhoodsEntry) => {
        const neighborhood = neighborhoodsEntry[1];
        return neighborhood.poly;
      },
    } = this.props;
    const { neighborhoodsEntries } = this;

    return new deck.PolygonLayer<NeighborhoodsEntry>({
      id: NEIGHBORHOODS_LAYER_ID,
      getPolygon: getNeighborhoodPolygon,
      coordinateSystem: deck.COORDINATE_SYSTEM.CARTESIAN,
      data: neighborhoodsEntries,
      pickable: true,
      autoHighlight: true,
      stroked: true,
      filled: false,
      getElevation: 0,
      getLineWidth: 10,
      visible: layerDef.visible,
    });
  }

  createSelectionLayer() {
    const { obsCentroidsIndex, obsCentroids } = this.props;
    const {
      viewState,
      setCellSelection,
    } = this.props;
    const { tool } = this.state;
    if (!obsCentroids || !obsCentroidsIndex) return null;
    const getCellCoords = makeDefaultGetObsCoords(obsCentroids);
    return getSelectionLayer(
      tool,
      // Before the view state is initialized, the null zoom acts as zero.
      viewState.zoom ?? 0,
      CELLS_LAYER_ID,
      [
        {
          getObsCoords: getCellCoords,
          obsIndex: obsCentroidsIndex,
          // The selection layer only visits the quadtree once a selection is
          // drawn, so it is built on first use rather than per data change.
          obsQuadTree: {
            visit: callback => this.getObsSegmentationsQuadTree()?.visit(callback),
          },
          onSelect: (obsIds) => {
            setCellSelection(obsIds);
          },
        },
      ],
      false,
      this.props.onSelectionBusy ?? null,
    );
  }

  createScaleBarLayer() {
    const {
      viewState,
      width,
      height,
      imageLayerLoaders = [],
      imageLayerDefs,
    } = this.props;
    const use3d = (imageLayerDefs || []).some(i => i.use3d);
    // Just get the first layer/loader since they should all be spatially
    // resolved and therefore have the same unit size scale.
    const loaders = Object.values(imageLayerLoaders);
    if (!viewState || !width || !height || loaders.length < 1) return null;
    const loader = loaders[0];
    if (!loader) return null;
    const source = getSourceFromLoader(loader);
    if (!source.meta) return null;
    const { physicalSizes } = source.meta;
    if (physicalSizes?.x && !use3d) {
      const { unit, size } = physicalSizes.x;
      const { target: [targetX, targetY], zoom } = viewState;
      // No layers are rendered until the view state is initialized.
      if (unit && size && typeof targetX === 'number' && typeof targetY === 'number' && zoom !== null) {
        return new ScaleBarLayer({
          id: 'scalebar-layer',
          unit,
          size,
          snap: true,
          // Drawn in screen pixels: see ScaleBarLayer in @vitessce/gl.
          imageViewState: { ...viewState, target: [targetX, targetY], zoom, width, height },
          width,
          height,
        });
      }
      return null;
    }
    return null;
  }

  createRasterLayer(
    rawLayerDef: RasterLayerDef, loader: SpatialImageLoader | undefined, i: number,
  ): Layer | null {
    const { photometricInterpretation } = this.props;
    const layerDef = {
      ...rawLayerDef,
      channels: rawLayerDef.channels.filter(
        (channel): channel is Channel & { color: number[]; slider: number[] } => Boolean(
          channel.selection && channel.color && channel.slider,
        ),
      ),
    };

    // We need to keep the same selections array reference,
    // otherwise the Viv layer will not be re-used as we want it to,
    // since selections is one of its `updateTriggers`.
    // Reference: https://github.com/hms-dbmi/viv/blob/ad86d0f/src/layers/MultiscaleImageLayer/MultiscaleImageLayer.js#L127
    let selections: Record<string, number>[];
    const nextLoaderSelection = layerDef.channels.map(c => c.selection);
    const prevLoaderSelection = this.layerLoaderSelections[layerDef.index];
    if (isEqual(prevLoaderSelection, nextLoaderSelection)) {
      selections = prevLoaderSelection;
    } else {
      selections = nextLoaderSelection;
      this.layerLoaderSelections[layerDef.index] = nextLoaderSelection;
    }
    const useTransparentColor = (!layerDef.visible
      && typeof layerDef.visible === 'boolean')
      || Boolean(layerDef.transparentColor);
    const transparentColor = useTransparentColor ? [0, 0, 0] : null;
    const layerProps = {
      colormap: layerDef.colormap,
      opacity: layerDef.opacity,
      useTransparentColor,
      transparentColor,
      colors: layerDef.channels.map(c => c.color),
      sliders: layerDef.channels.map(c => c.slider),
      resolution: layerDef.resolution,
      renderingMode: layerDef.renderingMode,
      xSlice: layerDef.xSlice,
      ySlice: layerDef.ySlice,
      zSlice: layerDef.zSlice,
      callback: layerDef.callback,
      visibilities: layerDef.channels.map(c => (!layerDef.visible && typeof layerDef.visible === 'boolean'
        ? false
        : Boolean(c.visible))),
      excludeBackground: useTransparentColor,
    };
    if (!loader || !layerProps) return null;
    const { metadata, data } = loader;
    const firstSource = Array.isArray(data) ? data[0] : data;
    const transform = metadata?.transform;
    let modelMatrix: Matrix4 | undefined;
    if (transform?.scale !== undefined && transform.translate) {
      const { scale, translate } = transform;
      modelMatrix = new Matrix4()
        .translate([translate.x, translate.y, 0])
        .scale(scale);
    } else if (layerDef.modelMatrix) {
      // eslint-disable-next-line prefer-destructuring
      modelMatrix = new Matrix4(layerDef.modelMatrix);
    }
    if (rawLayerDef.type === 'bitmask') {
      const {
        geneExpressionColormap,
        geneExpressionColormapRange = [0.0, 1.0],
        cellColorEncoding,
      } = this.props;
      // The props after loader are passed on to the BitmaskLayer of each tile.
      const bitmaskProps = {
        // `bitmask` is used by the AbstractSpatialOrScatterplot
        // https://github.com/vitessce/vitessce/pull/927/files#diff-9cab35a2ca0c5b6d9754b177810d25079a30ca91efa062d5795181360bc3ff2cR111
        id: `bitmask-layer-${layerDef.index}-${i}`,
        channelsVisible: layerProps.visibilities,
        opacity: layerProps.opacity,
        modelMatrix,
        hoveredCell: Number(this.props.cellHighlight),
        renderSubLayers: renderSubBitmaskLayers,
        loader: Array.isArray(data) ? data : [data],
        dtype: firstSource.dtype,
        selections,
        // Viv's default; the BitmaskLayer does not use contrast limits.
        contrastLimits: [],
        // For some reason, deck.gl doesn't recognize the prop diffing
        // unless these are separated out.  I don't think it's a bug, just
        // has to do with the fact that we don't have it in the `defaultProps`,
        // could be wrong though.
        cellColorData: this.color.data,
        cellTexHeight: this.color.height,
        cellTexWidth: this.color.width,
        excludeBackground: true,
        onViewportLoad: layerProps.callback ?? undefined,
        colorScaleLo: geneExpressionColormapRange[0],
        colorScaleHi: geneExpressionColormapRange[1],
        isExpressionMode: cellColorEncoding === 'geneSelection',
        colormap: geneExpressionColormap,
        expressionData: this.expression.data,
        // There is no onHover here,
        // see the onHover method of AbstractSpatialOrScatterplot.
      };
      return new viv.MultiscaleImageLayer(bitmaskProps);
    }
    const extensions = getVivLayerExtensions(
      layerDef.use3d, layerProps.colormap, layerProps.renderingMode,
    );
    // Safer to only use this prop when we have an interleaved image i.e not multiple channels.
    const rgbInterleavedProps: { visible?: boolean } = {};
    if (isInterleaved(firstSource.shape)) {
      rgbInterleavedProps.visible = layerDef.visible;
    }

    // If the photometricInterpretation props is RGB,
    // either based on the coordination space or
    // the image metadata,
    // then we use the following props which will override
    // the values in the layerProps object (since we pass
    // them via object destructuring afterwards).
    const rgbProps: {
      colors?: number[][];
      contrastLimits?: [number, number][];
      channelsVisible?: boolean[];
    } = photometricInterpretation === 'RGB' ? {
      colors: [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
      ],
      contrastLimits: [
        [0, 255],
        [0, 255],
        [0, 255],
      ],
      channelsVisible: [
        true, true, true,
      ],
    } : {};

    const vivProps = {
      id: `${layerDef.use3d ? 'volume' : 'image'}-layer-${layerDef.index}-${i}`,
      dtype: firstSource.dtype,
      colors: layerProps.colors,
      // The sliders are [low, high].
      contrastLimits: layerProps.sliders as [number, number][],
      selections,
      channelsVisible: layerProps.visibilities,
      opacity: layerProps.opacity,
      colormap: layerProps.colormap,
      modelMatrix,
      transparentColor: layerProps.transparentColor,
      useTransparentColor: layerProps.useTransparentColor,
      resolution: layerProps.resolution,
      renderingMode: layerProps.renderingMode,
      pickable: false,
      xSlice: layerProps.xSlice ?? undefined,
      ySlice: layerProps.ySlice ?? undefined,
      zSlice: layerProps.zSlice ?? undefined,
      onViewportLoad: layerProps.callback ?? undefined,
      excludeBackground: layerProps.excludeBackground,
      extensions,
      ...rgbInterleavedProps,
      ...rgbProps,
    };
    if (layerDef.use3d) {
      return new viv.VolumeLayer({ ...vivProps, loader: Array.isArray(data) ? data : [data] });
    }
    if (Array.isArray(data) && data.length > 1) {
      return new viv.MultiscaleImageLayer({ ...vivProps, loader: data });
    }
    return new viv.ImageLayer({ ...vivProps, loader: Array.isArray(data) ? data[0] : data });
  }

  use3d() {
    const {
      imageLayerDefs,
    } = this.props;
    return (imageLayerDefs || []).some(i => i.use3d);
  }

  createImageLayers() {
    const {
      imageLayerDefs,
      imageLayerLoaders = [],
      imageLayerCallbacks = [],
    } = this.props;
    const use3d = this.use3d();
    const use3dIndex = (imageLayerDefs || []).findIndex(i => i.use3d);
    return (imageLayerDefs || [])
      .filter(layer => (use3d ? layer.use3d === use3d : true))
      .map((layer, i) => this.createRasterLayer(
        { ...layer, callback: imageLayerCallbacks[use3d ? use3dIndex : i] },
        imageLayerLoaders[layer.index],
        i,
      ));
  }

  createBitmaskLayers() {
    const {
      obsSegmentationsLayerDefs,
      obsSegmentations,
      obsSegmentationsType,
      segmentationLayerCallbacks = [],
    } = this.props;
    if (obsSegmentations && obsSegmentationsType === 'bitmask' && Array.isArray(obsSegmentationsLayerDefs)) {
      const loaders = ('loaders' in obsSegmentations && obsSegmentations.loaders) || [];
      const use3d = obsSegmentationsLayerDefs.some(i => i.use3d);
      const use3dIndex = obsSegmentationsLayerDefs.findIndex(i => i.use3d);
      return obsSegmentationsLayerDefs
        .filter(layer => (use3d ? layer.use3d === use3d : true))
        .map((layer, i) => this.createRasterLayer(
          { ...layer, callback: segmentationLayerCallbacks[use3d ? use3dIndex : i] },
          loaders[layer.index],
          i,
        ));
    }
    return [];
  }

  getLayers(): LayersList {
    const {
      imageLayers,
      obsSegmentationsPolygonLayer,
      neighborhoodsLayer,
      obsLocationsLayer,
      obsSegmentationsBitmaskLayers,
      annotationLayer,
    } = this;
    return [
      ...imageLayers,
      ...obsSegmentationsBitmaskLayers,
      obsSegmentationsPolygonLayer,
      neighborhoodsLayer,
      obsLocationsLayer,
      this.createScaleBarLayer(),
      this.createSelectionLayer(),
      // While drawing, the preview of the in-progress shape follows the mouse,
      // so the annotation layer is re-created upon each render.
      this.props.annotationInProgressShape ? this.createAnnotationLayer() : annotationLayer,
    ];
  }

  /**
   * The quadtree over the segmentation centroids, used for lasso and rectangle
   * selection. Built lazily: at millions of observations it costs about a
   * second, and most renders never select.
   * @returns The d3-quadtree, or null without centroid data.
   */
  getObsSegmentationsQuadTree(): ReturnType<typeof createQuadTree> {
    const {
      obsSegmentations,
      obsSegmentationsType,
      obsCentroids,
    } = this.props;
    if (!this.obsSegmentationsQuadTree && obsCentroids
      && ((obsSegmentations && obsSegmentationsType === 'polygon') || !obsSegmentations)
    ) {
      const getCellCoords = makeDefaultGetObsCoords(obsCentroids);
      this.obsSegmentationsQuadTree = createQuadTree(obsCentroids, getCellCoords);
    }
    return this.obsSegmentationsQuadTree;
  }

  onUpdateCellsData() {
    const {
      obsSegmentations,
      obsSegmentationsType,
      obsCentroids,
    } = this.props;
    if ((obsSegmentations && obsSegmentationsType === 'polygon')
      || (!obsSegmentations && obsCentroids)
    ) {
      // Invalidate the lazily built quadtree for the previous data.
      this.obsSegmentationsQuadTree = null;
      const polygons = (obsSegmentations && 'data' in obsSegmentations) ? obsSegmentations : null;
      this.obsSegmentationsData = {
        src: {
          obsSegmentations,
          obsCentroids,
        },
        length: polygons ? polygons.shape[0] : (obsCentroids?.shape[1] ?? 0),
      };
    }
  }

  onUpdateCellsLayer() {
    const {
      obsSegmentationsLayerDefs,
      obsSegmentationsIndex,
      obsSegmentations,
      obsSegmentationsType,
      obsCentroids,
      obsCentroidsIndex,
      hasSegmentations,
    } = this.props;
    // One layer object for polygons, or an array of layers for bitmasks.
    const obsSegmentationsLayerDef = Array.isArray(obsSegmentationsLayerDefs)
      ? null
      : obsSegmentationsLayerDefs;
    if (obsSegmentationsLayerDef && obsSegmentationsIndex && obsSegmentations && obsSegmentationsType === 'polygon') {
      this.obsSegmentationsPolygonLayer = this.createPolygonSegmentationsLayer(
        obsSegmentationsLayerDef, true,
      );
    } else if (obsSegmentationsLayerDefs && obsSegmentations && obsSegmentationsType === 'bitmask') {
      this.obsSegmentationsBitmaskLayers = this.createBitmaskLayers();
    } else if (!hasSegmentations
      && obsSegmentationsLayerDef && !obsSegmentations && !obsSegmentationsIndex
      && obsCentroids && obsCentroidsIndex
    ) {
      // For backwards compatibility (diamond case).
      this.obsSegmentationsPolygonLayer = this.createPolygonSegmentationsLayer(
        obsSegmentationsLayerDef, false,
      );
    } else {
      this.obsSegmentationsPolygonLayer = null;
    }
  }

  onUpdateCellColors() {
    const color = this.randomColorData;
    const { size } = this.props.cellColors;
    if (typeof size === 'number') {
      const cellIds = this.props.cellColors.keys();
      color.data = new Uint8Array(color.height * color.width * 3).fill(
        getDefaultColor(this.props.theme)[0],
      );
      // 0th cell id is the empty space of the image i.e black color.
      color.data[0] = 0;
      color.data[1] = 0;
      color.data[2] = 0;
      // eslint-disable-next-line no-restricted-syntax
      for (const id of cellIds) {
        if (Number(id) > 0) {
          const cellColor = this.props.cellColors.get(id);
          if (cellColor) {
            color.data.set(cellColor.slice(0, 3), Number(id) * 3);
          }
        }
      }
    }
    this.color = color;
  }

  onUpdateExpressionData() {
    const firstExpressionData = this.props.expressionData?.[0];
    if (firstExpressionData?.length) {
      this.expression.data = new Uint8Array(
        this.expression.height * this.expression.width,
      );
      this.expression.data.set(firstExpressionData);
    }
  }

  onUpdateMoleculesData() {
    const {
      obsLocations,
      obsLocationsLabels: obsLabels,
      obsLocationsFeatureIndex: obsLabelsTypes,
    } = this.props;
    if (obsLocations && obsLabels && obsLabelsTypes) {
      this.obsLocationsData = {
        src: {
          obsLabels,
          obsLocations,
          obsLabelsTypes,
          PALETTE: PALETTE.map(([r, g, b]) => [r, g, b] as const),
        },
        length: obsLocations.shape[1],
      };
    }
  }

  onUpdateMoleculesLayer() {
    const {
      obsLocationsLayerDefs: obsLocationsLayerDef,
      obsLocations,
      obsLocationsIndex,
      obsLocationsLabels,
      obsLocationsFeatureIndex,
    } = this.props;
    if (
      obsLocationsLayerDef
      && obsLocations?.data && obsLocationsIndex
      && obsLocationsLabels && obsLocationsFeatureIndex
    ) {
      this.obsLocationsLayer = this.createMoleculesLayer(obsLocationsLayerDef);
    } else {
      this.obsLocationsLayer = null;
    }
  }

  onUpdateNeighborhoodsData() {
    const { neighborhoods } = this.props;
    const neighborhoodsEntries = Object.entries(neighborhoods ?? {});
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
      viewType: ViewType.SPATIAL,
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
    const {
      obsCentroidsIndex,
      obsCentroids,
    } = this.props;
    super.viewInfoDidUpdate(
      obsCentroidsIndex,
      obsCentroids,
      makeDefaultGetObsCoords,
    );
  }

  recenter() {
    const { originalViewState, setViewState } = this.props;
    const [x, y, z] = originalViewState?.target ?? [];
    if (typeof x === 'number' && typeof y === 'number' && typeof originalViewState?.zoom === 'number') {
      // The spatial view sets a falsy target z to null.
      setViewState({ target: [x, y, z ?? 0], zoom: originalViewState.zoom });
    }
  }

  /**
   * Here, asynchronously check whether props have
   * updated which require re-computing memoized variables,
   * followed by a re-render.
   * This function does not follow React conventions or paradigms,
   * it is only implemented this way to try to squeeze out
   * performance.
   * @param prevProps The previous props to diff against.
   */
  componentDidUpdate(prevProps: SpatialProps) {
    this.viewInfoDidUpdate();

    const shallowDiff = (propName: keyof SpatialProps) => (
      prevProps[propName] !== this.props[propName]
    );
    let forceUpdate = false;
    if (
      ([
        'obsSegmentations',
        'obsSegmentationsType',
        'obsCentroids',
      ] as const).some(shallowDiff)
    ) {
      // Cells data changed.
      this.onUpdateCellsData();
      forceUpdate = true;
    }

    if ((['cellColors'] as const).some(shallowDiff)) {
      // Cells Color layer props changed.
      // Must come before onUpdateCellsLayer
      // since the new layer may use the new processed color data.
      this.onUpdateCellColors();
      forceUpdate = true;
    }

    if ((['expressionData'] as const).some(shallowDiff)) {
      // Expression data prop changed.
      // Must come before onUpdateCellsLayer
      // since the new layer may use the new processed expression data.
      this.onUpdateExpressionData();
      forceUpdate = true;
    }

    if (
      ([
        'obsSegmentationsLayerDefs',
        'obsSegmentations',
        'obsSegmentationsIndex',
        'obsSegmentationsType',
        'obsCentroids',
        'obsCentroidsIndex',
        'hasSegmentations',
        'cellFilter',
        'cellSelection',
        'geneExpressionColormapRange',
        'expressionData',
        'cellColorEncoding',
        'geneExpressionColormap',
        'segmentationLayerCallbacks',
        'getExpressionValue',
      ] as const).some(shallowDiff)
    ) {
      // Cells layer props changed.
      this.onUpdateCellsLayer();
      forceUpdate = true;
    }

    if (
      ([
        'obsLocations',
        'obsLocationsLabels',
        'obsLocationsFeatureIndex',
      ] as const).some(shallowDiff)
    ) {
      // Molecules data props changed.
      this.onUpdateMoleculesData();
      forceUpdate = true;
    }

    if (
      ([
        'obsLocationsLayerDefs',
        'obsLocations',
        'obsLocationsIndex',
        'obsLocationsLabels',
        'obsLocationsFeatureIndex',
      ] as const).some(shallowDiff)
    ) {
      // Molecules layer props changed.
      this.onUpdateMoleculesLayer();
      forceUpdate = true;
    }

    if ((['neighborhoods'] as const).some(shallowDiff)) {
      // Neighborhoods data changed.
      this.onUpdateNeighborhoodsData();
      forceUpdate = true;
    }

    if ((['neighborhoodLayerDefs', 'neighborhoods'] as const).some(shallowDiff)) {
      // Neighborhoods layer props changed.
      this.onUpdateNeighborhoodsLayer();
      forceUpdate = true;
    }

    if (
      ([
        'imageLayerDefs',
        'imageLayerLoaders',
        'cellColors',
        'cellHighlight',
        'geneExpressionColormapRange',
        'expressionData',
        'imageLayerCallbacks',
        'geneExpressionColormap',
        'photometricInterpretation',
      ] as const).some(shallowDiff)
    ) {
      // Image layers changed.
      this.onUpdateImages();
      forceUpdate = true;
    }

    if (([
      'annotationShapes', 'annotationOverlayVisible',
      'annotationSemanticZoom', 'annotationSelectedShapeUid',
      'annotationInProgressShape',
    ] as const).some(shallowDiff)) {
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
 * since we want to pass a ref
 * so that outer components can
 * access the grandchild DeckGL ref,
 * but we are using a class component.
 */
export default function SpatialWrapper(
  props: Omit<SpatialProps, 'deckRef'> & { ref?: RefObject<DeckRef | null> },
) {
  const { ref, ...otherProps } = props;
  return (
    <Spatial
      {...otherProps}
      deckRef={ref}
    />
  );
}
