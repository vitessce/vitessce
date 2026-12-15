/* eslint-disable no-bitwise */

// JavaScript equivalents of Python implementation.
// Reference: https://github.com/vitessce/vitessce-python/blob/main/src/vitessce/data_utils/spatialdata_points_zorder.py

const MORTON_CODE_NUM_BITS = 32; // Resulting morton codes will be stored as uint32.
// const MORTON_CODE_VALUE_MIN = 0;
const MORTON_CODE_VALUE_MAX = (2 ** (MORTON_CODE_NUM_BITS / 2)) - 1;

/**
 * Convert a coordinate from the normalized [0, 65535] space to the original space.
 * @param normCoord The normalized coordinate.
 * @param origXMin The minimum original X coordinate.
 * @param origXMax The maximum original X coordinate.
 * @param origYMin The minimum original Y coordinate.
 * @param origYMax The maximum original Y coordinate.
 * @returns The coordinate in the original space.
 */
export function normCoordToOrigCoord(
  normCoord: number[], origXMin: number, origXMax: number, origYMin: number, origYMax: number,
): [number, number] {
  const [normX, normY] = normCoord;
  const origXRange = origXMax - origXMin;
  const origYRange = origYMax - origYMin;
  return [
    (origXMin + (normX / MORTON_CODE_VALUE_MAX) * origXRange),
    (origYMin + (normY / MORTON_CODE_VALUE_MAX) * origYRange),
  ];
}

/**
 * Convert a coordinate from the original space to the [0, 65535] normalized space.
 * @param origCoord The original coordinate.
 * @param origXMin The minimum original X coordinate.
 * @param origXMax The maximum original X coordinate.
 * @param origYMin The minimum original Y coordinate.
 * @param origYMax The maximum original Y coordinate.
 * @returns The coordinate in the normalized space.
 */
export function origCoordToNormCoord(
  origCoord: number[], origXMin: number, origXMax: number, origYMin: number, origYMax: number,
): [number, number] {
  const [origX, origY] = origCoord;
  const origXRange = origXMax - origXMin;
  const origYRange = origYMax - origYMin;
  // Note: values are not clamped, so coordinates outside of the original
  // bounding box will map to values outside of [0, 65535].
  // Clamping is performed in zcoverRectangle.
  return [
    Math.floor(((origX - origXMin) / origXRange) * MORTON_CODE_VALUE_MAX),
    Math.floor(((origY - origYMin) / origYRange) * MORTON_CODE_VALUE_MAX),
  ];
}

/**
 * Axis-aligned box intersection (inclusive integer bounds).
 */
function intersects(
  ax0: number, ay0: number, ax1: number, ay1: number,
  bx0: number, by0: number, bx1: number, by1: number,
): boolean {
  return !(ax1 < bx0 || bx1 < ax0 || ay1 < by0 || by1 < ay0);
}

/**
 * Is inner box entirely inside outer box? (inclusive integer bounds)
 */
function contained(
  ix0: number, iy0: number, ix1: number, iy1: number,
  ox0: number, oy0: number, ox1: number, oy1: number,
): boolean {
  return (ox0 <= ix0 && ix0 <= ix1 && ix1 <= ox1) && (oy0 <= iy0 && iy0 <= iy1 && iy1 <= oy1);
}

/**
 * Check if point is inside rectangle.
 */
function pointInside(
  x: number, y: number, rx0: number, ry0: number, rx1: number, ry1: number,
): boolean {
  return (rx0 <= x && x <= rx1) && (ry0 <= y && y <= ry1);
}

/**
 * All Morton codes in a quadtree cell share the same prefix (2*level bits).
 * Fill the remaining lower bits with 0s (lo) or 1s (hi).
 * @returns [lo, hi]
 */
function cellRange(prefix: number, level: number, bits: number): [number, number] {
  // This is slightly modified compared to the python implementation,
  // since JS bitwise operators convert operands to signed 32-bit integers,
  // causing wraparound issues when shifting by 32 or more,
  // which occurs when bits is 16 and level is zero.
  const shift = 2 * (bits - level);
  const power = 2 ** shift;
  const lo = prefix * power;
  const hi = (prefix + 1) * power - 1;
  return [lo, hi];
}

/**
 * Merge overlapping or directly adjacent intervals.
 */
export function mergeAdjacent(intervals: Array<[number, number]>): Array<[number, number]> {
  if (intervals.length === 0) {
    return [];
  }
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const [lo, hi] = intervals[i];
    const [mlo, mhi] = merged[merged.length - 1];
    if (lo <= mhi + 1) {
      merged[merged.length - 1] = [mlo, Math.max(mhi, hi)];
    } else {
      merged.push([lo, hi]);
    }
  }
  return merged;
}

/**
 * Compute a (near-)minimal set of Morton code ranges covering the rectangle
 * [rx0..rx1] x [ry0..ry1] on an integer grid [0..2^bits-1]^2.
 *
 * - If stopLevel is null: exact cover (descend to exact containment).
 * - If stopLevel is set (0..bits): stop descending at that level, adding
 *   partially-overlapping cells as whole ranges (superset cover).
 *
 * The rectangle is clamped to the grid, since it may extend beyond
 * the grid (e.g., for tiles in the final row/column, which can extend
 * past the bounding box of the points). If the rectangle does not
 * intersect the grid at all, an empty list is returned.
 *
 */
export function zcoverRectangle(
  unclampedRx0: number, unclampedRy0: number, unclampedRx1: number, unclampedRy1: number,
  bits: number, stopLevel: number | null = null, merge = true,
): Array<[number, number]> {
  const maxCoord = (1 << bits) - 1;

  if (!(unclampedRx0 <= unclampedRx1 && unclampedRy0 <= unclampedRy1)) {
    throw new Error('Rectangle has invalid bounds: min must be less than or equal to max.');
  }

  if (
    unclampedRx1 < 0 || unclampedRx0 > maxCoord
    || unclampedRy1 < 0 || unclampedRy0 > maxCoord
  ) {
    // The rectangle is entirely outside of the grid.
    return [];
  }

  const rx0 = Math.max(unclampedRx0, 0);
  const ry0 = Math.max(unclampedRy0, 0);
  const rx1 = Math.min(unclampedRx1, maxCoord);
  const ry1 = Math.min(unclampedRy1, maxCoord);

  const intervals: Array<[number, number]> = [];

  // stack entries: [prefix, level, xmin, ymin, xmax, ymax]
  const stack: Array<[number, number, number, number, number, number]> = [
    [0, 0, 0, 0, maxCoord, maxCoord],
  ];

  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const [prefix, level, xmin, ymin, xmax, ymax] = entry;

    if (!intersects(xmin, ymin, xmax, ymax, rx0, ry0, rx1, ry1)) {
      // eslint-disable-next-line no-continue
      continue;
    }

    // If we stop at this level for a loose cover, add full cell range.
    if (stopLevel !== null && level === stopLevel) {
      intervals.push(cellRange(prefix, level, bits));
      // eslint-disable-next-line no-continue
      continue;
    }

    // Fully contained: add full cell range.
    if (contained(xmin, ymin, xmax, ymax, rx0, ry0, rx1, ry1)) {
      intervals.push(cellRange(prefix, level, bits));
      // eslint-disable-next-line no-continue
      continue;
    }

    // Leaf cell: single lattice point (only happens when level==bits)
    if (level === bits) {
      if (pointInside(xmin, ymin, rx0, ry0, rx1, ry1)) {
        intervals.push(cellRange(prefix, level, bits));
      }
      // eslint-disable-next-line no-continue
      continue;
    }

    // Otherwise, split into 4 children (Morton order: 00,01,10,11)
    const midx = Math.floor((xmin + xmax) / 2);
    const midy = Math.floor((ymin + ymax) / 2);

    // q0: (x<=midx, y<=midy) -> child code 0b00
    stack.push([(prefix << 2) | 0, level + 1, xmin, ymin, midx, midy]);
    // q1: (x>midx, y<=midy)  -> child code 0b01
    stack.push([(prefix << 2) | 1, level + 1, midx + 1, ymin, xmax, midy]);
    // q2: (x<=midx, y>midy)  -> child code 0b10
    stack.push([(prefix << 2) | 2, level + 1, xmin, midy + 1, midx, ymax]);
    // q3: (x>midx, y>midy)   -> child code 0b11
    stack.push([(prefix << 2) | 3, level + 1, midx + 1, midy + 1, xmax, ymax]);
  }

  return merge ? mergeAdjacent(intervals) : intervals;
}

/** The bounding box of all points, as stored in the points element attributes. */
export type PointsBoundingBox = {
  x_min: number;
  x_max: number;
  y_min: number;
  y_max: number;
};

/**
 * Helper function to get Morton intervals for a rectangle query.
 * @param boundingBox - Bounding box with x_min, x_max, y_min, y_max
 * @param origRect - Rectangle coordinates [[x0, y0], [x1, y1]]
 * @returns Morton code intervals
 */
export function sdataMortonQueryRectAux(
  boundingBox: PointsBoundingBox, origRect: Array<number[]>,
): Array<[number, number]> {
  const xMin = boundingBox.x_min;
  const xMax = boundingBox.x_max;
  const yMin = boundingBox.y_min;
  const yMax = boundingBox.y_max;

  const normRect = [
    origCoordToNormCoord(origRect[0], xMin, xMax, yMin, yMax),
    origCoordToNormCoord(origRect[1], xMin, xMax, yMin, yMax),
  ];

  // console.log('boundingBox', boundingBox);
  // console.log('origRect', origRect);
  // console.log('normRect', normRect);

  // Get a list of morton code intervals that cover this rectangle region
  // [ [morton_start, morton_end], ... ]
  const mortonIntervals = zcoverRectangle(
    normRect[0][0], normRect[0][1],
    normRect[1][0], normRect[1][1],
    16,
    null,
    true,
  );

  return mortonIntervals;
}
