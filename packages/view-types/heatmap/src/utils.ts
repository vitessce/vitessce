import { clamp } from 'lodash-es';
import type { FilterContext } from '@deck.gl/core';
import {
  AXIS_LABEL_TEXT_SIZE,
  AXIS_FONT_FAMILY,
  AXIS_PADDING,
  AXIS_MIN_SIZE,
  AXIS_MAX_SIZE,
} from '@vitessce/gl';

/**
 * Called before a layer is drawn to determine whether it should be rendered.
 * Reference: https://deck.gl/docs/api-reference/core/deck#layerfilter
 * @param params A viewport, layer pair.
 * @param params.layer The layer to check.
 * @param params.viewport The viewport to check.
 * @returns Should this layer be rendered in this viewport?
 */
export function layerFilter({ layer, viewport }: FilterContext): boolean {
  if (viewport.id === 'axisLeft') {
    return layer.id.startsWith('axisLeft');
  }

  if (viewport.id === 'axisTop') {
    return layer.id.startsWith('axisTop');
  }

  if (viewport.id === 'cellColorLabel') {
    return layer.id.startsWith('cellColorLabel');
  }

  if (viewport.id === 'heatmap') {
    return layer.id.startsWith('heatmap');
  }

  if (viewport.id.startsWith('colorsLeft')) {
    const matches = viewport.id.match(/-(\d)/);
    if (matches) return layer.id.startsWith(`colorsLeftLayer-${matches[1]}`);
  }

  if (viewport.id.startsWith('colorsTop')) {
    const matches = viewport.id.match(/-(\d)/);
    if (matches) return layer.id.startsWith(`colorsTopLayer-${matches[1]}`);
  }

  return false;
}

/**
 * Uses canvas.measureText to compute and return the width of the given text
 * of given font in pixels.
 *
 * @param text The text to be rendered.
 * @param font The css font descriptor that text is to be rendered
 * with (e.g. "bold 14px verdana").
 *
 * @see https://stackoverflow.com/questions/118241/calculate-text-width-with-javascript/21015393#21015393
 */
let textWidthCanvas: HTMLCanvasElement | null = null;
function getTextWidth(text: string, font: string) {
  // re-use canvas object for better performance
  textWidthCanvas ??= document.createElement('canvas');
  const context = textWidthCanvas.getContext('2d');
  if (!context) return 0;
  context.font = font;
  const metrics = context.measureText(text);
  return metrics.width;
}

/**
 * Get the size of the left and top heatmap axes,
 * taking into account the maximum label string lengths.
 * @param transpose Is the heatmap transposed?
 * @param longestGeneLabel longest gene label
 * @param longestCellLabel longest cell label
 * @param hideObservationLabels are cell labels hidden?
 * @param hideVariableLabels are gene labels hidden?
 * Increases vertical space for heatmap
 * @returns [axisOffsetLeft, axisOffsetTop]
 */
export function getAxisSizes(
  transpose: boolean, longestGeneLabel: string, longestCellLabel: string,
  hideObservationLabels: boolean, hideVariableLabels: boolean,
): [number, number] {
  const font = `${AXIS_LABEL_TEXT_SIZE}pt ${AXIS_FONT_FAMILY}`;
  const geneLabelMaxWidth = hideVariableLabels
    ? 0 : getTextWidth(longestGeneLabel, font) + AXIS_PADDING;
  const cellLabelMaxWidth = hideObservationLabels
    ? 0 : getTextWidth(longestCellLabel, font) + AXIS_PADDING;

  const axisOffsetLeft = clamp(
    (transpose ? geneLabelMaxWidth : cellLabelMaxWidth),
    AXIS_MIN_SIZE,
    AXIS_MAX_SIZE,
  );
  const axisOffsetTop = clamp(
    (transpose ? cellLabelMaxWidth : geneLabelMaxWidth),
    AXIS_MIN_SIZE,
    AXIS_MAX_SIZE,
  );
  return [axisOffsetLeft, axisOffsetTop];
}

/** The current sizes and scale factors of the heatmap. */
export type HeatmapPositionParams = {
  offsetLeft: number;
  offsetTop: number;
  targetX: number;
  targetY: number;
  scaleFactor: number;
  matrixWidth: number;
  matrixHeight: number;
  numRows: number;
  numCols: number;
};

type CellColorPositionParams = HeatmapPositionParams & {
  axisOffsetTop: number;
  axisOffsetLeft: number;
  colorBarSize: number;
  numCellColorTracks: number;
  transpose: boolean;
};

/**
 * Convert a mouse coordinate (x, y) to a heatmap coordinate (col index, row index).
 * @param mouseX The mouse X of interest.
 * @param mouseY The mouse Y of interest.
 * @param param2 An object containing current sizes and scale factors.
 * @returns [colI, rowI]
 */
export function mouseToHeatmapPosition(mouseX: number, mouseY: number, {
  offsetLeft, offsetTop, targetX, targetY, scaleFactor, matrixWidth, matrixHeight, numRows, numCols,
}: HeatmapPositionParams): [number, number] | [null, null] {
  // TODO: use linear algebra
  const viewMouseX = mouseX - offsetLeft;
  const viewMouseY = mouseY - offsetTop;

  if (viewMouseX < 0 || viewMouseY < 0) {
    // The mouse is outside the heatmap.
    return [null, null];
  }

  // Determine the rowI and colI values based on the current viewState.
  const bboxTargetX = targetX * scaleFactor + matrixWidth * scaleFactor / 2;
  const bboxTargetY = targetY * scaleFactor + matrixHeight * scaleFactor / 2;

  const bboxLeft = bboxTargetX - matrixWidth / 2;
  const bboxTop = bboxTargetY - matrixHeight / 2;

  const zoomedOffsetLeft = bboxLeft / (matrixWidth * scaleFactor);
  const zoomedOffsetTop = bboxTop / (matrixHeight * scaleFactor);

  const zoomedViewMouseX = viewMouseX / (matrixWidth * scaleFactor);
  const zoomedViewMouseY = viewMouseY / (matrixHeight * scaleFactor);

  const zoomedMouseX = zoomedOffsetLeft + zoomedViewMouseX;
  const zoomedMouseY = zoomedOffsetTop + zoomedViewMouseY;

  const rowI = Math.floor(zoomedMouseY * numRows);
  const colI = Math.floor(zoomedMouseX * numCols);
  return [colI, rowI];
}

/**
 * Convert a heatmap coordinate (col index, row index) to a mouse coordinate (x, y).
 * @param colI The column index of interest.
 * @param rowI The row index of interest.
 * @param param2 An object containing current sizes and scale factors.
 * @returns [x, y]
 */
export function heatmapToMousePosition(colI: number | null, rowI: number | null, {
  offsetLeft, offsetTop, targetX, targetY, scaleFactor, matrixWidth, matrixHeight, numRows, numCols,
}: HeatmapPositionParams): [number | null, number | null] {
  // TODO: use linear algebra
  let zoomedMouseY: number | null = null;
  let zoomedMouseX: number | null = null;

  if (rowI !== null) {
    const minY = -matrixHeight * scaleFactor / 2;
    const maxY = matrixHeight * scaleFactor / 2;
    const totalHeight = maxY - minY;

    const minInViewY = (targetY * scaleFactor) - (matrixHeight / 2);
    const maxInViewY = (targetY * scaleFactor) + (matrixHeight / 2);
    const inViewHeight = maxInViewY - minInViewY;

    const normalizedRowY = (rowI + 0.5) / numRows;
    const globalRowY = minY + (normalizedRowY * totalHeight);

    if (minInViewY <= globalRowY && globalRowY <= maxInViewY) {
      zoomedMouseY = offsetTop + ((globalRowY - minInViewY) / inViewHeight) * matrixHeight;
    }
  }
  if (colI !== null) {
    const minX = -matrixWidth * scaleFactor / 2;
    const maxX = matrixWidth * scaleFactor / 2;
    const totalWidth = maxX - minX;

    const minInViewX = (targetX * scaleFactor) - (matrixWidth / 2);
    const maxInViewX = (targetX * scaleFactor) + (matrixWidth / 2);
    const inViewWidth = maxInViewX - minInViewX;

    const normalizedRowX = (colI + 0.5) / numCols;
    const globalRowX = minX + (normalizedRowX * totalWidth);

    if (minInViewX <= globalRowX && globalRowX <= maxInViewX) {
      zoomedMouseX = offsetLeft + ((globalRowX - minInViewX) / inViewWidth) * matrixWidth;
    }
  }
  return [zoomedMouseX, zoomedMouseY];
}

/**
 * Convert a mouse coordinate (x, y) to a heatmap color bar coordinate (cell index, track index).
 * @param mouseX The mouse X of interest.
 * @param mouseY The mouse Y of interest.
 * @param param2 An object containing current sizes and scale factors.
 * @returns [cellI, trackI]
 */
export function mouseToCellColorPosition(mouseX: number, mouseY: number, {
  axisOffsetTop,
  axisOffsetLeft,
  offsetTop,
  offsetLeft,
  colorBarSize,
  numCellColorTracks,
  transpose,
  targetX,
  targetY,
  scaleFactor,
  matrixWidth,
  matrixHeight,
  numRows,
  numCols,
}: CellColorPositionParams): [number, number] | [null, null] {
  const cellPosition = transpose ? mouseX - offsetLeft : mouseY - offsetTop;
  const trackPosition = transpose ? mouseY - axisOffsetTop : mouseX - axisOffsetLeft;

  const tracksWidth = numCellColorTracks * colorBarSize;

  // outside of cell color tracks
  if (cellPosition < 0 || trackPosition < 0 || trackPosition >= tracksWidth) {
    return [null, null];
  }

  // Determine the trackI and cellI values based on the current viewState.
  const trackI = Math.floor(trackPosition / colorBarSize);

  let cellI: number;
  if (transpose) {
    const viewMouseX = mouseX - offsetLeft;
    const bboxTargetX = targetX * scaleFactor + matrixWidth * scaleFactor / 2;
    const bboxLeft = bboxTargetX - matrixWidth / 2;
    const zoomedOffsetLeft = bboxLeft / (matrixWidth * scaleFactor);
    const zoomedViewMouseX = viewMouseX / (matrixWidth * scaleFactor);
    const zoomedMouseX = zoomedOffsetLeft + zoomedViewMouseX;
    cellI = Math.floor(zoomedMouseX * numCols);
    return [cellI, trackI];
  }
  // Not transposed
  const viewMouseY = mouseY - axisOffsetTop;
  const bboxTargetY = targetY * scaleFactor + matrixHeight * scaleFactor / 2;
  const bboxTop = bboxTargetY - matrixHeight / 2;
  const zoomedOffsetTop = bboxTop / (matrixHeight * scaleFactor);
  const zoomedViewMouseY = viewMouseY / (matrixHeight * scaleFactor);
  const zoomedMouseY = zoomedOffsetTop + zoomedViewMouseY;
  cellI = Math.floor(zoomedMouseY * numRows);

  return [cellI, trackI];
}

/**
 * Order the features (columns) of a row-major obs-by-feature matrix
 * by total value across all obs, highest first.
 * Missing values (NaN, null, undefined) count as 0.
 * @param data The flattened matrix values.
 * @param numFeatures The number of features (columns).
 * @returns The column index of each feature, in sorted order.
 */
export function getFeatureOrderByTotal(
  data: ArrayLike<number | null | undefined>,
  numFeatures: number,
): Int32Array {
  const totals = new Float64Array(numFeatures);
  for (let rowStart = 0; rowStart < data.length; rowStart += numFeatures) {
    for (let j = 0; j < numFeatures; j += 1) {
      totals[j] += data[rowStart + j] || 0;
    }
  }
  return Int32Array.from(totals.keys()).sort((a, b) => totals[b] - totals[a]);
}
