import { deck } from '@vitessce/gl';
import { clamp } from 'lodash-es';

const BASE_POINT_SIZE = 5;
export const LARGE_DATASET_CELL_COUNT = 10000;
export const SMALL_DATASET_CELL_COUNT = 100;

export const LARGE_DATASET_POINT_SIZE = BASE_POINT_SIZE / LARGE_DATASET_CELL_COUNT;
export const SMALL_DATASET_POINT_SIZE = BASE_POINT_SIZE / SMALL_DATASET_CELL_COUNT;

/**
 * Calculates initial point size based on dataset size.
 * The point size decreases as the number of cells increases to avoid overplotting.
 * The maximum point size is 0.05, for small datasets.
 * The minimum point size is 0.0005, for large datasets.
 * @returns Initial point size.
 */
export function getInitialPointSize(numCells: number = LARGE_DATASET_CELL_COUNT): number {
  return BASE_POINT_SIZE / clamp(
    numCells,
    SMALL_DATASET_CELL_COUNT,
    LARGE_DATASET_CELL_COUNT,
  );
}

/**
 * Calculates point size in device pixels based on dataset size and view parameters.
 * Reference: https://observablehq.com/@rreusser/selecting-the-right-opacity-for-2d-point-clouds
 * Reference: https://observablehq.com/@bmschmidt/dot-density-election-maps-with-webgl
 *
 * @param devicePixelRatio The device pixel ratio.
 * @param zoom The current zoom level.
 * @param xRange The range of the x-axis.
 * @param yRange The range of the y-axis.
 * @param width The width of the viewport.
 * @param height The height of the viewport.
 * @param numCells The number of cells in the dataset.
 * @returns Point size in device pixels.
 *
 */
export function getPointSizeDevicePixels(
  devicePixelRatio: number, zoom: number | null, xRange: number, yRange: number,
  width: number, height: number, numCells: number,
): number {
  // Smaller datasets get larger point sizes
  const pointSize = getInitialPointSize(numCells);

  // Point size maximum, in screen pixels.
  const pointScreenSizeMax = 10;

  // Point size minimum, in screen pixels.
  const pointScreenSizeMin = 1 / devicePixelRatio;

  const scaleFactor = 2 ** (zoom ?? 0);
  const xAxisRange = 2.0 / ((xRange * scaleFactor) / width);
  const yAxisRange = 2.0 / ((yRange * scaleFactor) / height);

  // The diagonal screen size as a fraction of the current diagonal axis range,
  // then converted to device pixels.
  const diagonalScreenSize = Math.sqrt((width ** 2) + (height ** 2));
  const diagonalAxisRange = Math.sqrt((xAxisRange ** 2) + (yAxisRange ** 2));
  const diagonalFraction = pointSize / diagonalAxisRange;
  const deviceSize = diagonalFraction * diagonalScreenSize;

  const pointSizeDevicePixels = clamp(
    deviceSize,
    pointScreenSizeMin,
    pointScreenSizeMax,
  );
  return pointSizeDevicePixels;
}

/**
 * Calculates point opacity based on dataset size and view parameters.
 * Reference: https://observablehq.com/@rreusser/selecting-the-right-opacity-for-2d-point-clouds
 *
 * @param zoom The current zoom level.
 * @param zoom The current zoom level.
 * @param xRange The range of the x-axis.
 * @param yRange The range of the y-axis.
 * @param width The width of the viewport.
 * @param height The height of the viewport.
 * @param numCells The number of cells in the dataset.
 * @param avgFillDensity Optional average fill density to use instead of calculating one.
 * @returns The calculated point opacity.
 */
export function getPointOpacity(
  zoom: number | null, xRange: number, yRange: number, width: number, height: number,
  numCells: number, avgFillDensity?: number,
): number {
  const N = numCells;
  let minX; let minY; let maxX; let
    maxY;
  try {
    const viewport = new deck.OrthographicView().makeViewport({
      height,
      width,
      viewState: { zoom: zoom ?? 0, target: [0, 0, 0] },
    });
    if (!viewport) {
      return 1.0;
    }
    [minX, minY, maxX, maxY] = viewport.getBounds();
  } catch {
    return 1.0;
  }
  const X = maxY - minY;
  const Y = maxX - minX;
  const X0 = xRange;
  const Y0 = yRange;
  const W = width;
  const H = height;

  let rho = avgFillDensity;
  if (!rho) {
    rho = Math.min(1, 1 / (10 ** (Math.log10(N) - 3)));
  }
  // p in the calculation is the pixel length/width of a given point, which for us is 1
  // so it does not factor into our calculation here.
  const alpha = ((rho * W * H) / N) * (Y0 / Y) * (X0 / X);
  const pointOpacity = clamp(alpha, 1.01 / 255, 1.0);
  return pointOpacity;
}
