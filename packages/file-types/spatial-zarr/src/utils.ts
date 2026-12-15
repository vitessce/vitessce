import type { NumericTypedArray } from '@vitessce/zarr';
import type { CoordinateTransformation, NgffAxis, NgffDataset } from '@vitessce/types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Get the spatialdata_attrs dictionary from the attributes of a
 * points or shapes element.
 * @param zattrs The element attributes.
 * @returns The spatialdata_attrs dictionary.
 */
export function getSpatialDataAttrs(zattrs: Record<string, unknown>): Record<string, unknown> {
  const { spatialdata_attrs: spatialDataAttrs } = zattrs;
  if (!isRecord(spatialDataAttrs)) {
    throw new Error('Expected spatialdata_attrs in the element attributes.');
  }
  return spatialDataAttrs;
}

export function isAxisList(value: unknown): value is (string | NgffAxis)[] {
  return Array.isArray(value) && value.every(
    axis => typeof axis === 'string' || (isRecord(axis) && typeof axis.name === 'string'),
  );
}

// Checks only the "type" discriminant: coordinateTransformationsToMatrixForSpatialData
// reads the remaining fields according to it.
export function isTransformationList(value: unknown): value is CoordinateTransformation[] {
  return Array.isArray(value) && value.every(t => isRecord(t) && typeof t.type === 'string');
}

export function isDatasetList(value: unknown): value is NgffDataset[] {
  return Array.isArray(value) && value.every(d => isRecord(d)
    && (d.path === undefined || typeof d.path === 'string')
    && (d.coordinateTransformations === undefined
      || isTransformationList(d.coordinateTransformations)));
}

/**
 * Check an optional metadata value.
 * @returns The value, or undefined when it is missing (undefined or null).
 * @throws When the value is present but does not pass the guard.
 */
export function checkOptional<T>(
  value: unknown, guard: (v: unknown) => v is T, description: string,
): T | undefined {
  // Metadata written from Python may contain null for a missing value.
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!guard(value)) {
    throw new Error(`Expected ${description}.`);
  }
  return value;
}

/**
 * Get the axes and coordinate transformations from the attributes
 * of a points or shapes element.
 * @param zattrs The element attributes.
 * @returns Each value, or undefined when the attributes do not have it.
 * @throws When a value is present but malformed.
 */
export function getElementNgffMetadata(zattrs: Record<string, unknown>): {
  axes: (string | NgffAxis)[] | undefined;
  coordinateTransformations: CoordinateTransformation[] | undefined;
} {
  return {
    axes: checkOptional(zattrs.axes, isAxisList, 'the element axes to be an array of axis names or objects'),
    coordinateTransformations: checkOptional(
      zattrs.coordinateTransformations, isTransformationList,
      'the element coordinateTransformations to be an array of transformations',
    ),
  };
}

/**
 * Converts BigInt64Array or Float64Array to Float32Array if needed.
 * TODO: remove this and support BigInts/Float64s in downstream code.
 * @param input The typed array to convert.
 * @returns The converted or original Float32Array.
 */
export function toFloat32Array(input: NumericTypedArray | ArrayLike<number>): Float32Array {
  if (input instanceof Float32Array) {
    return input; // Already a Float32Array
  }
  if (input instanceof BigInt64Array || input instanceof BigUint64Array) {
    return Float32Array.from(input, Number); // May lose precision
  }
  return new Float32Array(input); // Converts with reduced precision
}
