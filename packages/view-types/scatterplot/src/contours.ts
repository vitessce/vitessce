import type { Color } from '@deck.gl/core';

/**
 * Get the contours of a ContourLayerWithText, one per threshold.
 * Filled contours are isobands between consecutive thresholds,
 * while stroked contours are isolines at each threshold.
 * @param contourThresholds The thresholds, in ascending order.
 * @param contoursFilled Whether to fill the contours.
 * @param contourColor The [r, g, b] color of the contours.
 * @param zIndex The z-index of the layer that the contours render above.
 * @returns The contours, with the opacity increasing per threshold.
 */
export function getContours(
  contourThresholds: number[],
  contoursFilled: boolean,
  contourColor: ArrayLike<number>,
  zIndex: number,
) {
  return contourThresholds.map((threshold, i) => {
    // TODO: should the opacity steps be uniform? Should align with human perception.
    const alpha = (contoursFilled
      ? ((i + 0.5) / contourThresholds.length * 255)
      : ((i + 1) / (contourThresholds.length)) * 255);
    const color: Color = [contourColor[0], contourColor[1], contourColor[2], alpha];
    return {
      i,
      threshold: (contoursFilled
        ? [threshold, contourThresholds[i + 1] ?? Infinity]
        : threshold),
      color,
      strokeWidth: 2,
      // We need to specify a greater z-index so that the contour layers
      // will render on top of the point layer.
      zIndex: zIndex + 1 + i,
    };
  });
}
