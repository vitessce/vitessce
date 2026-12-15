/* eslint-disable no-underscore-dangle */
import WKB from 'ol/format/WKB.js';
import Point from 'ol/geom/Point.js';
import Polygon from 'ol/geom/Polygon.js';
import MultiPolygon from 'ol/geom/MultiPolygon.js';
import type { Table, Vector } from 'apache-arrow';
import { basename, toNumericArray } from '@vitessce/zarr';
import type { Chunk } from 'zarrita';
import SpatialDataTableSource from './SpatialDataTableSource.js';
import { getSpatialDataAttrs, isRecord, toFloat32Array } from './utils.js';


// If the array path starts with table/something/rest
// capture table/something.

const shapesElementRegex = /^shapes\/([^/]*)$/;
const shapesSubElementRegex = /^shapes\/([^/]*)\/(.*)$/;

function getShapesElementPath(arrPath: string | undefined) {
  if (arrPath) {
    const matches = arrPath.match(shapesSubElementRegex);
    if (matches && matches.length === 3) {
      return `shapes/${matches[1]}`;
    }
    const elementMatches = arrPath.match(shapesElementRegex);
    if (elementMatches && elementMatches.length === 2) {
      return `shapes/${elementMatches[1]}`;
    }
  }
  return ''; // TODO: throw an error?
}

function getIndexPath(arrPath: string | undefined) {
  return `${getShapesElementPath(arrPath)}/Index`;
}

function getParquetPath(arrPath: string | undefined) {
  const elementPrefix = getShapesElementPath(arrPath);
  if (elementPrefix.startsWith('shapes/')) {
    return `${elementPrefix}/shapes.parquet`;
  }
  throw new Error(`Cannot determine parquet path for shapes array path: ${arrPath}`);
}

function readWkbGeometries(geometryColumn: Vector) {
  const wkb = new WKB();
  return Array.from(geometryColumn, (geom: unknown) => {
    if (!(geom instanceof Uint8Array)) {
      throw new Error('Expected binary values in the WKB geometry column.');
    }
    return wkb.readGeometry(geom);
  });
}

/**
 * Decode a WKB geometry column of points.
 * @returns Array of [x, y] coordinates.
 */
export function decodeWkbPoints(geometryColumn: Vector): number[][] {
  return readWkbGeometries(geometryColumn).map((geom) => {
    if (!(geom instanceof Point)) {
      throw new Error(`Expected Point geometries but got ${geom.getType()}`);
    }
    return geom.getCoordinates();
  });
}

/**
 * Decode a WKB geometry column of polygons or multipolygons.
 * Holes are dropped, and only the first polygon of a multipolygon is kept.
 * @returns Array of polygons, each as array of [x, y] pairs.
 */
export function decodeWkbPolygons(geometryColumn: Vector): number[][][] {
  // TODO: alternatively, use positionFormat: 'XY' and return flat coordinates again.
  // However this may complicate applying transformations, at least in the current way.
  // Reference: https://deck.gl/docs/api-reference/layers/polygon-layer#data-accessors
  return readWkbGeometries(geometryColumn).map((geom) => {
    if (geom instanceof Polygon) {
      // The first ring is the exterior.
      return geom.getCoordinates()[0];
    }
    if (geom instanceof MultiPolygon) {
      return geom.getCoordinates()[0][0];
    }
    throw new Error(`Expected Polygon or MultiPolygon geometries but got ${geom.getType()}`);
  });
}

export default class SpatialDataShapesSource extends SpatialDataTableSource {
  /**
   *
   * @param path A path to within shapes.
   * @returns The format version.
   */
  async getShapesFormatVersion(path: string): Promise<'0.1' | '0.2' | '0.3'> {
    const zattrs = await this.loadSpatialDataElementAttrs(path);
    const { version: formatVersion, geos: geosValue } = getSpatialDataAttrs(zattrs);
    const geos = isRecord(geosValue) ? geosValue : {}; // Used only by v0.1
    const encodingType = zattrs['encoding-type'];
    if (encodingType !== 'ngff:shapes' || !(
      (formatVersion === '0.1' && (geos.name === 'POINT' && geos.type === 0))
      || formatVersion === '0.2'
      || formatVersion === '0.3'
    )) {
      throw new Error(
        `Unexpected encoding type or version for shapes spatialdata_attrs: ${encodingType} ${formatVersion}`,
      );
    }
    return formatVersion;
  }

  /**
   * Class method for loading general numeric arrays.
   * @param path A string like obsm.X_pca.
   * @returns A promise for a zarr array containing the data.
   */
  async loadNumeric(path: string): Promise<Chunk<'float32'>> {
    const elementPath = getShapesElementPath(path);
    const formatVersion = await this.getShapesFormatVersion(elementPath);
    if (formatVersion === '0.1') {
      // Shapes v0.1 did not use Parquet, so we use the parent Zarr-based column loading function.
      const zarrArr = await super.loadNumeric(path);
      // TODO: move BigInt conversion into superclass
      return {
        stride: zarrArr.stride,
        shape: zarrArr.shape,
        data: toFloat32Array(toNumericArray(zarrArr.data, path)),
      };
    }
    const parquetPath = getParquetPath(path);
    const columnName = basename(path);
    const columns = [columnName];
    const arrowTable = await this.loadParquetTable(parquetPath, columns);
    const column = arrowTable.getChild(columnName);
    if (!column) {
      throw new Error(`Column ${columnName} not found in parquet table`);
    }
    const columnArr = toNumericArray(column.toArray(), path);
    return {
      shape: [columnArr.length],
      // TODO: support other kinds of TypedArrays via @vitessce/arrow-utils.
      data: toFloat32Array(columnArr),
      stride: [1],
    };
  }

  /**
   * Helper to get geometry column from Arrow table and check type.
   */
  // eslint-disable-next-line class-methods-use-this
  _getGeometryColumn(arrowTable: Table, columnName: string): Vector {
    const geometryColumn = arrowTable.getChild(columnName);
    if (!geometryColumn) {
      throw new Error(`Column ${columnName} not found in parquet table`);
    }
    if (geometryColumn.type.toString() !== 'Binary') {
      throw new Error(`Expected geometry column to have Binary type but got ${geometryColumn.type.toString()}`);
    }
    return geometryColumn;
  }

  /**
   * Helper to check if geometry column is WKB encoded.
   */
  // eslint-disable-next-line class-methods-use-this
  _isWkbColumn(arrowTable: Table, columnName: string): boolean {
    // From GeoPandas.to_parquet docs:
    // "By default, all geometry columns present are serialized to WKB format in the file"
    // Reference: https://geopandas.org/en/stable/docs/reference/api/geopandas.GeoDataFrame.to_parquet.html
    // TODO: support geoarrow serialization schemes in addition to WKB.

    // Check if the column has metadata indicating it is WKB encoded.
    // Reference: https://github.com/geopandas/geopandas/blob/6ab5a7145fa788d049a805f114bc46c6d0ed4507/geopandas/io/arrow.py#L172
    const geometryEncodingValue = arrowTable.schema.fields
      .find(field => field.name === columnName)
      ?.metadata?.get('ARROW:extension:name');

    if (!geometryEncodingValue) {
      // This may occur if the Parquet file was written by pre-1.0.0 geopandas,
      // which neither included the metadata nor supported alternative encodings.
      // Reference: https://github.com/vitessce/vitessce/issues/2265
      return true;
    }
    return geometryEncodingValue === 'geoarrow.wkb';
  }

  async loadShapesIndex(elementPath: string): Promise<ArrayLike<unknown> | null> {
    const formatVersion = await this.getShapesFormatVersion(elementPath);
    if (formatVersion === '0.1') {
      // Shapes v0.1 did not use Parquet, so we use the parent Zarr-based column loading function.
      return this._loadColumn(getIndexPath(elementPath));
    }

    const parquetPath = getParquetPath(elementPath);
    const indexColumn = await this.loadParquetTableIndex(parquetPath);
    if (indexColumn) {
      return indexColumn.toArray();
    }
    return null;
  }

  /**
   *
   * @returns A promise for a zarr array containing the data.
   */
  async loadPolygonShapes(path: string): Promise<{
    data: number[][][];
    shape: [number, null];
  }> {
    const columnName = basename(path);
    const parquetPath = getParquetPath(path);
    const arrowTable = await this.loadParquetTable(parquetPath);
    const geometryColumn = this._getGeometryColumn(arrowTable, columnName);
    if (this._isWkbColumn(arrowTable, columnName)) {
      // If the geometry column is WKB encoded, decode it.
      const polygons = decodeWkbPolygons(geometryColumn);
      // Return polygons as a ragged array.
      return {
        shape: [polygons.length, null], // Ragged array
        data: polygons,
      };
    }
    throw new Error('Unexpected encoding type for polygons, currently only WKB is supported');
  }

  /**
   *
   * @returns A promise for a zarr array containing the data.
   */
  async loadCircleShapes(path: string): Promise<{
    data: [Float32Array, Float32Array];
    shape: [number, number];
  }> {
    const columnName = basename(path);
    const parquetPath = getParquetPath(path);

    // TODO: specify columns here. TODO: also include the radius column if needed.
    // TODO: refactor to not load the table twice when radius is needed.

    const arrowTable = await this.loadParquetTable(parquetPath);
    const geometryColumn = this._getGeometryColumn(arrowTable, columnName);
    if (this._isWkbColumn(arrowTable, columnName)) {
      // If the geometry column is WKB encoded, decode it.
      const points = decodeWkbPoints(geometryColumn);
      // Return flat coordinates as a 2D array.
      return {
        shape: [2, points.length],
        data: [
          toFloat32Array(points.map(p => p[0])),
          toFloat32Array(points.map(p => p[1])),
        ],
      };
    }
    throw new Error('Unexpected encoding type for circles, currently only WKB is supported');
  }
}
