import { describe, expect, it } from 'vitest';
import { CoordinationType } from '@vitessce/constants-internal';
import { baseCoordinationTypeDefs } from './coordination-types.js';

describe('coordination type schemas', () => {
  it('keeps the metersPerUnit of a spatialCameraSnapshot', () => {
    const { schema } = baseCoordinationTypeDefs[CoordinationType.SPATIAL_CAMERA_SNAPSHOT];
    const snapshot = schema.parse({
      position: [1, 2, 3],
      quaternion: [0, 0, 0, 1],
      projectionScale: 100,
      fovDegrees: 45,
      metersPerUnit: 1e-9,
    });
    expect(snapshot?.metersPerUnit).toEqual(1e-9);
  });

  it('keeps the source of a spatialCameraSnapshot', () => {
    const { schema } = baseCoordinationTypeDefs[CoordinationType.SPATIAL_CAMERA_SNAPSHOT];
    const snapshot = schema.parse({
      position: [1, 2, 3],
      quaternion: [0, 0, 0, 1],
      projectionScale: 100,
      fovDegrees: 45,
      source: 'neuroglancer',
    });
    expect(snapshot?.source).toEqual('neuroglancer');
  });

  it('accepts the sampleSetSelection obsColorEncoding that the treemap sets', () => {
    const { schema } = baseCoordinationTypeDefs[CoordinationType.OBS_COLOR_ENCODING];
    expect(schema.safeParse('sampleSetSelection').success).toBe(true);
  });
});
