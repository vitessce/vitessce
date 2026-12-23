import { describe, it, expect } from 'vitest';
import {
  normalizeOmeNgffAttrs,
  toNgffV06Multiscale,
  lowercaseNgffAxisNames,
  getIntrinsicCoordinateSystem,
  getIntrinsicCoordinateSystemName,
  normalizeSpatialDataElementTransformations,
  isSpatialDataRasterElement,
} from './ome-ngff-normalize.js';
import type { NgffMultiscale } from './ome-ngff-normalize.js';

const tczyx = [
  { name: 't', type: 'time' },
  { name: 'c', type: 'channel' },
  { name: 'z', type: 'space' },
  { name: 'y', type: 'space' },
  { name: 'x', type: 'space' },
];

describe('toNgffV06Multiscale', () => {
  it('converts v0.4 metadata, composing multiscale-level transformations with each dataset', () => {
    const v04 = {
      version: '0.4',
      name: 'image',
      axes: [
        { name: 'c', type: 'channel' },
        { name: 'y', type: 'space', unit: 'micrometer' },
        { name: 'x', type: 'space', unit: 'micrometer' },
      ],
      datasets: [
        { path: '0', coordinateTransformations: [{ type: 'scale', scale: [1, 0.5, 0.5] }] },
        {
          path: '1',
          coordinateTransformations: [
            { type: 'scale', scale: [1, 1, 1] },
            { type: 'translation', translation: [0, 0.25, 0.25] },
          ],
        },
      ],
      coordinateTransformations: [{ type: 'scale', scale: [1, 2, 2] }],
    };
    expect(toNgffV06Multiscale(v04)).toEqual({
      version: '0.4',
      name: 'image',
      coordinateSystems: [{ name: 'cyx', axes: v04.axes }],
      datasets: [
        {
          path: '0',
          coordinateTransformations: [{
            type: 'scale',
            scale: [1, 1, 1],
            input: { path: '0' },
            output: { name: 'cyx' },
          }],
        },
        {
          path: '1',
          coordinateTransformations: [{
            type: 'sequence',
            transformations: [
              { type: 'scale', scale: [1, 2, 2] },
              { type: 'translation', translation: [0, 0.5, 0.5] },
            ],
            input: { path: '1' },
            output: { name: 'cyx' },
          }],
        },
      ],
    });
  });

  it('assumes TCZYX axes and identity transformations for v0.1 and v0.2', () => {
    const result = toNgffV06Multiscale({ datasets: [{ path: '0' }] });
    expect(result.coordinateSystems).toEqual([{ name: 'tczyx', axes: tczyx }]);
    expect(result.datasets[0].coordinateTransformations).toEqual([{
      type: 'identity', input: { path: '0' }, output: { name: 'tczyx' },
    }]);
  });

  it('converts v0.3 axis names and lowercases them', () => {
    const result = toNgffV06Multiscale({ axes: ['Z', 'Y', 'X'], datasets: [{ path: '0' }] });
    expect(getIntrinsicCoordinateSystem(result)?.axes).toEqual([
      { name: 'z', type: 'space' },
      { name: 'y', type: 'space' },
      { name: 'x', type: 'space' },
    ]);
  });

  it('converts SpatialData pre-v0.6 metadata to named coordinate systems', () => {
    const yx = [
      { name: 'y', type: 'space', unit: 'unit' },
      { name: 'x', type: 'space', unit: 'unit' },
    ];
    const result = toNgffV06Multiscale({
      axes: [{ name: 'y', type: 'space' }, { name: 'x', type: 'space' }],
      datasets: [{ path: 's0', coordinateTransformations: [{ type: 'scale', scale: [1, 1] }] }],
      coordinateTransformations: [{
        type: 'identity',
        input: { name: 'yx', axes: yx },
        output: { name: 'global', axes: yx },
      }],
    });
    expect(getIntrinsicCoordinateSystemName(result)).toBe('yx');
    expect(result.coordinateSystems.map(cs => cs.name)).toEqual(['yx', 'global']);
    expect(result.coordinateSystems[1].axes).toEqual(yx);
    expect(result.coordinateTransformations).toEqual([{
      type: 'identity',
      input: { name: 'yx' },
      output: { name: 'global' },
    }]);
  });

  it('gives a distinct name to reused coordinate system names with other axes', () => {
    const axes = (...names: string[]) => names.map(name => ({ name, type: 'space' }));
    const result = toNgffV06Multiscale({
      axes: axes('y', 'x'),
      datasets: [{ path: '0' }],
      coordinateTransformations: [{
        type: 'sequence',
        input: { name: 'yx', axes: axes('y', 'x') },
        output: { name: 'global', axes: axes('y', 'x') },
        transformations: [{
          type: 'identity',
          input: { name: 'yx', axes: axes('y', 'x') },
          output: { name: 'global', axes: axes('x', 'y') },
        }],
      }],
    });
    expect(result.coordinateSystems.map(cs => cs.name)).toEqual(['yx', 'global', 'global[x,y]']);
    expect(result.coordinateTransformations?.[0].transformations).toEqual([{
      type: 'identity', input: { name: 'yx' }, output: { name: 'global[x,y]' },
    }]);
  });

  it('keeps v0.6 metadata, lowercasing axis names', () => {
    const v06 = {
      coordinateSystems: [{ name: 'physical', axes: [{ name: 'Y', type: 'space' }, { name: 'X', type: 'space' }] }],
      datasets: [{
        path: 's0',
        coordinateTransformations: [{
          type: 'scale', scale: [1, 1], input: { path: 's0' }, output: { name: 'physical' },
        }],
      }],
    };
    const result = toNgffV06Multiscale(v06);
    expect(result.datasets).toBe(v06.datasets);
    expect(result.coordinateSystems[0].axes).toEqual([
      { name: 'y', type: 'space' },
      { name: 'x', type: 'space' },
    ]);
  });
});

describe('normalizeOmeNgffAttrs', () => {
  it('hoists the ome key (v0.5+) and normalizes each multiscale', () => {
    const result = normalizeOmeNgffAttrs({
      ome: {
        version: '0.5',
        multiscales: [{ axes: ['y', 'x'], datasets: [{ path: '0' }] }],
        omero: { channels: [] },
      },
      spatialdata_attrs: { version: '0.3' },
    }) as Record<string, unknown>;
    expect(result.version).toBe('0.5');
    expect(result.omero).toEqual({ channels: [] });
    expect(result.spatialdata_attrs).toEqual({ version: '0.3' });
    const [multiscale] = result.multiscales as NgffMultiscale[];
    expect(getIntrinsicCoordinateSystemName(multiscale)).toBe('yx');
  });

  it('leaves attributes without multiscales unchanged', () => {
    expect(normalizeOmeNgffAttrs({ foo: 1 })).toEqual({ foo: 1 });
  });
});

describe('lowercaseNgffAxisNames', () => {
  it('lowercases axis names and keeps their other properties', () => {
    // As in Zebrahub ZSNS003.ome.zarr.
    const axes = [
      { name: 'T', type: 'time', unit: 'second' },
      { name: 'C', type: 'channel' },
      { name: 'X', type: 'space', unit: 'micrometer' },
    ];
    expect(lowercaseNgffAxisNames(axes)).toEqual([
      { name: 't', type: 'time', unit: 'second' },
      { name: 'c', type: 'channel' },
      { name: 'x', type: 'space', unit: 'micrometer' },
    ]);
    // The input is not mutated.
    expect(axes[0].name).toBe('T');
  });

  it('leaves names that would collide unchanged', () => {
    const axes = [{ name: 'x', type: 'space' }, { name: 'X', type: 'space' }];
    expect(lowercaseNgffAxisNames(axes)).toEqual(axes);
  });
});

describe('normalizeSpatialDataElementTransformations', () => {
  it('puts the intrinsic coordinate system of points or shapes first', () => {
    const xy = [
      { name: 'x', type: 'space', unit: 'unit' },
      { name: 'y', type: 'space', unit: 'unit' },
    ];
    const result = normalizeSpatialDataElementTransformations({
      axes: ['x', 'y'],
      coordinateTransformations: [{
        type: 'scale',
        scale: [2, 2],
        input: { name: 'xy', axes: xy },
        output: { name: 'global', axes: xy },
      }],
    });
    expect(result.coordinateSystems).toEqual([
      { name: 'xy', axes: [{ name: 'x', type: 'space' }, { name: 'y', type: 'space' }] },
      { name: 'global', axes: xy },
    ]);
    expect(getIntrinsicCoordinateSystemName(result)).toBe('xy');
    expect(result.coordinateTransformations).toEqual([{
      type: 'scale', scale: [2, 2], input: { name: 'xy' }, output: { name: 'global' },
    }]);
  });
});

describe('isSpatialDataRasterElement', () => {
  it('detects SpatialData elements by their attributes or version strings', () => {
    expect(isSpatialDataRasterElement({ spatialdata_attrs: {} })).toBe(true);
    expect(isSpatialDataRasterElement({ version: '0.5-dev-spatialdata' })).toBe(true);
    expect(isSpatialDataRasterElement({ multiscales: [{ version: '0.4-dev-spatialdata' }] })).toBe(true);
    expect(isSpatialDataRasterElement({ version: '0.6', multiscales: [{}] })).toBe(false);
    expect(isSpatialDataRasterElement(null)).toBe(false);
  });
});
