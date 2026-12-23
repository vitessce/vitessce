import { describe, it, expect } from 'vitest';
import { toNgffV06Multiscale } from '@vitessce/zarr-utils';
import type { CoordinateTransformation } from '@vitessce/types';
import {
  coordinateTransformationsToMatrix,
  coordinateSystemTransformToMatrix,
  getDatasetScale,
  getSpatialAxisIndices,
} from './ngff-transforms.js';

const defaultAxes = [
  { type: 'time', name: 't' },
  { type: 'channel', name: 'c' },
  { type: 'space', name: 'z' },
  { type: 'space', name: 'y' },
  { type: 'space', name: 'x' },
];

describe('ngff-transforms.ts', () => {
  describe('coordinateTransformationsToMatrix', () => {
    it('returns an Array instance', () => {
      const transformations: CoordinateTransformation[] = [
        {
          type: 'translation',
          translation: [0, 0, 0, 1, 1],
        },
        {
          type: 'scale',
          scale: [1, 1, 0.5, 0.5, 0.5],
        },
      ];
      expect(coordinateTransformationsToMatrix(transformations, defaultAxes)).toEqual([
        0.5, 0, 0, 0,
        0, 0.5, 0, 0,
        0, 0, 0.5, 0,
        0.5, 0.5, 0, 1,
      ]);
    });
    it('returns Identity matrix when coordinateTransformations is null', () => {
      expect(coordinateTransformationsToMatrix(null, defaultAxes)).toEqual([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
    });

    it('supports 3D affine transformation, for coordinate system with C axis', () => {
      const coordinateTransformations: CoordinateTransformation[] = [
        { type: 'scale', scale: [1, 1, 1, 1] },
        {
          type: 'affine',
          affine: [
            [1, 0, 0, 0, 0],
            [0, 0, 0, 1, 0],
            [0, 0, 1, 0, 0],
            [0, 13.76, 0, 0, -13.76],
          ],
          input: {
            name: 'czyx',
            axes: [
              { type: 'channel', name: 'c' },
              { type: 'space', name: 'x' },
              { type: 'space', name: 'y' },
              { type: 'space', name: 'z' },
            ],
          },
          output: {
            name: 'global',
            axes: [
              // Notice: swap-axes (CXYZ to CZYX).
              { type: 'channel', name: 'c' },
              { type: 'space', name: 'z' },
              { type: 'space', name: 'y' },
              { type: 'space', name: 'x' },
            ],
          },
        },
      ];
      const axes = [
        { type: 'channel', name: 'c' },
        { type: 'space', name: 'x' },
        { type: 'space', name: 'y' },
        { type: 'space', name: 'z' },
      ];
      // Column-major. The affine rows follow the output axes (c, z, y, x)
      // and its columns follow the input axes (c, x, y, z):
      // z' = z, y' = y, x' = 13.76 * x - 13.76.
      expect(coordinateTransformationsToMatrix(coordinateTransformations, axes)).toEqual([
        13.76, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        -13.76, 0, 0, 1,
      ]);
    });
    it('supports 3D affine transformation, for coordinate system without C axis', () => {
      const coordinateTransformations: CoordinateTransformation[] = [
        { type: 'scale', scale: [1, 1, 1] },
        {
          type: 'affine',
          affine: [
            [0, 0, 1, 0],
            [0, 1, 0, 0],
            [13.76, 0, 0, -13.76],
          ],
          input: {
            name: 'zyx',
            axes: [
              { type: 'space', name: 'z' },
              { type: 'space', name: 'y' },
              { type: 'space', name: 'x' },
            ],
          },
          output: {
            name: 'global',
            axes: [
              // Notice: swap-axes (ZYX to XYZ).
              { type: 'space', name: 'x' },
              { type: 'space', name: 'y' },
              { type: 'space', name: 'z' },
            ],
          },
        },
      ];
      const axes = [
        { type: 'space', name: 'z' },
        { type: 'space', name: 'y' },
        { type: 'space', name: 'x' },
      ];
      // Column-major. The affine rows follow the output axes (x, y, z)
      // and its columns follow the input axes (z, y, x):
      // x' = x, y' = y, z' = 13.76 * z - 13.76.
      expect(coordinateTransformationsToMatrix(coordinateTransformations, axes)).toEqual([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 13.76, 0,
        0, 0, -13.76, 1,
      ]);
    });
  });
  describe('coordinateSystemTransformToMatrix (SpatialData pre-v0.6 format)', () => {
    it('supports transformations from visium_hd_3.0.0_io.zip labels/rasterized_016um element', () => {
      const zattrs = {
        'image-label': {
          version: '0.4-dev-spatialdata',
        },
        multiscales: [
          {
            axes: [
              {
                name: 'y',
                type: 'space',
              },
              {
                name: 'x',
                type: 'space',
              },
            ],
            coordinateTransformations: [
              {
                input: {
                  axes: [
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'yx',
                },
                output: {
                  axes: [
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'Visium_HD_Mouse_Small_Intestine',
                },
                transformations: [
                  {
                    input: {
                      axes: [
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'yx',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    transformations: [
                      {
                        affine: [
                          [
                            -0.38,
                            58.43,
                            257.07,
                          ],
                          [
                            -58.42,
                            -0.38,
                            24102.79,
                          ],
                        ],
                        input: {
                          axes: [
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'yx',
                        },
                        output: {
                          axes: [
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'global',
                        },
                        type: 'affine',
                      },
                    ],
                    type: 'sequence',
                  },
                  {
                    input: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'xy',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    type: 'identity',
                  },
                ],
                type: 'sequence',
              },
              {
                input: {
                  axes: [
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'yx',
                },
                output: {
                  axes: [
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'Visium_HD_Mouse_Small_Intestine_downscaled_hires',
                },
                transformations: [
                  {
                    input: {
                      axes: [
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'yx',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    transformations: [
                      {
                        affine: [
                          [
                            -0.38,
                            58.43,
                            257.07,
                          ],
                          [
                            -58.42,
                            -0.38,
                            24102.79,
                          ],
                        ],
                        input: {
                          axes: [
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'yx',
                        },
                        output: {
                          axes: [
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'global',
                        },
                        type: 'affine',
                      },
                    ],
                    type: 'sequence',
                  },
                  {
                    input: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'xy',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    scale: [
                      0.25,
                      0.25,
                    ],
                    type: 'scale',
                  },
                ],
                type: 'sequence',
              },
              {
                input: {
                  axes: [
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'yx',
                },
                output: {
                  axes: [
                    {
                      name: 'x',
                      type: 'space',
                      unit: 'unit',
                    },
                    {
                      name: 'y',
                      type: 'space',
                      unit: 'unit',
                    },
                  ],
                  name: 'Visium_HD_Mouse_Small_Intestine_downscaled_lowres',
                },
                transformations: [
                  {
                    input: {
                      axes: [
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'yx',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    transformations: [
                      {
                        affine: [
                          [
                            -0.38,
                            58.43,
                            257.07,
                          ],
                          [
                            -58.42,
                            -0.38,
                            24102.79,
                          ],
                        ],
                        input: {
                          axes: [
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'yx',
                        },
                        output: {
                          axes: [
                            {
                              name: 'x',
                              type: 'space',
                              unit: 'unit',
                            },
                            {
                              name: 'y',
                              type: 'space',
                              unit: 'unit',
                            },
                          ],
                          name: 'global',
                        },
                        type: 'affine',
                      },
                    ],
                    type: 'sequence',
                  },
                  {
                    input: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'xy',
                    },
                    output: {
                      axes: [
                        {
                          name: 'x',
                          type: 'space',
                          unit: 'unit',
                        },
                        {
                          name: 'y',
                          type: 'space',
                          unit: 'unit',
                        },
                      ],
                      name: 'global',
                    },
                    scale: [
                      0.025,
                      0.025,
                    ],
                    type: 'scale',
                  },
                ],
                type: 'sequence',
              },
            ],
            datasets: [
              {
                coordinateTransformations: [
                  {
                    scale: [
                      1.0,
                      1.0,
                    ],
                    type: 'scale',
                  },
                ],
                path: '0',
              },
            ],
            name: 'rasterized_016um',
            version: '0.4-dev-spatialdata',
          },
        ],
        spatialdata_attrs: {
          version: '0.2',
        },
      };
      const firstMultiscales = zattrs.multiscales[0];
      const targetCoordinateSystem = 'Visium_HD_Mouse_Small_Intestine';
      const matrix = coordinateSystemTransformToMatrix(
        toNgffV06Multiscale(firstMultiscales),
        targetCoordinateSystem,
      );
      expect(matrix).toEqual([
        58.43, -0.38, 0, 0,
        -0.38, -58.42, 0, 0,
        0, 0, 1, 0,
        257.07, 24102.79, 0, 1,
      ]);
    });
  });

  describe('getSpatialAxisIndices', () => {
    it('maps x, y, and z by name, and other axes to -1', () => {
      expect(getSpatialAxisIndices([
        { name: 'c', type: 'channel' },
        { name: 'x', type: 'space' },
        { name: 'y', type: 'space' },
      ])).toEqual([-1, 0, 1]);
    });
    it('maps other spatial axis names by position', () => {
      expect(getSpatialAxisIndices([
        { name: 'c', type: 'channel' },
        { name: 'j', type: 'space' },
        { name: 'i', type: 'space' },
      ])).toEqual([-1, 1, 0]);
    });
  });

  describe('coordinateSystemTransformToMatrix (OME-NGFF v0.6)', () => {
    // From the OME-NGFF v0.6 specification:
    // examples/multiscales_strict/multiscales_transformations.json
    const multiscale = {
      coordinateSystems: [
        {
          name: 'physical',
          axes: [
            { name: 'y', type: 'space', unit: 'micrometer' },
            { name: 'x', type: 'space', unit: 'micrometer' },
          ],
        },
        {
          name: 'intrinsic',
          axes: [
            { name: 'y', type: 'space', unit: 'micrometer' },
            { name: 'x', type: 'space', unit: 'micrometer' },
          ],
        },
      ],
      datasets: [
        {
          path: 's0',
          coordinateTransformations: [{
            type: 'sequence',
            transformations: [
              { type: 'scale', scale: [2, 3] },
              { type: 'translation', translation: [0.5, 1] },
            ],
            input: { path: 's0' },
            output: { name: 'intrinsic' },
          }],
        },
      ],
      coordinateTransformations: [
        {
          scale: [10, 10],
          type: 'scale',
          input: { name: 'intrinsic' },
          output: { name: 'physical' },
        },
      ],
    };

    it('maps to the intrinsic coordinate system by default', () => {
      // x' = 3x + 1, y' = 2y + 0.5
      expect(coordinateSystemTransformToMatrix(multiscale)).toEqual([
        3, 0, 0, 0,
        0, 2, 0, 0,
        0, 0, 1, 0,
        1, 0.5, 0, 1,
      ]);
    });

    it('maps to a named coordinate system', () => {
      expect(coordinateSystemTransformToMatrix(multiscale, 'physical')).toEqual([
        30, 0, 0, 0,
        0, 20, 0, 0,
        0, 0, 1, 0,
        10, 5, 0, 1,
      ]);
    });

    it('traverses transformations in reverse using their inverse', () => {
      const reversed = {
        ...multiscale,
        coordinateTransformations: [{
          type: 'translation',
          translation: [100, 200],
          input: { name: 'physical' },
          output: { name: 'intrinsic' },
        }],
      };
      // x' = 3x + 1 - 200, y' = 2y + 0.5 - 100
      expect(coordinateSystemTransformToMatrix(reversed, 'physical')).toEqual([
        3, 0, 0, 0,
        0, 2, 0, 0,
        0, 0, 1, 0,
        -199, -99.5, 0, 1,
      ]);
    });

    it('prefers a forward transformation over the inverse of another', () => {
      const bothDirections = {
        ...multiscale,
        coordinateTransformations: [
          ...multiscale.coordinateTransformations,
          {
            type: 'scale',
            scale: [7, 7],
            input: { name: 'physical' },
            output: { name: 'intrinsic' },
          },
        ],
      };
      expect(coordinateSystemTransformToMatrix(bothDirections, 'physical'))
        .toEqual(coordinateSystemTransformToMatrix(multiscale, 'physical'));
    });

    it('ignores transformations to coordinate systems of child label images', () => {
      const withLabels = {
        ...multiscale,
        coordinateTransformations: [
          {
            type: 'scale',
            scale: [5, 5],
            input: { name: 'intrinsic' },
            output: { name: 'intrinsic', path: 'labels/cells' },
          },
          ...multiscale.coordinateTransformations,
        ],
      };
      expect(coordinateSystemTransformToMatrix(withLabels, 'physical'))
        .toEqual(coordinateSystemTransformToMatrix(multiscale, 'physical'));
    });

    it('throws for an unknown coordinate system', () => {
      expect(() => coordinateSystemTransformToMatrix(multiscale, 'global'))
        .toThrow('No coordinate system named "global" was found.');
    });

    it('supports mapAxis, rotation, and affine transformations with a channel axis', () => {
      const cyx = [
        { name: 'c', type: 'channel', discrete: true },
        { name: 'y', type: 'space' },
        { name: 'x', type: 'space' },
      ];
      const base = {
        coordinateSystems: [
          { name: 'intrinsic', axes: cyx },
          { name: 'out', axes: cyx },
        ],
        datasets: [{
          path: '0',
          coordinateTransformations: [{
            type: 'identity', input: { path: '0' }, output: { name: 'intrinsic' },
          }],
        }],
      };
      const withTransform = (transform: { type: string; [key: string]: unknown }) => ({
        ...base,
        coordinateTransformations: [{
          ...transform,
          input: { name: 'intrinsic' },
          output: { name: 'out' },
        }],
      });
      // Swap y and x.
      expect(coordinateSystemTransformToMatrix(withTransform({ type: 'mapAxis', mapAxis: [0, 2, 1] }), 'out')).toEqual([
        0, 1, 0, 0,
        1, 0, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      // y' = -x, x' = y (rotation by 90 degrees).
      expect(coordinateSystemTransformToMatrix(withTransform({
        type: 'rotation',
        rotation: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
      }), 'out')).toEqual([
        0, -1, 0, 0,
        1, 0, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      // From the OME-NGFF v0.6 specification:
      // examples/transformations/affine2d2d_with_channel.json
      // y' = y + 2x + 3, x' = 4y + 5x + 6
      expect(coordinateSystemTransformToMatrix(withTransform({
        type: 'affine',
        affine: [[1, 0, 0, 0], [0, 1, 2, 3], [0, 4, 5, 6]],
      }), 'out')).toEqual([
        5, 2, 0, 0,
        4, 1, 0, 0,
        0, 0, 1, 0,
        6, 3, 0, 1,
      ]);
    });
  });

  describe('getDatasetScale', () => {
    it('gives the scale of a dataset, ignoring translations', () => {
      expect(getDatasetScale({
        path: '1',
        coordinateTransformations: [{
          type: 'sequence',
          transformations: [
            { type: 'scale', scale: [1, 1, 0.4, 0.2, 0.2] },
            { type: 'translation', translation: [0, 0, 0, 0.1, 0.1] },
          ],
          input: { path: '1' },
          output: { name: 'physical' },
        }],
      })).toEqual([1, 1, 0.4, 0.2, 0.2]);
    });

    it('multiplies scales, including those within sequences', () => {
      expect(getDatasetScale({
        coordinateTransformations: [{
          type: 'sequence',
          input: { path: '0' },
          output: { name: 'physical' },
          transformations: [
            { type: 'scale', scale: [2, 4, 4] },
            { type: 'scale', scale: [1, 0.5, 0.25] },
          ],
        }],
      })).toEqual([2, 2, 1]);
    });

    it('gives undefined without a scale', () => {
      expect(getDatasetScale({ path: '0' })).toBeUndefined();
      expect(getDatasetScale(undefined)).toBeUndefined();
      expect(getDatasetScale({
        coordinateTransformations: [{ type: 'identity' }],
      })).toBeUndefined();
    });
  });
});
