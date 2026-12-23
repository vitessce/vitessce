/* eslint-disable radix */
/* eslint-disable-next-line camelcase */
import { extent, max as d3_max } from 'd3-array';

import { log } from '@vitessce/globals';

type FeatureValues = ArrayLike<number> & Iterable<number>;

/** The obsSet colors of one bitmask channel. */
export type SetColorValues = {
  // Map from obsId to an index into setColors.
  setColorIndices: Map<string, number>;
  setColors: { color: number[] }[];
  obsIndex: string[];
};

/**
 * Compare two arrays of per-channel values, such as typed arrays or obsIndex arrays.
 * Channel values are equal when they are the same object,
 * or when both are empty arrays (which may be re-created on every render).
 * @param prevArr The previous per-channel values.
 * @param nextArr The next per-channel values.
 * @returns Whether the arrays are equal.
 */
export function isEqualShallow(prevArr: unknown, nextArr: unknown): boolean {
  if (prevArr === nextArr) {
    return true;
  }
  if (Array.isArray(prevArr) && Array.isArray(nextArr) && prevArr.length === nextArr.length) {
    const isEmptyArray = (v: unknown) => Array.isArray(v) && v.length === 0;
    return !prevArr.some((v, i) => (
      v !== nextArr[i] && !(isEmptyArray(v) && isEmptyArray(nextArr[i]))
    ));
  }
  return false;
}

function normalize(arr: FeatureValues): Uint8Array {
  // Empty arrays have no extent, but then there are no values to normalize.
  const [min = 0, max = 0] = extent(arr);
  const ratio = 255 / (max - min);
  return Uint8Array.from(arr, i => Math.floor((i - min) * ratio));
}

/**
 *
 * @param multiFeatureValues One array per channel.
 * @param setColorValues One object per channel.
 * @param channelIsSetColorMode Whether the channel
 * colors should use obsSet colors or quantitative feature values.
 * @param texSize The width of the texture; the height
 * will be determined by the length of the concatenated values.
 */
export function multiSetsToTextureData(
  multiFeatureValues: (FeatureValues | null | undefined)[],
  multiMatrixObsIndex: (string[] | null)[],
  setColorValues: (SetColorValues | null | undefined)[],
  channelIsSetColorMode: boolean[],
  texSize: number,
): [Uint8Array, number, number[], Uint8Array, number, number[]] {
  let totalValuesLength = 0;
  let totalColorsLength = 0;

  channelIsSetColorMode.forEach((isSetColorMode, channelIndex) => {
    if (isSetColorMode) {
      // totalValuesLength += setColorValues[channelIndex]?.obsIndex?.length || 0;
      totalColorsLength += (setColorValues[channelIndex]?.setColors?.length ?? 0) * 3;

      // TODO: if we can assume values are monotonically increasing,
      // we can just use the final array value arr[-1] directly as the max.
      const setObsIndex = setColorValues[channelIndex]?.obsIndex;
      totalValuesLength += (
        setObsIndex
          ? (d3_max(setObsIndex.map(d => parseInt(d))) ?? 0)
          : 0
      );
    } else {
      // totalValuesLength += multiFeatureValues[channelIndex]?.length || 0;

      // TODO: if we can assume values are monotonically increasing,
      // we can just use the final array value arr[-1] directly as the max.
      const matrixObsIndex = multiMatrixObsIndex[channelIndex];
      totalValuesLength += (
        matrixObsIndex
          ? (d3_max(matrixObsIndex.map(d => parseInt(d))) ?? 0)
          : (multiFeatureValues[channelIndex]?.length ?? 0)
      );
    }
  });

  const valueTexHeight = Math.max(2, Math.ceil(totalValuesLength / texSize));
  const colorTexHeight = Math.max(2, Math.ceil(totalColorsLength / texSize));

  if (valueTexHeight > texSize) {
    log.error('Error: length of concatenated quantitative feature values larger than maximum texture size');
  }
  if (colorTexHeight > texSize) {
    log.error('Error: length of concatenated quantitative feature values larger than maximum texture size');
  }
  // Array for texture containing color indices.
  const totalData = new Uint8Array(texSize * valueTexHeight);
  // Array for texture containing color RGB values.
  const totalColors = new Uint8Array(texSize * colorTexHeight);

  // Per-channel offsets into the texture arrays.
  const indicesOffsets: number[] = [];
  // Color offsets need to be multiplied by 3 in the shader.
  const colorsOffsets: number[] = [];
  let indexOffset = 0;
  let colorOffset = 0;
  // Iterate over the data for each channel.
  channelIsSetColorMode.forEach((isSetColorMode, channelIndex) => {
    const matrixObsIndex = multiMatrixObsIndex[channelIndex];
    // Assume the bitmask values correspond to the values in the matrixObsIndex (off by one).
    const bitmaskValueIsIndex = matrixObsIndex === null;
    if (isSetColorMode) {
      const { setColorIndices, setColors, obsIndex } = setColorValues[channelIndex] ?? {};
      if (setColorIndices && setColors && obsIndex) {
        for (let i = 0; i < obsIndex.length; i++) {
          let obsId = String(i + 1);
          let obsI = i;
          // TODO: this uses the matrixObsIndex to determine the value of the flag, is that correct?
          if (!bitmaskValueIsIndex) {
            // We cannot assume that the values in the bitmask
            // correspond to the values in the matrixObsIndex.
            obsId = obsIndex[i];
            obsI = parseInt(obsId) - 1;
          }
          // We add one here to account for i being 0-based but the pixel values being 1-based
          // (to account for zero indicating the background of the segmentation bitmask).
          const colorIndex = setColorIndices.get(obsId);
          // Add one to the color index, so that we can use zero to indicate a "null" set color.
          totalData[indexOffset + obsI] = colorIndex === undefined ? 0 : colorIndex + 1;
        }
        for (let i = 0; i < setColors.length; i++) {
          const { color: [r, g, b] } = setColors[i];
          totalColors[(colorOffset + i) * 3 + 0] = r;
          totalColors[(colorOffset + i) * 3 + 1] = g;
          totalColors[(colorOffset + i) * 3 + 2] = b;
        }
      }
      indicesOffsets.push(indexOffset);
      colorsOffsets.push(colorOffset);
      indexOffset += (obsIndex?.length || 0);
      colorOffset += (setColors?.length || 0);
    } else {
      const featureArr = multiFeatureValues[channelIndex] ?? [];
      const normalizedFeatureArr = normalize(featureArr);

      if (!bitmaskValueIsIndex && matrixObsIndex) {
        // We cannot assume that the values in the bitmask
        // correspond to the values in the matrixObsIndex.
        for (let i = 0; i < matrixObsIndex.length; i++) {
          const obsId = matrixObsIndex[i];
          const obsI = parseInt(obsId) - 1;
          totalData[indexOffset + obsI] = normalizedFeatureArr[i];
        }
      } else {
        // TODO: are these values always already normalized?
        totalData.set(normalizedFeatureArr, indexOffset);
      }
      indicesOffsets.push(indexOffset);
      indexOffset += featureArr.length;
      // Add a color offset so that the number of offsets still equals the number of channels.
      colorsOffsets.push(colorOffset);
    }
  });

  return [
    totalData,
    valueTexHeight,
    indicesOffsets,
    totalColors,
    colorTexHeight,
    colorsOffsets,
  ];
}
