import { Matrix4 } from 'math.gl';
import { log } from '@vitessce/globals';
import {
  getIntrinsicCoordinateSystemName,
  getIntrinsicCoordinateSystem as getIntrinsicCoordinateSystemUntyped,
  normalizeNgffAxes,
  normalizeSpatialDataElementTransformations as normalizeSpatialDataElementUntyped,
  isSpatialDataRasterElement as isSpatialDataRasterElementUntyped,
} from '@vitessce/zarr-utils';
import { DAG } from './dag.js';

// Conversion of OME-NGFF coordinate transformations to 4x4 matrices.
// These functions expect metadata in the OME-NGFF v0.6 shape
// (see normalizeOmeNgffAttrs in @vitessce/zarr-utils).
// Reference: https://ngff.openmicroscopy.org/specifications/0.6/index.html#coord-trafo-md

const SPATIAL_AXIS_NAMES = ['x', 'y', 'z'];

// The following wrap functions of @vitessce/zarr-utils with explicit types,
// so that the declarations of this (JavaScript) package do not depend on
// the build order of the TypeScript project references.

/**
 * The "intrinsic" coordinate system of a multiscale in the OME-NGFF v0.6
 * shape, whose axes correspond to the array dimensions.
 * @param {object|undefined} multiscale An element of `multiscales`.
 * @returns {{ name: string, axes: { name: string, type?: string, unit?: string }[] }|undefined}
 */
export function getIntrinsicCoordinateSystem(multiscale) {
  return getIntrinsicCoordinateSystemUntyped(multiscale);
}

/**
 * Convert the axes and transformations of a SpatialData points or shapes
 * element to the OME-NGFF v0.6 shape.
 * @param {{ axes?: any, coordinateTransformations?: any }} element
 * @returns {{ coordinateSystems: object[], coordinateTransformations?: object[] }}
 */
export function normalizeSpatialDataElementTransformations(element) {
  return normalizeSpatialDataElementUntyped(element);
}

/**
 * Whether the root attributes of an image group belong to a SpatialData
 * images or labels element.
 * @param {object|null|undefined} attrs Root attributes.
 * @returns {boolean}
 */
export function isSpatialDataRasterElement(attrs) {
  return isSpatialDataRasterElementUntyped(attrs);
}

function isLocalRef(ref) {
  // A reference without a path names a coordinate system in the same group.
  return typeof ref?.name === 'string' && (ref.path === undefined || ref.path === null);
}

/**
 * Map each axis of a coordinate system to a row/column of a 4x4 matrix
 * (0 for x, 1 for y, 2 for z), or -1 for non-spatial axes.
 * Spatial axes named x, y, and z map by name. Otherwise, spatial axes map
 * by position: the last spatial axis to x, the one before to y, then z
 * (OME-NGFF orders spatial axes as zyx).
 * @param {{ name: string, type?: string }[]} axes Axes of a coordinate system.
 * @returns {number[]} One matrix index (or -1) per axis.
 */
export function getSpatialAxisIndices(axes) {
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
 * @param {number[][]} affine (M)x(N+1) matrix, as rows,
 * for N input axes and M output axes.
 * @param {object[]} inAxes Axes of the input coordinate system.
 * @param {object[]} outAxes Axes of the output coordinate system.
 * @returns {Matrix4}
 */
function affineToMatrix4(affine, inAxes, outAxes) {
  const n = inAxes.length;
  const inIndices = getSpatialAxisIndices(inAxes);
  const outIndices = getSpatialAxisIndices(outAxes);
  // Row-major 4x4, initialized to the identity.
  const rows = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => (r === c ? 1 : 0)));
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

function checkLength(values, axes, name) {
  if (values.length !== axes.length) {
    throw new Error(`Length of ${name} array was expected to match length of axes.`);
  }
}

/**
 * Express a transformation as an (M)x(N+1) affine matrix.
 * @returns {number[][]|null} The matrix, or null for types which
 * are not affine (or not supported).
 */
function transformationToAffine(transform, inAxes, outAxes) {
  const n = inAxes.length;
  // Build the matrix from a function of the output axis index (row)
  // and the input axis index (column; the last column is the translation).
  const buildAffine = getEntry => outAxes.map(
    (_, o) => Array.from({ length: n + 1 }, (__, c) => getEntry(o, c)),
  );
  switch (transform.type) {
    case 'identity':
      return buildAffine((o, c) => (c === o && o < n ? 1 : 0));
    case 'scale':
      checkLength(transform.scale, inAxes, 'scale');
      return buildAffine((o, c) => (c === o ? transform.scale[o] : 0));
    case 'translation':
      checkLength(transform.translation, inAxes, 'translation');
      return buildAffine((o, c) => {
        if (c === o) return 1;
        if (c === n) return transform.translation[o];
        return 0;
      });
    case 'mapAxis':
      // The i-th output axis is the mapAxis[i]-th input axis.
      return buildAffine((o, c) => (c === transform.mapAxis[o] ? 1 : 0));
    case 'affine':
      if (Array.isArray(transform.affine)) {
        return transform.affine;
      }
      log.warn('OME-NGFF: affine transformations stored in a Zarr array (via "path") are not supported.');
      return null;
    case 'rotation':
      if (Array.isArray(transform.rotation)) {
        return transform.rotation.map(row => [...row, 0]);
      }
      log.warn('OME-NGFF: rotation transformations stored in a Zarr array (via "path") are not supported.');
      return null;
    default:
      return null;
  }
}

/**
 * Convert one coordinate transformation to a 4x4 matrix.
 * @param {object} transform A coordinate transformation.
 * @param {object[]} inAxes Axes of its input coordinate system.
 * @param {object[]} outAxes Axes of its output coordinate system.
 * @param {(ref: object) => object[]|undefined} resolveAxes Get the axes of
 * the coordinate system that a nested transformation references, if any.
 * @returns {Matrix4}
 */
function transformationToMatrix(transform, inAxes, outAxes, resolveAxes) {
  const { type } = transform;
  if (type === 'sequence' && Array.isArray(transform.transformations)) {
    // Nested transformations do not need to specify input and output
    // coordinate systems. If not, we assume that every one but the last
    // preserves the axes.
    let mat = new Matrix4().identity();
    let currentAxes = inAxes;
    transform.transformations.forEach((child, i) => {
      const isLast = i === transform.transformations.length - 1;
      const childInAxes = resolveAxes(child.input) ?? currentAxes;
      const childOutAxes = resolveAxes(child.output) ?? (isLast ? outAxes : childInAxes);
      mat = mat.multiplyLeft(
        transformationToMatrix(child, childInAxes, childOutAxes, resolveAxes),
      );
      currentAxes = childOutAxes;
    });
    return mat;
  }
  if (type === 'bijection' && transform.forward) {
    return transformationToMatrix(transform.forward, inAxes, outAxes, resolveAxes);
  }
  const affine = transformationToAffine(transform, inAxes, outAxes);
  if (!affine) {
    log.warn(`OME-NGFF: coordinate transformations of type "${type}" are not supported, so it will be ignored.`);
    return new Matrix4().identity();
  }
  return affineToMatrix4(affine, inAxes, outAxes);
}

function checkMatrix(mat) {
  if (mat.some(value => Number.isNaN(value))) {
    throw new Error('Matrix contains NaN values');
  }
  return mat;
}

/**
 * Convert a list of coordinate transformations, applied in order,
 * which all map between coordinate systems with the given axes
 * (e.g. those provided via file definition options), to a 4x4 matrix.
 * @param {object[]|undefined} coordinateTransformations List of objects matching the
 * OME-NGFF coordinateTransformations spec.
 * @param {object[]|undefined} axes Axes, as objects with { type, name }.
 * @returns {Matrix4} The matrix.
 */
export function coordinateTransformationsToMatrix(coordinateTransformations, axes) {
  let mat = new Matrix4().identity();
  if (Array.isArray(coordinateTransformations) && axes) {
    // Transformations may specify the axes of their input and output inline,
    // as in SpatialData's pre-v0.6 format.
    const inlineAxes = ref => (Array.isArray(ref?.axes) ? normalizeNgffAxes(ref.axes) : undefined);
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
 * @param {{
 *  coordinateSystems: { name: string, axes: object[] }[],
 *  coordinateTransformations?: object[],
 *  datasets?: object[],
 * }} element An element of `multiscales` in the OME-NGFF v0.6 shape,
 * or the result of normalizeSpatialDataElementTransformations.
 * @param {string|undefined|null} targetCoordinateSystem Name of the target
 * coordinate system. If not provided, the intrinsic coordinate system.
 * @returns {Matrix4} The matrix.
 */
export function coordinateSystemTransformToMatrix(element, targetCoordinateSystem) {
  const { coordinateSystems = [], coordinateTransformations = [], datasets } = element;
  const axesByName = new Map(coordinateSystems.map(cs => ([cs.name, cs.axes])));
  const resolveAxes = ref => (isLocalRef(ref) ? axesByName.get(ref.name) : undefined);
  const intrinsicName = getIntrinsicCoordinateSystemName(element);
  const intrinsicAxes = axesByName.get(intrinsicName) ?? [];

  let mat = new Matrix4().identity();
  const datasetTransform = datasets?.[0]?.coordinateTransformations?.[0];
  if (datasetTransform) {
    // The array has the same axes as the intrinsic coordinate system.
    mat = transformationToMatrix(datasetTransform, intrinsicAxes, intrinsicAxes, resolveAxes);
  }

  const target = targetCoordinateSystem ?? intrinsicName;
  if (target !== intrinsicName) {
    if (!axesByName.has(target)) {
      const available = coordinateSystems.map(cs => `"${cs.name}"`).join(', ');
      throw new Error(`No coordinate system named "${target}" was found. Available coordinate systems: ${available}.`);
    }
    const forwardEdges = [];
    const inverseEdges = [];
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
      let nextMat = transformationToMatrix(
        transform,
        resolveAxes(transform.input),
        resolveAxes(transform.output),
        resolveAxes,
      );
      if (isInverse) {
        if (nextMat.determinant() === 0) {
          throw new Error(`The coordinate transformation from "${transform.input.name}" to "${transform.output.name}" cannot be inverted.`);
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
 * @param {object} dataset An element of multiscales[0].datasets (v0.6 shape).
 * @returns {number[]|undefined} One factor per axis, in the order of the
 * intrinsic coordinate system axes, or undefined when the dataset has no scale.
 */
export function getDatasetScale(dataset) {
  const transform = dataset?.coordinateTransformations?.[0];
  const transforms = transform?.type === 'sequence'
    ? (transform.transformations ?? [])
    : [transform];
  const scales = transforms
    .filter(t => t?.type === 'scale' && Array.isArray(t.scale))
    .map(t => t.scale);
  if (scales.length === 0) {
    return undefined;
  }
  return scales.reduce((product, scale) => product.map((factor, axis) => factor * scale[axis]));
}
