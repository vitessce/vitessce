import { Matrix4 } from 'math.gl';
import { log } from '@vitessce/globals';
import {
  getIntrinsicCoordinateSystemName,
  normalizeNgffAxes,
} from '@vitessce/zarr-utils';
import type {
  NgffAxis,
  NgffCoordinateSystemRef,
  NgffCoordinateTransformation,
  NgffDataset,
  NgffMultiscale,
} from '@vitessce/zarr-utils';
import type { CoordinateTransformation } from '@vitessce/types';
import { DAG } from './dag.js';

export {
  getIntrinsicCoordinateSystem,
  normalizeSpatialDataElementTransformations,
  isSpatialDataRasterElement,
} from '@vitessce/zarr-utils';

// Conversion of OME-NGFF coordinate transformations to 4x4 matrices.
// These functions expect metadata in the OME-NGFF v0.6 shape
// (see normalizeOmeNgffAttrs in @vitessce/zarr-utils).
// Reference: https://ngff.openmicroscopy.org/specifications/0.6/index.html#coord-trafo-md

const SPATIAL_AXIS_NAMES = ['x', 'y', 'z'];

// A transformation from the metadata or from the file options.
// The fields that depend on its type are checked where they are read.
type Transformation = { type: string; [key: string]: unknown };

// Get the axes of the coordinate system that the input or output
// of a transformation refers to, if any.
type ResolveAxes = (ref: unknown) => NgffAxis[] | undefined;

type TransformationEdge = {
  from: string;
  to: string;
  attributes: { transform: NgffCoordinateTransformation; isInverse: boolean };
};

function isLocalRef(ref: unknown): ref is { name: string } {
  const { name, path } = (ref ?? {}) as NgffCoordinateSystemRef;
  // A reference without a path names a coordinate system in the same group.
  return typeof name === 'string' && (path === undefined || path === null);
}

/**
 * Map each axis of a coordinate system to a row/column of a 4x4 matrix
 * (0 for x, 1 for y, 2 for z), or -1 for non-spatial axes.
 * Spatial axes named x, y, and z map by name. Otherwise, spatial axes map
 * by position: the last spatial axis to x, the one before to y, then z
 * (OME-NGFF orders spatial axes as zyx).
 * @param axes Axes of a coordinate system.
 * @returns One matrix index (or -1) per axis.
 */
export function getSpatialAxisIndices(axes: NgffAxis[]): number[] {
  const spaceAxisIndices = axes
    .map((axis, i) => (axis?.type === 'space' ? i : -1))
    .filter(i => i >= 0);
  const names = spaceAxisIndices.map(i => axes[i].name);
  const isNamedXyz = names.every(name => SPATIAL_AXIS_NAMES.includes(name))
    && new Set(names).size === names.length;
  const result = axes.map(() => -1);
  spaceAxisIndices.forEach((axisIndex, k) => {
    result[axisIndex] = isNamedXyz
      ? SPATIAL_AXIS_NAMES.indexOf(axes[axisIndex].name)
      : spaceAxisIndices.length - 1 - k;
  });
  return result.map(i => (i <= 2 ? i : -1));
}

/**
 * Convert an affine matrix over the axes of two coordinate systems to a
 * 4x4 matrix over x, y, and z. Entries for non-spatial axes (e.g. c, t)
 * are dropped.
 * @param affine (M)x(N+1) matrix, as rows,
 * for N input axes and M output axes.
 * @param inAxes Axes of the input coordinate system.
 * @param outAxes Axes of the output coordinate system.
 */
function affineToMatrix4(affine: number[][], inAxes: NgffAxis[], outAxes: NgffAxis[]): Matrix4 {
  const n = inAxes.length;
  const inIndices = getSpatialAxisIndices(inAxes);
  const outIndices = getSpatialAxisIndices(outAxes);
  // Row-major 4x4, initialized to the identity.
  const rows: number[][] = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => (r === c ? 1 : 0)));
  outIndices.forEach((r, o) => {
    const affineRow = affine[o];
    if (r < 0 || !Array.isArray(affineRow)) return;
    rows[r] = [0, 0, 0, affineRow[n] ?? 0];
    inIndices.forEach((c, i) => {
      if (c >= 0) {
        rows[r][c] = affineRow[i] ?? 0;
      }
    });
  });
  // Matrix4 is column-major.
  return new Matrix4().fromArray([0, 1, 2, 3].flatMap(c => rows.map(row => row[c])));
}

function checkLength(
  values: unknown, axes: NgffAxis[], name: string,
): asserts values is number[] {
  if (!Array.isArray(values) || values.length !== axes.length) {
    throw new Error(`Length of ${name} array was expected to match length of axes.`);
  }
}

/**
 * Express a transformation as an (M)x(N+1) affine matrix.
 * @returns The matrix, or null for types which
 * are not affine (or not supported).
 */
function transformationToAffine(
  transform: Transformation, inAxes: NgffAxis[], outAxes: NgffAxis[],
): number[][] | null {
  const n = inAxes.length;
  // Build the matrix from a function of the output axis index (row)
  // and the input axis index (column; the last column is the translation).
  const buildAffine = (getEntry: (o: number, c: number) => number) => outAxes.map(
    (_, o) => Array.from({ length: n + 1 }, (__, c) => getEntry(o, c)),
  );
  const {
    type, scale, translation, mapAxis, affine, rotation,
  } = transform;
  switch (type) {
    case 'identity':
      return buildAffine((o, c) => (c === o && o < n ? 1 : 0));
    case 'scale':
      checkLength(scale, inAxes, 'scale');
      return buildAffine((o, c) => (c === o ? scale[o] : 0));
    case 'translation':
      checkLength(translation, inAxes, 'translation');
      return buildAffine((o, c) => {
        if (c === o) return 1;
        if (c === n) return translation[o];
        return 0;
      });
    case 'mapAxis':
      if (!Array.isArray(mapAxis)) {
        throw new Error('Expected mapAxis to be an array of axis indices.');
      }
      // The i-th output axis is the mapAxis[i]-th input axis.
      return buildAffine((o, c) => (c === mapAxis[o] ? 1 : 0));
    case 'affine':
      if (Array.isArray(affine)) {
        return affine;
      }
      log.warn('OME-NGFF: affine transformations stored in a Zarr array (via "path") are not supported.');
      return null;
    case 'rotation':
      if (Array.isArray(rotation)) {
        return rotation.map((row: number[]) => [...row, 0]);
      }
      log.warn('OME-NGFF: rotation transformations stored in a Zarr array (via "path") are not supported.');
      return null;
    default:
      return null;
  }
}

/**
 * Convert one coordinate transformation to a 4x4 matrix.
 * @param transform A coordinate transformation.
 * @param inAxes Axes of its input coordinate system.
 * @param outAxes Axes of its output coordinate system.
 * @param resolveAxes Get the axes of the coordinate system
 * that a nested transformation references, if any.
 */
function transformationToMatrix(
  transform: Transformation, inAxes: NgffAxis[], outAxes: NgffAxis[], resolveAxes: ResolveAxes,
): Matrix4 {
  const { type, transformations, forward } = transform;
  if (type === 'sequence' && Array.isArray(transformations)) {
    // Nested transformations do not need to specify input and output
    // coordinate systems. If not, we assume that every one but the last
    // preserves the axes.
    let mat = new Matrix4().identity();
    let currentAxes = inAxes;
    transformations.forEach((child: Transformation, i) => {
      const isLast = i === transformations.length - 1;
      const childInAxes = resolveAxes(child.input) ?? currentAxes;
      const childOutAxes = resolveAxes(child.output) ?? (isLast ? outAxes : childInAxes);
      mat = mat.multiplyLeft(
        transformationToMatrix(child, childInAxes, childOutAxes, resolveAxes),
      );
      currentAxes = childOutAxes;
    });
    return mat;
  }
  if (type === 'bijection' && forward) {
    return transformationToMatrix(forward as Transformation, inAxes, outAxes, resolveAxes);
  }
  const affine = transformationToAffine(transform, inAxes, outAxes);
  if (!affine) {
    log.warn(`OME-NGFF: coordinate transformations of type "${type}" are not supported, so it will be ignored.`);
    return new Matrix4().identity();
  }
  return affineToMatrix4(affine, inAxes, outAxes);
}

function checkMatrix(mat: Matrix4): Matrix4 {
  if (mat.some(value => Number.isNaN(value))) {
    throw new Error('Matrix contains NaN values');
  }
  return mat;
}

/**
 * Convert a list of coordinate transformations, applied in order,
 * which all map between coordinate systems with the given axes
 * (e.g. those provided via file definition options), to a 4x4 matrix.
 * @param coordinateTransformations List of objects matching the
 * OME-NGFF coordinateTransformations spec.
 * @param axes Axes, as objects with { type, name }.
 * @returns The matrix.
 */
export function coordinateTransformationsToMatrix(
  coordinateTransformations: CoordinateTransformation[] | null | undefined,
  axes: NgffAxis[] | undefined,
): Matrix4 {
  let mat = new Matrix4().identity();
  if (Array.isArray(coordinateTransformations) && axes) {
    // Transformations may specify the axes of their input and output inline,
    // as in SpatialData's pre-v0.6 format.
    const inlineAxes: ResolveAxes = (ref) => {
      const { axes: refAxes } = (ref ?? {}) as { axes?: unknown };
      return Array.isArray(refAxes) ? normalizeNgffAxes(refAxes) : undefined;
    };
    coordinateTransformations.forEach((transform) => {
      const nextMat = transformationToMatrix(
        transform,
        inlineAxes(transform.input) ?? axes,
        inlineAxes(transform.output) ?? axes,
        inlineAxes,
      );
      mat = mat.multiplyLeft(nextMat);
    });
  }
  return checkMatrix(mat);
}

/**
 * Get the 4x4 matrix that maps the arrays of a multiscale image
 * (or the coordinates of a SpatialData points/shapes element)
 * to a target coordinate system: the transformation of the first dataset
 * (from the array to the "intrinsic" coordinate system), followed by
 * the transformations along a path from the intrinsic coordinate system
 * to the target coordinate system.
 * Transformations can be traversed in either direction (using the inverse).
 * @param element An element of `multiscales` in the OME-NGFF v0.6 shape,
 * or the result of normalizeSpatialDataElementTransformations.
 * @param targetCoordinateSystem Name of the target
 * coordinate system. If not provided, the intrinsic coordinate system.
 * @returns The matrix.
 */
export function coordinateSystemTransformToMatrix(
  element: Partial<NgffMultiscale>, targetCoordinateSystem?: string | null,
): Matrix4 {
  const { coordinateSystems = [], coordinateTransformations = [], datasets } = element;
  const axesByName = new Map(coordinateSystems.map(cs => ([cs.name, cs.axes])));
  const resolveAxes: ResolveAxes = ref => (isLocalRef(ref) ? axesByName.get(ref.name) : undefined);
  const intrinsicName = getIntrinsicCoordinateSystemName(element);
  const intrinsicAxes = resolveAxes({ name: intrinsicName }) ?? [];

  let mat = new Matrix4().identity();
  const datasetTransform = datasets?.[0]?.coordinateTransformations?.[0];
  if (datasetTransform) {
    // The array has the same axes as the intrinsic coordinate system.
    mat = transformationToMatrix(datasetTransform, intrinsicAxes, intrinsicAxes, resolveAxes);
  }

  const target = targetCoordinateSystem ?? intrinsicName;
  if (target !== intrinsicName) {
    if (target === undefined || intrinsicName === undefined || !axesByName.has(target)) {
      const available = coordinateSystems.map(cs => `"${cs.name}"`).join(', ');
      throw new Error(`No coordinate system named "${target}" was found. Available coordinate systems: ${available}.`);
    }
    const forwardEdges: TransformationEdge[] = [];
    const inverseEdges: TransformationEdge[] = [];
    coordinateTransformations.forEach((transform) => {
      // Skip transformations to coordinate systems in other groups,
      // such as those of child label images.
      if (!isLocalRef(transform.input) || !isLocalRef(transform.output)) return;
      const from = transform.input.name;
      const to = transform.output.name;
      forwardEdges.push({ from, to, attributes: { transform, isInverse: false } });
      inverseEdges.push({ from: to, to: from, attributes: { transform, isInverse: true } });
    });
    // Prefer forward transformations, which are found first.
    const path = new DAG([...forwardEdges, ...inverseEdges]).findPath(intrinsicName, target);
    if (!path) {
      throw new Error(`No path of coordinate transformations found from "${intrinsicName}" to "${target}".`);
    }
    path.forEach(({ attributes: { transform, isInverse } }) => {
      const { input, output } = transform;
      const inAxes = resolveAxes(input);
      const outAxes = resolveAxes(output);
      if (!inAxes || !outAxes) {
        throw new Error(`The coordinate transformation from "${input?.name}" to "${output?.name}" refers to a coordinate system that is not declared.`);
      }
      let nextMat = transformationToMatrix(transform, inAxes, outAxes, resolveAxes);
      if (isInverse) {
        if (nextMat.determinant() === 0) {
          throw new Error(`The coordinate transformation from "${input?.name}" to "${output?.name}" cannot be inverted.`);
        }
        nextMat = nextMat.clone().invert();
      }
      mat = mat.multiplyLeft(nextMat);
    });
  }
  return checkMatrix(mat);
}

/**
 * Scale of one OME-NGFF multiscales dataset (resolution level) per axis:
 * the scale of its transformation (alone, or within a sequence).
 * Translations do not change the scale.
 * @param dataset An element of multiscales[0].datasets (v0.6 shape).
 * @returns One factor per axis, in the order of the
 * intrinsic coordinate system axes, or undefined when the dataset has no scale.
 */
export function getDatasetScale(dataset: Partial<NgffDataset> | undefined): number[] | undefined {
  const transform = dataset?.coordinateTransformations?.[0];
  const transforms = transform?.type === 'sequence'
    ? ((transform.transformations ?? []) as Transformation[])
    : [transform];
  const scales = transforms.flatMap((t): number[][] => (
    t?.type === 'scale' && Array.isArray(t.scale) ? [t.scale] : []
  ));
  if (scales.length === 0) {
    return undefined;
  }
  return scales.reduce((product, scale) => product.map((factor, axis) => factor * scale[axis]));
}
