import {
  LoaderResult, AbstractTwoStepLoader,
} from '@vitessce/abstract';
import { UnknownSpatialDataFormatError } from '@vitessce/error';
import { isEqual } from 'lodash-es';
import { CoordinationLevel as CL } from '@vitessce/config';
import {
  coordinateSystemTransformToMatrix,
  normalizeSpatialDataElementTransformations,
} from '@vitessce/spatial-utils';
import type { z, obsPointsSpatialdataSchema } from '@vitessce/schemas';
import type { MatrixResult } from '@vitessce/types';
import type SpatialDataPointsSource from '../SpatialDataPointsSource.js';
import type { TileBbox } from '../parquet-query-utils.js';
import { getElementNgffMetadata, getSpatialDataAttrs } from '../utils.js';

type ModelMatrix = ReturnType<typeof coordinateSystemTransformToMatrix>;

type PointsInRect = Awaited<ReturnType<SpatialDataPointsSource['loadPointsInRect']>>;

type ObsPointsSpatialData = {
  // These are null when tiling is supported.
  obsIndex: string[] | null;
  obsPoints: MatrixResult | null;
  featureIds: ArrayLike<unknown> | null;
  obsPointsModelMatrix: ModelMatrix;
  obsPointsTilingType: 'tiled' | 'full';
  loadPointsInRect: (bounds: TileBbox, signal?: AbortSignal) => Promise<PointsInRect>;
};

function isSupportedVersion(formatVersion: unknown) {
  return formatVersion === '0.1' || formatVersion === '0.2';
}

/**
   * Loader for embedding arrays located in anndata.zarr stores.
   */
export default class SpatialDataObsPointsLoader
  extends AbstractTwoStepLoader<SpatialDataPointsSource> {
  declare options: z.infer<typeof obsPointsSpatialdataSchema>;

  locationsFeatureIndex: ArrayLike<unknown> | undefined;

  locations: MatrixResult | undefined;

  modelMatrix: ModelMatrix | undefined;

  async loadModelMatrix(): Promise<ModelMatrix> {
    const { path, coordinateSystem = 'global' } = this.options;
    if (this.modelMatrix) {
      return this.modelMatrix;
    }
    // Load the transformations from the .zattrs for the shapes
    const zattrs = await this.dataSource.loadSpatialDataElementAttrs(path);

    // According to the design doc for Points as of July 18, 2025:
    // > The table MUST contains axis name to represent the axes.
    // > - If 2D, the axes should be ["x","y"].
    // > - If 3D, the axes should be ["x","y","z"].
    // > It MUST also contain coordinate transformations.

    const { axes, coordinateTransformations } = getElementNgffMetadata(zattrs);

    if (!(isEqual(axes, ['x', 'y']) || isEqual(axes, ['x', 'y', 'z']))) {
      throw new Error('The axes must be ["x", "y"] for 2D or ["x", "y", "z"] for 3D.');
    }

    if (!coordinateTransformations) {
      throw new Error('The coordinate transformations metadata must be defined for point elements.');
    }

    // Convert to the OME-NGFF v0.6 shape (named coordinate systems).
    this.modelMatrix = coordinateSystemTransformToMatrix(
      normalizeSpatialDataElementTransformations({ axes, coordinateTransformations }),
      coordinateSystem,
    );
    return this.modelMatrix;
  }

  /**
     * Class method for loading embedding coordinates,
     * such as those from UMAP or t-SNE.
     * @returns A promise for an array of columns.
     */
  async loadPoints(): Promise<MatrixResult> {
    const { path } = this.options;

    // TODO: if points are XYZ, and in 2D rendering mode,
    // pass in the current Z index and filter
    // (after coordinate transformation?)

    if (this.locations) {
      return this.locations;
    }
    const formatVersion = await this.dataSource.getPointsFormatVersion(path);
    if (!isSupportedVersion(formatVersion)) {
      throw new UnknownSpatialDataFormatError('Only points format version 0.1 is supported.');
    }
    this.locations = await this.dataSource.loadPoints(path);
    return this.locations;
  }

  /**
     * Class method for loading the feature index column for points.
     * @returns A promise for a column array of integers.
     */
  async loadPointsFeatureIds(): Promise<ArrayLike<unknown>> {
    const { path } = this.options;

    if (this.locationsFeatureIndex) {
      return this.locationsFeatureIndex;
    }
    const formatVersion = await this.dataSource.getPointsFormatVersion(path);
    if (!isSupportedVersion(formatVersion)) {
      throw new UnknownSpatialDataFormatError('Only points format version 0.1 is supported.');
    }
    this.locationsFeatureIndex = await this.dataSource.loadPointsFeatureIds(path);
    return this.locationsFeatureIndex;
  }

  async loadPointsInRect(bounds: TileBbox, signal?: AbortSignal): Promise<PointsInRect> {
    const { path, featureIndexColumn, mortonCodeColumn } = this.options;

    // TODO: if points are XYZ, and in 2D rendering mode,
    // pass in the current Z index and filter
    // (after coordinate transformation?)

    // TODO: cache the format version associated with this path.
    const formatVersion = await this.dataSource.getPointsFormatVersion(path);
    if (!isSupportedVersion(formatVersion)) {
      throw new UnknownSpatialDataFormatError('Only points format version 0.1 is supported.');
    }
    // TODO: cacheing?
    return this.dataSource.loadPointsInRect(
      path, bounds, signal, featureIndexColumn, mortonCodeColumn,
    );
  }

  async loadObsIndex(): Promise<string[] | null> {
    const { tablePath, path } = this.options;
    if (tablePath) {
      return this.dataSource.loadObsIndex(tablePath);
    }
    const indexColumn = await this.dataSource.loadPointsIndex(path);
    if (indexColumn) {
      const obsIds = Array.from(indexColumn, i => String(i));
      return obsIds;
    }
    // TODO: if still no index column
    // (neither from AnnData.obs.index nor from parquet table index),
    // then create an index based on the row count?
    return null;
  }

  async supportsTiling(): Promise<boolean> {
    const {
      path,
      featureIndexColumn: featureIndexColumnNameFromOptions,
      mortonCodeColumn,
    } = this.options;

    const zattrs = await this.dataSource.loadSpatialDataElementAttrs(path);
    const { feature_key: featureKey } = getSpatialDataAttrs(zattrs);

    const featureIndexColumnName = (
      featureIndexColumnNameFromOptions
      // Reference: https://github.com/vitessce/vitessce-python/blob/adb066c088307b658a45ca9cf2ab2d63effaa5ef/src/vitessce/data_utils/spatialdata_points_zorder.py#L458C15-L458C35
        ?? `${String(featureKey)}_codes`
    );

    const [formatVersion, hasRequiredColumnsAndRowGroupSize] = await Promise.all([
      // Check the points format version.
      this.dataSource.getPointsFormatVersion(path),

      // Check the size of parquet row groups,
      // and for the presence of morton_code_2d and feature_index columns.
      this.dataSource.supportsLoadPointsInRect(
        path, featureIndexColumnName, mortonCodeColumn,
      ),
    ]);

    return (
      isSupportedVersion(formatVersion)
      && hasRequiredColumnsAndRowGroupSize
    );
  }

  async load(): Promise<LoaderResult<ObsPointsSpatialData>> {
    // We need these things regardless of tiling support.
    const [modelMatrix, supportsTiling] = await Promise.all([
      this.loadModelMatrix(),
      this.supportsTiling(),
    ]);

    const coordinationValues = {
      pointLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'point',
        obsColorEncoding: 'spatialLayerColor',
        spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 0.1,
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
      }),
    };

    // If tiling is not supported, we need to load all points and the obs index,
    // and the feature_index (or feature_type) column.
    let obsIndex: string[] | null = null;
    let obsPoints: MatrixResult | null = null;
    let featureIds: ArrayLike<unknown> | null = null;
    if (!supportsTiling) {
      // We need to load points in full.
      [obsIndex, obsPoints, featureIds] = await Promise.all([
        this.loadObsIndex(),
        this.loadPoints(),
        this.loadPointsFeatureIds(),
      ]);
    }

    return new LoaderResult(
      {
        // These will be null if tiling is supported.
        obsIndex,
        obsPoints,
        featureIds,
        obsPointsModelMatrix: modelMatrix,

        // Return 'tiled' if the morton_code_2d column
        // is present,
        // and the row group size is small enough.
        // Otherwise, return 'full'.
        obsPointsTilingType: (supportsTiling ? 'tiled' : 'full'),

        // TEMPORARY: probably makes more sense to pass the loader instance all the way down.
        // Caller can then decide whether to use loader.load vs. loader.loadPointsInRect.
        // May need another function such as loader.supportsPointInRect() true/false.
        loadPointsInRect: this.loadPointsInRect.bind(this),
      },
      null,
      coordinationValues,
    );
  }
}
