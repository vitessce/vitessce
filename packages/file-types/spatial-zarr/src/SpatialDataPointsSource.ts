/* eslint-disable no-underscore-dangle */
import { bigInt64ToNumberArray, toNumericArray } from '@vitessce/zarr';
import type { NumberTypedArray } from '@vitessce/zarr';
import { normalizeAxes } from '@vitessce/spatial-utils';
import type { Table } from 'apache-arrow';
import SpatialDataTableSource from './SpatialDataTableSource.js';
import type { TileBbox } from './parquet-query-utils.js';
import { getElementNgffMetadata, getSpatialDataAttrs } from './utils.js';


/*
 * Notes from https://spatialdata.scverse.org/en/stable/design_doc.html#points as of July 18, 2025:
 *
 * > This representation is still under discussion and it might change...
 * > Coordinates of points for single molecule data.
 * > Each observation is a point, and might have additional information
 * > (intensity etc.).
 * > Current implementation represent points as a Parquet file and a
 * > dask.dataframe.DataFrame in memory.
 * > The requirements are the following:
 * > - The table MUST contains axis name to represent the axes.
 * >     - If it’s 2D, the axes should be ["x","y"].
 * >     - If it’s 3D, the axes should be ["x","y","z"].
 * > - It MUST also contains coordinates transformations in
 * >   dask.dataframe.DataFrame().attrs["transform"].
 * > Additional information is stored in
 * > dask.dataframe.DataFrame().attrs["spatialdata_attrs"]
 * > - It MAY also contains "feature_key", that is, the column name of
 * >   the table that refers to the features.
 * >     - This Series MAY be of type pandas.Categorical.
 * > - It MAY contains additional information in
 * >   dask.dataframe.DataFrame().attrs["spatialdata_attrs"], specifically:
 * >     - "instance_key": the column name of the table where unique
 * >       instance ids that this point refers to are stored, if available.
 */

const pointsElementRegex = /^points\/([^/]*)$/;
const pointsSubElementRegex = /^points\/([^/]*)\/(.*)$/;

function getPointsElementPath(arrPath: string | undefined) {
  if (arrPath) {
    const matches = arrPath.match(pointsSubElementRegex);
    if (matches && matches.length === 3) {
      return `points/${matches[1]}`;
    }
    const elementMatches = arrPath.match(pointsElementRegex);
    if (elementMatches && elementMatches.length === 2) {
      return `points/${elementMatches[1]}`;
    }
  }
  return ''; // TODO: throw an error?
}

function getColumnArray(arrowTable: Table, name: string): unknown {
  const column = arrowTable.getChild(name);
  if (!column) {
    throw new Error(`Column "${name}" not found in the arrow table.`);
  }
  return column.toArray();
}

function getFeatureKey(zattrs: Record<string, unknown>): string {
  const { feature_key: featureKey } = getSpatialDataAttrs(zattrs);
  if (typeof featureKey !== 'string') {
    throw new Error('Expected spatialdata_attrs.feature_key to be a string for points.');
  }
  return featureKey;
}

function getParquetPath(arrPath: string | undefined) {
  const elementPrefix = getPointsElementPath(arrPath);
  if (elementPrefix.startsWith('points/')) {
    return `${elementPrefix}/points.parquet`;
  }
  throw new Error(`Cannot determine parquet path for points array path: ${arrPath}`);
}

export default class SpatialDataPointsSource extends SpatialDataTableSource {
  /**
   *
   * @param path A path to within shapes.
   * @returns The format version.
   */
  async getPointsFormatVersion(path: string): Promise<unknown> {
    const zattrs = await this.loadSpatialDataElementAttrs(path);
    const { version: formatVersion } = getSpatialDataAttrs(zattrs);
    const encodingType = zattrs['encoding-type'];
    if (encodingType === 'ngff:points' && !(formatVersion === '0.1' || formatVersion === '0.2')) {
      throw new Error(
        `Unexpected version for points spatialdata_attrs: ${formatVersion}`,
      );
    }
    return formatVersion;
  }

  async loadPointsIndex(elementPath: string): Promise<ArrayLike<unknown> | null> {
    const parquetPath = getParquetPath(elementPath);
    const indexColumn = await this.loadParquetTableIndex(parquetPath);
    if (indexColumn) {
      return indexColumn.toArray();
    }
    return null;
  }

  /**
   *
   * @param elementPath The path to the points element,
   * like "points/element_name".
   * @returns A promise for a zarr array containing the data.
   */
  async loadPoints(elementPath: string): Promise<{
    data: NumberTypedArray[];
    shape: [number, number];
  }> {
    const parquetPath = getParquetPath(elementPath);

    const zattrs = await this.loadSpatialDataElementAttrs(elementPath);
    const { axes } = getElementNgffMetadata(zattrs);
    if (!axes) {
      throw new Error(`Expected axes for the points element ${elementPath}.`);
    }
    const normAxes = normalizeAxes(axes);
    const axisNames = normAxes.map(axis => axis.name);

    const columnNames = axisNames.filter(Boolean);
    const arrowTable = await this.loadParquetTable(parquetPath, columnNames);

    // TODO: this table will also contain the index column, and potentially the featureKey column.
    // Do something with these here, otherwise they will need to be loaded redundantly.

    const axisColumnArrs = axisNames.map(name => bigInt64ToNumberArray(
      toNumericArray(getColumnArray(arrowTable, name), `${parquetPath}/${name}`),
    ));

    return {
      shape: [axisColumnArrs.length, arrowTable.numRows],
      data: axisColumnArrs,
    };
  }

  /**
   *
   * @param elementPath The path to the points element,
   * like "points/element_name".
   * @param featureIndexColumnNameFromOptions The name
   * of the feature index column specified in the file definition options, if any.
   * @returns A promise for a zarr array containing the data.
   */
  async loadPointsFeatureIds(elementPath: string): Promise<ArrayLike<unknown>> {
    const parquetPath = getParquetPath(elementPath);

    const zattrs = await this.loadSpatialDataElementAttrs(elementPath);
    const featureKey = getFeatureKey(zattrs);

    // In the non-tiled case, we can load the string/categorical feature IDs directly,
    // since we are not loading an individual row group (using my forked parquet-wasm which
    // fails to load dictionary columns when loading individual row groups for some reason).
    const arrowTable = await this.loadParquetTable(parquetPath, [featureKey]);
    const column = arrowTable.getChild(featureKey);
    if (!column) {
      throw new Error(`Column "${featureKey}" not found in the arrow table.`);
    }
    // This .toArray should convert a categorical column to an array of
    // string values if necessary.
    // Just return the column of feature indices directly.
    return column.toArray();
  }

  /**
   *
   * @returns A promise for a zarr array containing the data.
   */
  async loadPointsInRect(
    elementPath: string,
    tileBbox: TileBbox,
    signal: AbortSignal | undefined,
    featureIndexColumnNameFromOptions: string | undefined,
    mortonCodeColumn: string | undefined,
  ): ReturnType<SpatialDataTableSource['loadParquetTableInRect']> {
    // Morton code rect querying functionality.
    // Reference: https://github.com/vitessce/vitessce-python/pull/476
    const parquetPath = getParquetPath(elementPath);
    const zattrs = await this.loadSpatialDataElementAttrs(elementPath);

    // Reference: https://github.com/vitessce/vitessce-python/blob/adb066c088307b658a45ca9cf2ab2d63effaa5ef/src/vitessce/data_utils/spatialdata_points_zorder.py#L458C15-L458C35
    const featureIndexColumnName = (
      featureIndexColumnNameFromOptions
      ?? `${getFeatureKey(zattrs)}_codes`
    );

    return this.loadParquetTableInRect(
      parquetPath, tileBbox, signal,
      featureIndexColumnName, mortonCodeColumn,
    );
  }

  async supportsLoadPointsInRect(
    elementPath: string, featureIndexColumnName: string, mortonCodeColumn: string | undefined,
  ): Promise<boolean> {
    const parquetPath = getParquetPath(elementPath);
    return this._supportsTiledPoints(parquetPath, featureIndexColumnName, mortonCodeColumn);
  }
}
