import { describe, it, expect } from 'vitest';
import { vectorFromArray, Binary } from 'apache-arrow';
import WKB from 'ol/format/WKB.js';
import type Geometry from 'ol/geom/Geometry.js';
import Point from 'ol/geom/Point.js';
import Polygon from 'ol/geom/Polygon.js';
import MultiPolygon from 'ol/geom/MultiPolygon.js';
import { decodeWkbPoints, decodeWkbPolygons } from './SpatialDataShapesSource.js';

function toWkbColumn(geometries: Geometry[]) {
  const wkb = new WKB({ hex: false });
  const values = geometries.map((geom) => {
    const bytes = wkb.writeGeometry(geom);
    if (!(bytes instanceof ArrayBuffer)) {
      throw new Error('Expected binary WKB output.');
    }
    return new Uint8Array(bytes);
  });
  return vectorFromArray(values, new Binary());
}

const square = [[0, 0], [1, 0], [1, 1], [0, 0]];
const hole = [[0.2, 0.2], [0.4, 0.2], [0.4, 0.4], [0.2, 0.2]];
const triangle = [[5, 5], [6, 5], [5, 6], [5, 5]];

describe('SpatialDataShapesSource WKB decoding', () => {
  it('decodes points as [x, y] pairs', () => {
    const column = toWkbColumn([new Point([1, 2]), new Point([3.5, -4])]);
    expect(decodeWkbPoints(column)).toEqual([[1, 2], [3.5, -4]]);
  });

  it('decodes the exterior ring of each polygon', () => {
    const column = toWkbColumn([new Polygon([square, hole]), new Polygon([triangle])]);
    expect(decodeWkbPolygons(column)).toEqual([square, triangle]);
  });

  it('decodes the exterior ring of the first polygon of a multipolygon', () => {
    const column = toWkbColumn([new MultiPolygon([[square, hole], [triangle]])]);
    expect(decodeWkbPolygons(column)).toEqual([square]);
  });
});
