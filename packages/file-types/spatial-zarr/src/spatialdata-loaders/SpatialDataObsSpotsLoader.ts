import {
  LoaderResult, AbstractTwoStepLoader,
} from '@vitessce/abstract';
import { log } from '@vitessce/globals';
import { CoordinationLevel as CL } from '@vitessce/config';
import {
  coordinateSystemTransformToMatrix,
  normalizeSpatialDataElementTransformations,
} from '@vitessce/spatial-utils';
import { math } from '@vitessce/gl';
import type { z, obsSpotsSpatialdataSchema } from '@vitessce/schemas';
import type { MatrixResult } from '@vitessce/types';
import type SpatialDataShapesSource from '../SpatialDataShapesSource.js';
import { getElementNgffMetadata } from '../utils.js';
import {
  OLD_SHAPES_DEFAULT_AXES,
  OLD_SHAPES_DEFAULT_COORDINATE_TRANSFORMATIONS,
} from './old-defaults.js';

type ModelMatrix = ReturnType<typeof coordinateSystemTransformToMatrix>;

type ObsSpotsSpatialData = {
  obsIndex: string[] | null;
  obsSpots: MatrixResult;
};

function getCoordsPath(path: string) {
  return `${path}/coords`;
}

function getRadiusPath(path: string) {
  return `${path}/radius`;
}

function getGeometryPath(path: string) {
  return `${path}/geometry`;
}

/**
   * Loader for embedding arrays located in anndata.zarr stores.
   */
export default class SpatialDataObsSpotsLoader
  extends AbstractTwoStepLoader<SpatialDataShapesSource> {
  declare options: z.infer<typeof obsSpotsSpatialdataSchema>;

  radius: Float32Array | undefined;

  locations: MatrixResult | undefined;

  modelMatrix: ModelMatrix | undefined;

  async loadModelMatrix(): Promise<ModelMatrix> {
    const { path, coordinateSystem = 'global' } = this.options;
    if (this.modelMatrix) {
      return this.modelMatrix;
    }
    // Load the transformations from the .zattrs for the shapes
    const zattrs = await this.dataSource.loadSpatialDataElementAttrs(path);
    const ngffMetadata = getElementNgffMetadata(zattrs);

    // Convert the coordinate transformations to a modelMatrix.
    // For attrsVersion === "0.1", we can assume that there is always a
    // coordinate system which maps from the input "xy" to the specified
    // output coordinate system.

    // These should only not-be-present for very old objects
    // (zattrs.spatialdata_attrs.version == "0.1").
    const coordinateTransformations = (
      ngffMetadata.coordinateTransformations ?? OLD_SHAPES_DEFAULT_COORDINATE_TRANSFORMATIONS
    );
    const axes = ngffMetadata.axes ?? OLD_SHAPES_DEFAULT_AXES;

    // Convert to the OME-NGFF v0.6 shape (named coordinate systems).
    this.modelMatrix = coordinateSystemTransformToMatrix(
      normalizeSpatialDataElementTransformations({ axes, coordinateTransformations }),
      coordinateSystem,
    );
    return this.modelMatrix;
  }

  /**
     * Class method for loading embedding coordinates, such as those from UMAP or t-SNE.
     * @returns A promise for an array of columns.
     */
  async loadSpots(): Promise<MatrixResult> {
    const { path } = this.options;

    if (this.locations) {
      return this.locations;
    }
    const modelMatrix = await this.loadModelMatrix();

    const formatVersion = await this.dataSource.getShapesFormatVersion(path);
    // TODO: move versioned logic to the dataSource class?
    const { data: [xCoords, yCoords], shape: [, numSpots] } = formatVersion === '0.1'
      ? await this.dataSource.loadNumericForDims(getCoordsPath(path), [0, 1])
      : await this.dataSource.loadCircleShapes(getGeometryPath(path));

    // Apply transformation matrix to the coordinates
    // TODO: instead of applying here, pass matrix all the way down to WebGL shader
    // (or DeckGL layer)
    const transformedX = new Float32Array(numSpots);
    const transformedY = new Float32Array(numSpots);
    for (let i = 0; i < numSpots; i++) {
      const transformed = new math.Vector2(xCoords[i], yCoords[i])
        .transformAsPoint(modelMatrix);
      // eslint-disable-next-line prefer-destructuring
      transformedX[i] = transformed[0];
      // eslint-disable-next-line prefer-destructuring
      transformedY[i] = transformed[1];
    }
    this.locations = {
      shape: [2, numSpots],
      data: [transformedX, transformedY],
    };
    return this.locations;
  }

  async loadRadius(): Promise<Float32Array> {
    const { path } = this.options;
    if (this.radius) {
      return this.radius;
    }
    const modelMatrix = await this.loadModelMatrix();
    const { data: radius } = await this.dataSource.loadNumeric(getRadiusPath(path));
    const scaleFactors = modelMatrix.getScale();
    const xScaleFactor = scaleFactors[0];
    const yScaleFactor = scaleFactors[1];
    if (xScaleFactor !== yScaleFactor) {
      log.warn('Using x-axis scale factor for transformation of obsSpots, but x and y scale factors are not equal');
    }
    // Apply the scale factor to the radius column
    for (let i = 0; i < radius.length; i++) {
      radius[i] *= xScaleFactor;
    }
    this.radius = radius;
    return this.radius;
  }

  async loadObsIndex(): Promise<string[] | null> {
    const { tablePath, path } = this.options;
    if (tablePath) {
      return this.dataSource.loadObsIndex(tablePath);
    }
    const indexColumn = await this.dataSource.loadShapesIndex(path);
    if (indexColumn) {
      const obsIds = Array.from(indexColumn, i => String(i));
      return obsIds;
    }
    // TODO: if still no index column
    // (neither from AnnData.obs.index nor from parquet table index),
    // then create an index based on the row count?
    return null;
  }

  async load(): Promise<LoaderResult<ObsSpotsSpatialData>> {
    const [obsIndex, obsSpots, obsRadius] = await Promise.all([
      this.loadObsIndex(),
      this.loadSpots(),
      this.loadRadius(),
    ]);
    const spatialSpotRadius = obsRadius[0];

    const coordinationValues = {
      spotLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'spot',
        // obsColorEncoding: 'spatialLayerColor',
        // spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 1.0,
        spatialSpotRadius,
        spatialSpotShape: null,
        featureAggregationStrategy: null,
        // TODO: spatialSpotRadiusUnit: 'µm' or 'um'
        // after resolving https://github.com/vitessce/vitessce/issues/1760
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
      }),
    };
    return new LoaderResult(
      { obsIndex, obsSpots },
      null,
      coordinationValues,
    );
  }
}
