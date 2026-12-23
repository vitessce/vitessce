import {
  interpolatePlasma,
  interpolateViridis,
  interpolateJet,
  interpolateGreys,
} from '@vitessce/sets-utils';
import { PALETTE, UNIT_TO_METERS } from '@vitessce/utils';
import type { AnnotationPropertySerializer } from 'neuroglancer/unstable/annotation/index.js';
import type { NgAnnotationInfo, NgDimensions } from './types.js';

/** The NG viewer state camera keys that are synced with Vitessce. */
export type NgCameraState = {
  projectionScale?: number;
  position?: number[];
  projectionOrientation?: number[];
};

/** Annotation property layout, from getAnnotationPropertyIndices(). */
export type AnnotationLayout = {
  propertyIds: string[];
  segmentIdProp: string | null;
  segmentIdIndex: number;
};

export type AnnotationSerializer = Pick<
  AnnotationPropertySerializer, 'serializedBytes' | 'propertyGroupBytes' | 'deserialize'
>;

export type AnnotationEntry = {
  id: string;
  x: number;
  y: number;
  z: number;
  properties: Record<string, unknown>;
};

// For now deckGl uses degrees, but if changes to radian can change here
// const VIT_UNITS = 'degrees';

// Used by NG source code for decoding annotation chunks
export const ANNOTATION_HEADER_OFFSET = 8;

export function ngMetersPerUnit(dimensions: NgDimensions | null | undefined) {
  if (!dimensions?.x) return null;
  const [scale, unit] = dimensions.x;
  const factor = UNIT_TO_METERS[unit];
  return factor ? scale * factor : null;
}
// TODO: Grey color used by Vitessce - maybe set globally
export const GREY_HEX = '#323232';
export const EPSILON_KEYS_MAPPING_NG = {
  projectionScale: 5,
  projectionOrientation: 2e-2,
  position: 1,
};

// allow smaller pos deltas to pass when zoom changed
export const SOFT_POS_FACTOR = 0.15;
// To rotate the y-axis up in NG
export const Q_Y_UP: number[] = [1, 0, 0, 0]; // [x,y,z,w] for 180° about X

// ---- Y-up correction: 180° around X so X stays right, Y flips up (Z flips sign, which is OK) ----
export const multiplyQuat = (a: number[], b: number[]) => {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
};

export const conjQuat = (q: number[]) => ([-q[0], -q[1], -q[2], q[3]]); // inverse for unit quats

// Helper function to compute the cosine dot product of two quaternion
export const quatdotAbs = (a: number[], b: number[]) => Math.abs(
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
);

export const rad2deg = (r: number) => r * 180 / Math.PI;
export const deg2rad = (d: number) => d * Math.PI / 180;

export const isFiniteNumber = (value: unknown): value is number => Number.isFinite(value);

const isFiniteNumberArray = (value: unknown, length: number): value is number[] => (
  Array.isArray(value) && value.length === length && value.every(Number.isFinite)
);

/** NG position: [x, y, z] in viewer units. */
export function isValidNgPosition(position: unknown) {
  return isFiniteNumberArray(position, 3);
}

/** NG projectionOrientation: unit-ish quaternion [x, y, z, w] (must not be all zeros). */
export function isValidNgOrientation(orientation: unknown) {
  return isFiniteNumberArray(orientation, 4)
    && orientation.some(v => v !== 0);
}

/** NG projectionScale / crossSectionScale: finite positive number. */
export function isValidNgScale(scale: unknown) {
  return typeof scale === 'number' && Number.isFinite(scale) && scale > 0;
}

export const NG_CAMERA_VALIDATORS = {
  position: isValidNgPosition,
  projectionOrientation: isValidNgOrientation,
  projectionScale: isValidNgScale,
  crossSectionScale: isValidNgScale,
};

// export const toVitUnits = rad => VIT_UNITS === 'degrees' ? (rad * 180 / Math.PI) : rad;
// export const fromVitUnits = val => VIT_UNITS === 'degrees' ? (val * Math.PI / 180) : val;

/**
 * Is this a valid viewerState object?
 */
// function isValidState(viewerState) {
//   const { projectionScale, projectionOrientation, position, dimensions } = viewerState || {};
//   console.log ("valid", projectionScale, projectionOrientation, position, dimensions)
//   return (
//     dimensions !== undefined
//       && typeof projectionScale === 'number'
//       && Array.isArray(projectionOrientation)
//       && projectionOrientation.length === 4
//       && Array.isArray(position)
//       && position.length === 3
//   );
// }

//  Returns an [r, g, b] color array (0–255) for a normalized value t in [0, 1]
// using the named colormap.
export function applyColormap(colormap: string, t: number): number[] {
  const tClamped = Math.max(0, Math.min(1, t));
  const interpolators: Record<string, (t: number) => number[]> = {
    plasma: interpolatePlasma,
    viridis: interpolateViridis,
    jet: interpolateJet,
    greys: interpolateGreys,
  };
  const fn = interpolators[colormap] ?? interpolateViridis;
  return fn(tClamped);
}

/**
 * Returns true if the difference is greater than the epsilon for that key.
 * @param a Previous viewerState key, i.e., position.
 * @param b Next viewerState key, i.e., position.
 */

export function valueGreaterThanEpsilon(a: unknown, b: unknown, epsilon: number) {
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.some((val, i) => Math.abs(val - b[i]) > epsilon);
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) > epsilon;
  }
  return undefined;
}

export const nearEq = (a: unknown, b: unknown, epsilon: number) => (
  typeof a === 'number' && typeof b === 'number' && Number.isFinite(a) && Number.isFinite(b)
    ? Math.abs(a - b) <= epsilon
    : a === b
);

/**
 * Returns true if the two states are equal, or false if not.
 * @param prevState Previous viewer state.
 * @param nextState Next viewer state.
 * @returns True if any key has changed
 */

export function didCameraStateChange(
  prevState: NgCameraState | null | undefined, nextState: NgCameraState | null | undefined,
): boolean {
  // if (!isValidState(nextState)) return false;
  return Object.entries(EPSILON_KEYS_MAPPING_NG)
    .some(([key, eps]) => valueGreaterThanEpsilon(
      prevState?.[key as keyof NgCameraState],
      nextState?.[key as keyof NgCameraState],
      eps,
    ));
}

// To see if any and which cameraState has changed
// adjust for coupled zoom+position changes
export function diffCameraState(
  prev: NgCameraState | null | undefined, next: NgCameraState | null | undefined,
) {
  // if (!isValidState(next)) return { changed: false, scale: false, pos: false, rot: false };

  const eps = EPSILON_KEYS_MAPPING_NG;
  const scale = valueGreaterThanEpsilon(prev?.projectionScale,
    next?.projectionScale, eps.projectionScale);
  const posHard = valueGreaterThanEpsilon(prev?.position, next?.position, eps.position);
  const rot = valueGreaterThanEpsilon(prev?.projectionOrientation,
    next?.projectionOrientation, eps.projectionOrientation);

  // If zoom changed, allow a softer position threshold so zoom+pos travel together.
  const posSoft = !posHard && scale
  && valueGreaterThanEpsilon(prev?.position, next?.position, SOFT_POS_FACTOR);
  const pos = posHard || posSoft;

  return { changed: scale || pos || rot, scale, pos, rot };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

//  Convert WebGL's Quaternion rotation to DeckGL's Euler.
//  Mirrors three.js Euler.setFromQuaternion(q, 'YXZ') exactly, but without
//  pulling three into the bundle (deck.gl uses Y=yaw, X=pitch, Z=roll).
export function quaternionToEuler([x, y, z, w]: number[]) {
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const yy = y * y2;
  const zz = z * z2;
  const xz = x * z2;
  const yz = y * z2;
  const wx = w * x2;
  const wy = w * y2;
  const m11 = 1 - (yy + zz);
  const m13 = xz + wy;
  const m23 = yz - wx;
  const m31 = xz - wy;
  const m33 = 1 - (xx + yy);
  const pitch = Math.asin(-clamp(m23, -1, 1)); // X-axis rotation
  const yaw = Math.abs(m23) < 0.9999999 // Y-axis rotation
    ? Math.atan2(m13, m33)
    : Math.atan2(-m31, m11);
  return [pitch, yaw];
}

//  Convert DeckGL's rotation in Euler to WebGL's Quaternion.
//  Mirrors three.js Quaternion.setFromEuler(new Euler(pitch, yaw, roll, 'YXZ')).
export function eulerToQuaternion(pitch: number, yaw: number, roll = 0) {
  const c1 = Math.cos(pitch / 2);
  const c2 = Math.cos(yaw / 2);
  const c3 = Math.cos(roll / 2);
  const s1 = Math.sin(pitch / 2);
  const s2 = Math.sin(yaw / 2);
  const s3 = Math.sin(roll / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 - s1 * s2 * c3,
    c1 * c2 * c3 + s1 * s2 * s3,
  ];
}

// Calibrate once from an initial deck zoom and NG projectionScale
export function makeVitNgZoomCalibrator(initialNgProjectionScale: number, initialDeckZoom = 0) {
  const base = (initialNgProjectionScale / (2 ** -initialDeckZoom));
  return {
    base,
    vitToNgZoom(z: number) {
      return (base) * (2 ** -z);
    },
    ngToVitZoom(sNg: number) {
      return Math.log2(base / (sNg));
    },
  };
}

/**
 * Apply a quaternion rotation to a 3D vector.
 * @param q Quaternion [x, y, z, w]
 * @param v Vector [x, y, z]
 * @returns Rotated vector [x, y, z]
 */
export function applyQuat(q: number[], v: number[]): number[] {
  const [qx, qy, qz, qw] = q;
  const [vx, vy, vz] = v;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + qy * tz - qz * ty,
    vy + qw * ty + qz * tx - qx * tz,
    vz + qw * tz + qx * ty - qy * tx,
  ];
}

/**
 * Resolve annotation property layout from the annotation `info` JSON.
 * NG's AnnotationPropertySerializer.deserialize fills `properties[i]` in the
 * same order as `info.properties`, so names map to indices by position in that list.
 * @param info Annotation info JSON.
 * @param [opts.segmentIdProp] Property holding the mesh segment ID.
 *   Defaults to 'id' when the info declares it.
 */
export function getAnnotationPropertyIndices(
  info: NgAnnotationInfo | null | undefined,
  { segmentIdProp }: { segmentIdProp?: string | null } = {},
): AnnotationLayout {
  const propertyIds = (info?.properties ?? []).map(p => p.id);
  const resolvedSegmentIdProp = segmentIdProp ?? (propertyIds.includes('id') ? 'id' : null);
  return {
    propertyIds,
    segmentIdProp: resolvedSegmentIdProp,
    segmentIdIndex: resolvedSegmentIdProp ? propertyIds.indexOf(resolvedSegmentIdProp) : -1,
  };
}

/** Zip deserialized values with their info property names. */
function toNamedProperties(propertyIds: string[], values: readonly unknown[]) {
  const named: Record<string, unknown> = {};
  propertyIds.forEach((name, k) => { named[name] = values[k]; });
  return named;
}

/**
 * Parse annotations from a chunk: position, the segment ID, and every property
 * declared in the info (by name). Mimics NG's parseAnnotations().
 * Chunk layout: [uint64 count][property data, group-major][uint64 ids * count].
 * Group 0 starts with the geometry (POINT: 3 x float32), stride propertyGroupBytes[0].
 * @param serializer NG AnnotationPropertySerializer for POINT.
 * @param layout From getAnnotationPropertyIndices().
 */
export function parseAnnotationChunkSegmentsWithPositions(
  buffer: ArrayBuffer, serializer: AnnotationSerializer, layout: AnnotationLayout,
): AnnotationEntry[] {
  const dv = new DataView(buffer);
  if (buffer.byteLength <= 8) return [];
  const { propertyIds, segmentIdIndex } = layout;
  if (!(segmentIdIndex >= 0)) return [];

  const count = dv.getUint32(0, true);
  // countHigh at bytes 4-7 should be 0
  if (count === 0 || dv.getUint32(4, true) !== 0) return [];
  const geometryStride = serializer.propertyGroupBytes?.[0] ?? serializer.serializedBytes;
  const values = new Array<number | null>(propertyIds.length).fill(null);
  const results: AnnotationEntry[] = [];

  for (let i = 0; i < count; i++) {
    serializer.deserialize(dv, ANNOTATION_HEADER_OFFSET, i, count, true, values);
    const segId = values[segmentIdIndex];
    if (segId !== null && segId > 0) {
      const propBase = ANNOTATION_HEADER_OFFSET + i * geometryStride;
      const x = dv.getFloat32(propBase + 0, true);
      const y = dv.getFloat32(propBase + 4, true);
      const z = dv.getFloat32(propBase + 8, true);
      if (x !== 0 || y !== 0 || z !== 0) {
        results.push({
          id: String(segId), // value of segmentIdProp: used for the NG segments array
          x,
          y,
          z,
          properties: toNamedProperties(propertyIds, values),
        });
      }
    }
  }
  return results;
}

/**
 * Decode a single-annotation `by_id/<id>` record (layout as NG's parseSingleAnnotation):
 * deserialize(dv, offset 0, index 0, count 1) -> properties in declaration order.
 */
export function parseAnnotationById(
  buffer: ArrayBuffer | null | undefined,
  serializer: AnnotationSerializer | null | undefined,
  layout: AnnotationLayout,
): { id: string; properties: Record<string, unknown>; } | null {
  const { propertyIds, segmentIdIndex } = layout;
  if (!(segmentIdIndex >= 0) || !buffer || !serializer
    || buffer.byteLength < serializer.serializedBytes) return null;
  const values = new Array<number | null>(propertyIds.length).fill(null);
  serializer.deserialize(new DataView(buffer), 0, 0, 1, true, values);
  const segId = values[segmentIdIndex];
  if (segId === null || !(segId > 0)) return null;
  return { id: String(segId), properties: toNamedProperties(propertyIds, values) };
}

/**
 * The obsFeatureMatrix row of each observation in `obsIndex`, or undefined if it has none.
 * The matrix index can carry a prefix ('MIS_0' for '0'), which is ignored.
 */
export function getMatrixRowIndices(obsIndex: string[], matrixObsIndex: string[]) {
  const rowByObsId = new Map(matrixObsIndex.map((key, i) => [key.replace(/^.*_/, ''), i]));
  return obsIndex.map(id => rowByObsId.get(id));
}

export const remapCellColors = <T>(
  ngCellColors: Record<string, T>, cellIdToMeshIdRef: { current: Record<string, string> },
) => {
  const remapped: Record<string, T> = {};
  Object.entries(ngCellColors).forEach(([cellId, color]) => {
    const meshId = cellIdToMeshIdRef.current[cellId] ?? cellId;
    remapped[meshId] = color;
  });
  return remapped;
};

// Deterministic fallback coloring for segment IDs with no obsSet or
// segmentColors data. Neuroglancer's own random-hash per-segment coloring
// (the "rainbow" look we get in NG does not reliably carry over here due to our changes,
// so rather than leave these IDs uncolored  we hash the ID to a stable hue —
// same ID always gets the same color across re-renders, without needing to
// know the full ID list up front (unlike an index-based palette).

const autoColorCache = new Map<string, string>();

function hashStringToIndex(str: string, mod: number) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % (2 ** 32);
  }
  return hash % mod;
}

export function autoColorForId(id: string | number) {
  const key = String(id);
  let color = autoColorCache.get(key);
  if (!color) {
    color = PALETTE[hashStringToIndex(key, PALETTE.length)].map(c => c.toString(16).padStart(2, '0')).join('');
    color = `#${color}`;
    autoColorCache.set(key, color);
  }
  return color;
}

/**
 * Return the cached object if `next` has the same keys with identical (===) values;
 * otherwise cache and return `next`.
 */
export function reuseIfShallowEqual<T extends Record<string, unknown>>(
  cacheRef: { current: T }, next: T,
): T {
  const prev = cacheRef.current;
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length === nextKeys.length && nextKeys.every(k => prev[k] === next[k])) {
    return prev;
  }
  // eslint-disable-next-line no-param-reassign
  cacheRef.current = next;
  return next;
}

/**
 * Project a viewer-space point to container pixels using NG's view-projection
 * matrix (column-major). Same convention as the centroid viewport culling.
 */
export function projectToScreen(
  mat: ArrayLike<number> | null | undefined, [x, y, z]: number[], width: number, height: number,
): [number, number] | null {
  if (!mat) return null;
  const cx = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
  const cy = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
  const cw = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
  if (!(cw > 0)) return null; // behind the camera
  return [((cx / cw) + 1) * 0.5 * width, (1 - (cy / cw)) * 0.5 * height];
}

/**
 * Spatial-index chunks (precomputed annotation `info.spatial`) whose bounding
 * box can be on screen. Each chunk's 8 corners are projected with NG's
 * view-projection matrix (same convention as projectToScreen); a chunk is kept
 * when the screen bounds of its corners overlap the viewport extended by `margin` (per axis).
 * Conservative: a chunk with any corner behind the camera (w <= 0) is kept.
 * All levels are visited, since in the precomputed format each annotation is
 * stored at exactly one level.
 * Chunk (cx, cy, cz) of a level spans
 *   [lower_bound + c * chunk_size, lower_bound + (c + 1) * chunk_size)
 * in annotation coordinates; dividing by `scale` gives viewer coordinates
 * (same per-layer transform as the centroid culling).
 * @param info Annotation info JSON (lower_bound, spatial[]).
 * @param scale Annotation -> viewer divisors.
 * @param mat Column-major view-projection matrix.
 * @param width Viewport width in pixels.
 * @param height Viewport height in pixels.
 * @param [margin=0] Extra pixels on each side
 *   of the viewport; a number applies to both axes.
 *   Every chunk of every level when `mat` is missing.
 */
export function getVisibleAnnotationChunks(
  info: NgAnnotationInfo | null | undefined,
  scale: { x: number; y: number; z: number; } | null | undefined,
  mat: ArrayLike<number> | null | undefined,
  width: number,
  height: number,
  margin: number | { x: number; y: number; } = 0,
): Array<{ level: string; cx: number; cy: number; cz: number; }> {
  const levels = info && Array.isArray(info.spatial) ? info.spatial : [];
  const lower = info?.lower_bound ?? [0, 0, 0];
  const sx = scale?.x || 1;
  const sy = scale?.y || 1;
  const sz = scale?.z || 1;
  const marginX = typeof margin === 'number' ? margin : (margin?.x ?? 0);
  const marginY = typeof margin === 'number' ? margin : (margin?.y ?? 0);
  const minX = -marginX;
  const maxX = width + marginX;
  const minY = -marginY;
  const maxY = height + marginY;

  const isChunkVisible = (
    m: ArrayLike<number>,
    x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
  ) => {
    let sxMin = Infinity;
    let sxMax = -Infinity;
    let syMin = Infinity;
    let syMax = -Infinity;
    const corners = [
      [x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [vx, vy, vz] = corners[i];
      const cw = m[3] * vx + m[7] * vy + m[11] * vz + m[15];
      // Corner behind the camera: the box may still cross the view, keep it.
      if (!(cw > 0)) return true;
      const cx = m[0] * vx + m[4] * vy + m[8] * vz + m[12];
      const cy = m[1] * vx + m[5] * vy + m[9] * vz + m[13];
      const px = ((cx / cw) + 1) * 0.5 * width;
      const py = (1 - (cy / cw)) * 0.5 * height;
      if (px < sxMin) sxMin = px;
      if (px > sxMax) sxMax = px;
      if (py < syMin) syMin = py;
      if (py > syMax) syMax = py;
    }
    return sxMax >= minX && sxMin <= maxX && syMax >= minY && syMin <= maxY;
  };

  const coords: Array<{ level: string; cx: number; cy: number; cz: number; }> = [];
  levels.forEach((level) => {
    const [gx = 1, gy = 1, gz = 1] = level?.grid_shape ?? [];
    const [csx, csy, csz = 1] = level?.chunk_size ?? [];
    // Without a chunk size the chunk extents are unknown: keep every chunk.
    const canCull = Number.isFinite(csx) && Number.isFinite(csy);
    for (let cx = 0; cx < gx; cx++) {
      for (let cy = 0; cy < gy; cy++) {
        for (let cz = 0; cz < gz; cz++) {
          if (!mat || !canCull || isChunkVisible(
            mat,
            (lower[0] + cx * csx) / sx,
            (lower[1] + cy * csy) / sy,
            ((lower[2] ?? 0) + cz * csz) / sz,
            (lower[0] + (cx + 1) * csx) / sx,
            (lower[1] + (cy + 1) * csy) / sy,
            ((lower[2] ?? 0) + (cz + 1) * csz) / sz,
          )) {
            coords.push({ level: level.key, cx, cy, cz });
          }
        }
      }
    }
  });
  return coords;
}

/**
 * The URLs of the sources of a Neuroglancer layer. A layer source is a URL,
 * an object with a `url`, or an array of these.
 * @param layer A Neuroglancer layer spec.
 */
export function getNgSourceUrls(layer: { source?: unknown } | null | undefined): string[] {
  return [layer?.source ?? []].flat().flatMap((source: unknown) => {
    if (typeof source === 'string') return [source];
    if (typeof source === 'object' && source !== null && 'url' in source
      && typeof source.url === 'string') {
      return [source.url];
    }
    return [];
  });
}
