import { describe, expect, it } from 'vitest';
import {
  multiplyQuat,
  conjQuat,
  eulerToQuaternion,
  quaternionToEuler,
  Q_Y_UP,
  diffCameraState,
  valueGreaterThanEpsilon,
  EPSILON_KEYS_MAPPING_NG,
  getAnnotationPropertyIndices,
  parseAnnotationChunkSegmentsWithPositions,
  parseAnnotationById,
  getVisibleAnnotationChunks,
  getMatrixRowIndices,
  type AnnotationSerializer,
} from './utils.js';

//  To normalize/map the angels between [-π, π]
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const close = (a: number, b: number, eps = 1e-6) => Math.abs(wrap(a - b)) < eps;

describe('Quaternion utilities', () => {
  it('multiplyQuat identity', () => {
    const I = [0, 0, 0, 1];
    const q = eulerToQuaternion(0.2, -0.5, 0.1);
    expect(multiplyQuat(I, q)).toEqual(expect.arrayContaining(q));
    expect(multiplyQuat(q, I)).toEqual(expect.arrayContaining(q));
  });

  // Tests the expected angle after Q_Y_UP
  it('Y-up flip maps (x, y, z) -> (x, -y, -z)', () => {
    const v: [number, number, number] = [0.3, 0.4, 0.0];
    const qVit = eulerToQuaternion(...v);
    const qNg = multiplyQuat(Q_Y_UP, qVit);
    const [pitch, yaw] = quaternionToEuler(qNg); // radians
    const ok = (close(pitch, -v[0]) && close(yaw, -v[1]))
    || (close(pitch, -v[0]) && close(yaw, Math.PI - v[1]));
    // Euler angles can give both yaw’ ≈ −yaw and yaw’ ≈ π − yaw
    // Alternative is to compare only Quaternion
    expect(ok).toBe(true);
  });

  //  Tests that applying and reversing Q_Y_UP gives back original orientation
  it('Q_Y_UP round trip', () => {
    const qVit = eulerToQuaternion(0.25, -0.7, 0);
    const qNg = multiplyQuat(Q_Y_UP, qVit);
    const qBack = multiplyQuat(conjQuat(Q_Y_UP), qNg);
    // equal up to sign
    const sameOrNeg = qBack.map((x, i) => Math.abs(x) - Math.abs(qVit[i]));
    sameOrNeg.forEach(d => expect(Math.abs(d)).toBeLessThan(1e-6));
  });
});

describe('diffCameraState', () => {
  const baseState = {
    projectionScale: 100,
    position: [0, 0, 0],
    projectionOrientation: [0, 0, 0, 1],
  };

  it('detects a single change past the projectionScale epsilon', () => {
    const next = {
      ...baseState,
      projectionScale: 100 + EPSILON_KEYS_MAPPING_NG.projectionScale + 1,
    };
    const result = diffCameraState(baseState, next);
    expect(result).toEqual({ changed: true, scale: true, pos: false, rot: false });
  });

  it('does not flag a change under the projectionScale epsilon', () => {
    const next = {
      ...baseState,
      projectionScale: 100 + EPSILON_KEYS_MAPPING_NG.projectionScale - 1,
    };
    const result = diffCameraState(baseState, next);
    expect(result.changed).toBe(false);
  });

  it('regression: chained per-render diffs miss cumulative drift that a single diff against the original baseline catches', () => {
    // This bug was fixed in ReactNeuroglancer.js's componentDidUpdate:
    // diffCameraState was being called against prevProps.viewerState (which
    // advances every render) instead of the last state actually *applied* to
    // NG. A sequence of small changes, each individually under epsilon, then
    // silently never got pushed to NG at all -- the camera visibly drifted
    // out of sync over a drag, one sub-epsilon step at a time.
    const stepA = baseState;
    const stepB = { ...baseState, projectionScale: 103 }; // delta from A: 3, under epsilon (5)
    const stepC = { ...baseState, projectionScale: 106 }; // delta from B: 3, under epsilon (5)

    // Diffing each step against only the immediately preceding one (the buggy
    // behavior): neither hop looks like a real change.
    expect(diffCameraState(stepA, stepB).changed).toBe(false);
    expect(diffCameraState(stepB, stepC).changed).toBe(false);

    // But diffing the final state against the original baseline (the fixed
    // behavior -- comparing against the last *applied* state) correctly
    // reveals the true, cumulative delta: 6, over epsilon.
    expect(diffCameraState(stepA, stepC).changed).toBe(true);
    expect(diffCameraState(stepA, stepC).scale).toBe(true);
  });

  it('couples position to a softer threshold when zoom also changed', () => {
    // A position delta of 0.5 is under the hard position epsilon (1), but
    // over SOFT_POS_FACTOR (0.15) -- and projectionScale changed at the same
    // time, so the soft-coupling path should still flag position as changed
    // (zoom and pan travel together during a real drag/scroll gesture).
    const next = {
      ...baseState,
      projectionScale: 100 + EPSILON_KEYS_MAPPING_NG.projectionScale + 1, // real scale change
      position: [0.5, 0, 0],
    };
    const result = diffCameraState(baseState, next);
    expect(result.scale).toBe(true);
    expect(result.pos).toBe(true); // via the soft-position coupling, not the hard epsilon
  });

  it('does not apply the soft position coupling when zoom did not change', () => {
    // Same small position delta (0.5) as above, but with no accompanying
    // projectionScale change -- the soft-coupling path only exists to let
    // zoom and pan travel together, so it must stay off when zoom is stable.
    const next = { ...baseState, position: [0.5, 0, 0] };
    const result = diffCameraState(baseState, next);
    expect(result.pos).toBe(false);
    expect(result.changed).toBe(false);
  });

  it('detects a rotation change past the projectionOrientation epsilon', () => {
    const rotated = multiplyQuat(Q_Y_UP, eulerToQuaternion(0.1, 0, 0));
    const next = { ...baseState, projectionOrientation: rotated };
    const result = diffCameraState(baseState, next);
    expect(result.rot).toBe(true);
    expect(result.changed).toBe(true);
  });
});

describe('valueGreaterThanEpsilon', () => {
  it('compares arrays element-wise', () => {
    expect(valueGreaterThanEpsilon([0, 0, 0, 1], [0, 0, 0, 1.1], 0.01)).toBe(true);
    expect(valueGreaterThanEpsilon([0, 0, 0, 1], [0, 0, 0, 1.001], 0.01)).toBe(false);
  });

  it('compares plain numbers', () => {
    expect(valueGreaterThanEpsilon(10, 16, 5)).toBe(true);
    expect(valueGreaterThanEpsilon(10, 13, 5)).toBe(false);
  });

  it('returns undefined for mismatched types rather than throwing', () => {
    // This was found silently corrupting camState logging
    // when a and b were of different shapes/types.
    expect(valueGreaterThanEpsilon(undefined, [0, 0, 0, 1], 0.01)).toBeUndefined();
    expect(valueGreaterThanEpsilon(5, [0, 0, 0], 0.01)).toBeUndefined();
  });
});

// Minimal stand-in for NG's AnnotationPropertySerializer: one property group,
// geometry (3 x float32) first, values returned in info declaration order.
function makeFakeSerializer(rowsValues: number[][]): AnnotationSerializer {
  return {
    serializedBytes: 16,
    propertyGroupBytes: [16],
    deserialize: (dv, offset, i, count, le, out) => {
      rowsValues[i].forEach((v, k) => { out[k] = v; }); // eslint-disable-line no-param-reassign
    },
  };
}
function makeChunk(positions: [number, number, number][]) {
  const buf = new ArrayBuffer(8 + 16 * positions.length);
  const dv = new DataView(buf);
  dv.setUint32(0, positions.length, true);
  positions.forEach(([x, y, z], i) => {
    const base = 8 + 16 * i;
    dv.setFloat32(base, x, true);
    dv.setFloat32(base + 4, y, true);
    dv.setFloat32(base + 8, z, true);
  });
  return buf;
}

describe('getAnnotationPropertyIndices', () => {
  it('looks up the segment ID property by name', () => {
    const info = { properties: [{ id: 'phenotype' }, { id: 'cell_id' }] };
    expect(getAnnotationPropertyIndices(info, { segmentIdProp: 'cell_id' })).toEqual({
      propertyIds: ['phenotype', 'cell_id'], segmentIdProp: 'cell_id', segmentIdIndex: 1,
    });
  });
  it('defaults to "id" when declared, and -1 when not', () => {
    expect(getAnnotationPropertyIndices({ properties: [{ id: 'volume_norm' }, { id: 'id' }] })
      .segmentIdIndex).toBe(1);
    expect(getAnnotationPropertyIndices({ properties: [{ id: 'phenotype' }] })
      .segmentIdIndex).toBe(-1);
  });
});

describe('parseAnnotationChunkSegmentsWithPositions', () => {
  it('reads the segment ID and all properties by info order', () => {
    // Declaration order: [id, phenotype] (reversed vs. older datasets).
    const info = { properties: [{ id: 'id' }, { id: 'phenotype' }] };
    const ser = makeFakeSerializer([[1001, 5], [1002, 7]]);
    expect(parseAnnotationChunkSegmentsWithPositions(
      makeChunk([[1, 2, 3], [4, 5, 6]]), ser, getAnnotationPropertyIndices(info),
    )).toEqual([
      { id: '1001', x: 1, y: 2, z: 3, properties: { id: 1001, phenotype: 5 } },
      { id: '1002', x: 4, y: 5, z: 6, properties: { id: 1002, phenotype: 7 } },
    ]);
  });
  it('returns [] without a resolvable segment ID property', () => {
    const ser = makeFakeSerializer([[5]]);
    expect(parseAnnotationChunkSegmentsWithPositions(
      makeChunk([[1, 2, 3]]), ser,
      getAnnotationPropertyIndices({ properties: [{ id: 'phenotype' }] }),
    )).toEqual([]);
  });
});

describe('parseAnnotationById', () => {
  it('decodes the segment ID and properties by name', () => {
    const info = { properties: [{ id: 'volume_norm' }, { id: 'id' }] };
    const ser = makeFakeSerializer([[0.5, 4242]]);
    expect(parseAnnotationById(new ArrayBuffer(16), ser, getAnnotationPropertyIndices(info)))
      .toEqual({ id: '4242', properties: { volume_norm: 0.5, id: 4242 } });
  });
  it('returns null when the property is missing or the buffer is short', () => {
    const ser = makeFakeSerializer([[1]]);
    expect(parseAnnotationById(new ArrayBuffer(16), ser,
      getAnnotationPropertyIndices({ properties: [{ id: 'phenotype' }] }))).toBeNull();
    expect(parseAnnotationById(new ArrayBuffer(4), ser,
      getAnnotationPropertyIndices({ properties: [{ id: 'id' }] }))).toBeNull();
  });
});
describe('getVisibleAnnotationChunks', () => {
  // Identity view-projection: viewer coords == clip coords, w = 1.
  // Clip x in [-1, 1] maps to screen [0, width].
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  // L1 chunk edges at -2.5, -1.5, ..., 2.5 (none on the viewport border at +-1).
  const info = {
    lower_bound: [-2.5, -2.5, 0],
    spatial: [
      { key: 'L0', grid_shape: [1, 1, 1], chunk_size: [5, 5, 1] },
      { key: 'L1', grid_shape: [5, 5, 1], chunk_size: [1, 1, 1] },
    ],
  };
  const scale = { x: 1, y: 1, z: 1 };

  it('keeps only chunks overlapping the viewport, at every level', () => {
    const coords = getVisibleAnnotationChunks(info, scale, I, 100, 100, 0);
    // L0 covers everything; L1 keeps the 3 x 3 chunks overlapping [-1, 1] x [-1, 1].
    expect(coords.filter(c => c.level === 'L0')).toHaveLength(1);
    const l1 = coords.filter(c => c.level === 'L1').map(c => `${c.cx}_${c.cy}`).sort();
    expect(l1).toEqual(['1_1', '1_2', '1_3', '2_1', '2_2', '2_3', '3_1', '3_2', '3_3']);
  });

  it('margin pulls in neighbouring chunks', () => {
    // 50px margin == 1 clip unit, so [-2, 2] is in range: all 5 x 5 chunks.
    const coords = getVisibleAnnotationChunks(info, scale, I, 100, 100, 50);
    expect(coords.filter(c => c.level === 'L1')).toHaveLength(25);
  });

  it('applies the annotation -> viewer scale', () => {
    // Annotation coords / 4: L1 spans [-0.625, 0.625], all inside [-1, 1].
    const coords = getVisibleAnnotationChunks(info, { x: 4, y: 4, z: 1 }, I, 100, 100, 0);
    expect(coords.filter(c => c.level === 'L1')).toHaveLength(25);
  });

  it('returns every chunk without a matrix', () => {
    expect(getVisibleAnnotationChunks(info, scale, null, 100, 100, 0)).toHaveLength(26);
  });

  it('keeps chunks with a corner behind the camera', () => {
    // w = -1 everywhere.
    const behind = [...I];
    behind[15] = -1;
    expect(getVisibleAnnotationChunks(info, scale, behind, 100, 100, 0)).toHaveLength(26);
  });
  it('applies the margin per axis', () => {
    // x margin 50px (1 clip unit, [-2, 2]: 5 columns), y margin 0 ([-1, 1]: 3 rows).
    const coords = getVisibleAnnotationChunks(info, scale, I, 100, 100, { x: 50, y: 0 });
    const l1 = coords.filter(c => c.level === 'L1');
    expect(l1).toHaveLength(15);
    expect(new Set(l1.map(c => c.cy))).toEqual(new Set([1, 2, 3]));
  });
});

describe('getMatrixRowIndices', () => {
  it('maps each observation to its row in the matrix, not its position in obsIndex', () => {
    expect(getMatrixRowIndices(['2', '1', '9'], ['MIS_1', 'MIS_2', 'MIS_3']))
      .toEqual([1, 0, undefined]);
  });
});
