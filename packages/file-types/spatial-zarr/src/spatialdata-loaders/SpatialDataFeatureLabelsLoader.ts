import { FeatureLabelsAnndataLoader } from '@vitessce/zarr';
import type SpatialDataTableSource from '../SpatialDataTableSource.js';

/**
 * Loader for feature labels located in spatialdata.zarr stores.
 */
export default class SpatialDataFeatureLabelsLoader
  extends FeatureLabelsAnndataLoader<SpatialDataTableSource> {}
